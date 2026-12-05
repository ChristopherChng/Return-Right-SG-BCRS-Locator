/**
 * @fileoverview Cloud Firestore Progress Persistence & Singapore Local Leaderboard Service.
 *
 * Manages all Cloud Firestore interactions for authenticated Google users while enforcing
 * strict blueprint validation, PII isolation, atomic batch syncing, and quota efficiency:
 *
 * 1. **Private Progress Sync (`/users/{uid}`)**: Loads and saves wallet balance, Eco Coins,
 *    daily task progress, custom avatar, display name, neighbourhood, and Easy-Read preference
 *    exclusively under the owner's private document.
 * 2. **Redeemed Vouchers Subcollection (`/users/{uid}/vouchers/{voucherId}`)**: Persists issued
 *    HPB Healthy 365 and NTUC FairPrice QR vouchers so they survive across sessions and devices.
 * 3. **Public Singapore Leaderboard (`/leaderboard/{uid}`)**: Atomically syncs non-PII ranking
 *    fields (custom name, avatar, Singapore region/neighbourhood, lifetime Eco Coins, bottles
 *    recycled, steps walked, and Recycler Rank Title) via `writeBatch`, and queries up to 50
 *    public Singapore recyclers without requiring composite indexes.
 *
 * Use Cases:
 * - Called by `useAuthAndProfile` on Google Sign-In, profile edits, and debounced progress sync.
 * - Called by `LeaderboardView` to fetch live Singapore local rankings.
 */

import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { APP_CONFIG } from '../config/appConfig.ts';
import { db, handleFirestoreError, OperationType } from '../firebase.ts';
import type {
  AvatarAccessoryId,
  AvatarBgId,
  AvatarMascotId,
  LeaderboardPlayer,
  MachineRegion,
  QuestState,
  RedeemedVoucher,
  SupportedCurrency,
  UserProfile,
  WalletState,
} from '../types/bcrs.ts';
import { getTodayDateKey, resolveRecyclerRank } from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';

const VALID_AVATAR_IDS: AvatarMascotId[] = [
  'merlion',
  'otter',
  'hornbill',
  'explorer',
  'ahgong',
  'ahma',
];
const VALID_AVATAR_BGS: AvatarBgId[] = ['emerald', 'amber', 'sky', 'rose', 'teal', 'coral'];
const VALID_ACCESSORIES: AvatarAccessoryId[] = [
  'none',
  'eco_cap',
  'sun_hat',
  'star_glasses',
  'flower_crown',
  'hero_cape',
];
const VALID_REGIONS: MachineRegion[] = ['Central', 'East', 'West', 'North', 'North-East'];
const VALID_CURRENCIES: SupportedCurrency[] = [
  'SGD',
  'USD',
  'MYR',
  'EUR',
  'JPY',
  'AUD',
  'GBP',
  'CNY',
];

/**
 * Sanitizes and clamps a user display name to match `firebase-blueprint.json` bounds (`2..32`).
 *
 * @param rawName - Candidate display name from form input or Google Auth profile.
 * @returns Clean bounded display name.
 */
export function sanitizeDisplayName(rawName: string | null | undefined): string {
  const cleaned = (rawName || '').trim().replace(/\s+/g, ' ');
  if (cleaned.length < APP_CONFIG.profile.displayNameMinLength) {
    return APP_CONFIG.profile.defaultProfile.displayName;
  }
  return cleaned.slice(0, APP_CONFIG.profile.displayNameMaxLength);
}

/**
 * Sanitizes a Singapore neighbourhood label to match `firebase-blueprint.json` bounds (`2..40`).
 *
 * @param rawNeighbourhood - Candidate neighbourhood string.
 * @returns Clean bounded neighbourhood name.
 */
export function sanitizeNeighbourhood(rawNeighbourhood: string | null | undefined): string {
  const cleaned = (rawNeighbourhood || '').trim().replace(/\s+/g, ' ');
  if (cleaned.length < APP_CONFIG.profile.neighbourhoodMinLength) {
    return APP_CONFIG.profile.defaultProfile.neighbourhood;
  }
  return cleaned.slice(0, APP_CONFIG.profile.neighbourhoodMaxLength);
}

/**
 * Sanitizes a `UserProfile` object against every enum and length constraint declared in
 * `firebase-blueprint.json` before writing to Firestore.
 *
 * @param profile - Candidate user profile.
 * @returns Blueprint-compliant `UserProfile`.
 */
export function sanitizeUserProfile(profile: Partial<UserProfile>): UserProfile {
  const defaults = APP_CONFIG.profile.defaultProfile;
  return {
    displayName: sanitizeDisplayName(profile.displayName ?? defaults.displayName),
    avatarId: VALID_AVATAR_IDS.includes(profile.avatarId as AvatarMascotId)
      ? (profile.avatarId as AvatarMascotId)
      : defaults.avatarId,
    avatarBg: VALID_AVATAR_BGS.includes(profile.avatarBg as AvatarBgId)
      ? (profile.avatarBg as AvatarBgId)
      : defaults.avatarBg,
    avatarAccessory: VALID_ACCESSORIES.includes(profile.avatarAccessory as AvatarAccessoryId)
      ? (profile.avatarAccessory as AvatarAccessoryId)
      : defaults.avatarAccessory,
    region: VALID_REGIONS.includes(profile.region as MachineRegion)
      ? (profile.region as MachineRegion)
      : defaults.region,
    neighbourhood: sanitizeNeighbourhood(profile.neighbourhood ?? defaults.neighbourhood),
    easyReadMode: Boolean(profile.easyReadMode),
    isPublic: profile.isPublic !== false,
  };
}

/**
 * Clamps a numeric metric safely within `[min, max]`.
 *
 * @param value - Input number.
 * @param min - Lower inclusive bound.
 * @param max - Upper inclusive bound.
 * @param decimals - Optional decimal precision.
 * @returns Clamped finite number.
 */
function clampNumber(value: number, min: number, max: number, decimals?: number): number {
  const safe = Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : min;
  return typeof decimals === 'number' ? Number(safe.toFixed(decimals)) : Math.round(safe);
}

/**
 * Sanitizes a string array to obey strict Firestore list size and item length limits.
 *
 * @param list - Candidate string array.
 * @param maxItems - Maximum permitted elements.
 * @returns Bounded array of valid non-empty strings.
 */
function sanitizeStringList(list: string[], maxItems: number): string[] {
  return list
    .map((item) => String(item || '').trim().slice(0, 64))
    .filter((item) => item.length >= 1)
    .slice(0, maxItems);
}

export interface HydratedCloudProgress {
  exists: boolean;
  profile: UserProfile | null;
  walletPatch: Partial<WalletState> | null;
  questPatch: Partial<QuestState> | null;
}

/**
 * Loads a signed-in user's private cloud progress document (`/users/{uid}`) and redeemed
 * HPB/NTUC vouchers (`/users/{uid}/vouchers`) from Firestore.
 *
 * @param uid - Verified Firebase Auth UID.
 * @returns Hydrated profile, wallet patch, and quest patch, or `{ exists: false }` for first login.
 */
export async function loadUserCloudProgress(uid: string): Promise<HydratedCloudProgress> {
  logFunctionCall('cloudProgressService.loadUserCloudProgress', { uid });
  const userPath = `users/${uid}`;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) {
      return { exists: false, profile: null, walletPatch: null, questPatch: null };
    }

    const data = snap.data();
    const profile = sanitizeUserProfile({
      displayName: data.displayName,
      avatarId: data.avatarId,
      avatarBg: data.avatarBg,
      avatarAccessory: data.avatarAccessory,
      region: data.region,
      neighbourhood: data.neighbourhood,
      easyReadMode: data.easyReadMode,
      isPublic: true,
    });

    // Check public visibility flag from leaderboard entry if present
    try {
      const lbSnap = await getDoc(doc(db, 'leaderboard', uid));
      if (lbSnap.exists() && typeof lbSnap.data().isPublic === 'boolean') {
        profile.isPublic = lbSnap.data().isPublic;
      }
    } catch {
      // Keep default isPublic=true if leaderboard doc is not created yet
    }

    // Load redeemed vouchers subcollection (bounded query matching ownerId rule)
    let redeemedVouchers: RedeemedVoucher[] = [];
    const vouchersPath = `users/${uid}/vouchers`;
    try {
      const voucherQuery = query(
        collection(db, 'users', uid, 'vouchers'),
        where('ownerId', '==', uid),
        limit(30),
      );
      const voucherSnap = await getDocs(voucherQuery);
      redeemedVouchers = voucherSnap.docs
        .map((docSnap) => {
          const v = docSnap.data();
          return {
            id: String(v.id || docSnap.id),
            offerId: String(v.offerId || ''),
            partner: v.partner === 'HPB' ? 'HPB' : 'NTUC FairPrice',
            title: String(v.title || 'Voucher'),
            valueSgd: Number(v.valueSgd || 5),
            voucherCode: String(v.voucherCode || ''),
            paidWith: String(v.paidWith || 'Eco Coins'),
            redeemedAt: String(v.redeemedAt || new Date().toISOString()),
            expiresAt: String(v.expiresAt || new Date().toISOString()),
          } as RedeemedVoucher;
        })
        .sort((a, b) => b.redeemedAt.localeCompare(a.redeemedAt));
    } catch (voucherErr) {
      handleFirestoreError(voucherErr, OperationType.LIST, vouchersPath);
    }

    const todayKey = getTodayDateKey();
    const isSameDay = data.dailyDateKey === todayKey;

    const walletPatch: Partial<WalletState> = {
      walletId: typeof data.walletId === 'string' ? data.walletId : undefined,
      balanceSgd:
        typeof data.balanceSgd === 'number' ? Number(data.balanceSgd.toFixed(2)) : undefined,
      selectedCurrency: VALID_CURRENCIES.includes(data.selectedCurrency)
        ? data.selectedCurrency
        : 'SGD',
      totalContainersRecycled:
        typeof data.totalContainersRecycled === 'number' ? data.totalContainersRecycled : 0,
      claimedReceiptIds: Array.isArray(data.claimedReceiptIds) ? data.claimedReceiptIds : [],
    };

    const questPatch: Partial<QuestState> = {
      ecoCoins: typeof data.ecoCoins === 'number' ? data.ecoCoins : 0,
      lifetimeEcoCoins:
        typeof data.lifetimeEcoCoins === 'number'
          ? data.lifetimeEcoCoins
          : typeof data.ecoCoins === 'number'
            ? data.ecoCoins
            : 0,
      totalStepsWalked: typeof data.totalStepsWalked === 'number' ? data.totalStepsWalked : 0,
      totalMetersWalked: typeof data.totalMetersWalked === 'number' ? data.totalMetersWalked : 0,
      completedWalkQuests:
        typeof data.completedWalkQuests === 'number' ? data.completedWalkQuests : 0,
      dailyDateKey: todayKey,
      dailyWalksCompleted: isSameDay && typeof data.dailyWalksCompleted === 'number' ? data.dailyWalksCompleted : 0,
      dailyContainersRecycled:
        isSameDay && typeof data.dailyContainersRecycled === 'number'
          ? data.dailyContainersRecycled
          : 0,
      dailyStepsWalked: isSameDay && typeof data.dailyStepsWalked === 'number' ? data.dailyStepsWalked : 0,
      claimedDailyTaskIds:
        isSameDay && Array.isArray(data.claimedDailyTaskIds) ? data.claimedDailyTaskIds : [],
      redeemedVouchers,
    };

    return { exists: true, profile, walletPatch, questPatch };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }
}

/**
 * Atomically creates or updates both the private `/users/{uid}` progress document and the public
 * non-PII `/leaderboard/{uid}` Singapore ranking document in a single Firestore `writeBatch`.
 *
 * @param params - Authenticated Google User, sanitized profile, wallet state, quest state, and existence flags.
 */
export async function saveUserCloudProgress(params: {
  user: User;
  profile: UserProfile;
  wallet: WalletState;
  questState: QuestState;
  userDocExists: boolean;
  leaderboardDocExists: boolean;
}): Promise<void> {
  const { user, wallet, questState, userDocExists, leaderboardDocExists } = params;
  const uid = user.uid;
  const email = user.email || '';
  if (!uid || !email) return;

  const cleanProfile = sanitizeUserProfile(params.profile);
  const rankTitle = resolveRecyclerRank(questState.lifetimeEcoCoins).currentRank.name.slice(0, 40);
  const safeCurrency = VALID_CURRENCIES.includes(wallet.selectedCurrency)
    ? wallet.selectedCurrency
    : 'SGD';
  const safeWalletId = /^[a-zA-Z0-9_\-]{6,32}$/.test(wallet.walletId)
    ? wallet.walletId
    : `RR-SG-${uid.slice(0, 8).replace(/[^a-zA-Z0-9]/g, '0')}`;
  const safeDateKey = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(questState.dailyDateKey)
    ? questState.dailyDateKey
    : getTodayDateKey();

  logFunctionCall('cloudProgressService.saveUserCloudProgress', {
    uid,
    userDocExists,
    leaderboardDocExists,
    lifetimeEcoCoins: questState.lifetimeEcoCoins,
  });

  const userRef = doc(db, 'users', uid);
  const leaderboardRef = doc(db, 'leaderboard', uid);
  const batch = writeBatch(db);

  const mutableUserFields = {
    displayName: cleanProfile.displayName,
    avatarId: cleanProfile.avatarId,
    avatarBg: cleanProfile.avatarBg,
    avatarAccessory: cleanProfile.avatarAccessory,
    region: cleanProfile.region,
    neighbourhood: cleanProfile.neighbourhood,
    easyReadMode: cleanProfile.easyReadMode,
    balanceSgd: clampNumber(wallet.balanceSgd, 0, 10000, 2),
    selectedCurrency: safeCurrency,
    totalContainersRecycled: clampNumber(wallet.totalContainersRecycled, 0, 1000000),
    claimedReceiptIds: sanitizeStringList(
      wallet.claimedReceiptIds,
      APP_CONFIG.profile.maxClaimedReceiptsSynced,
    ),
    ecoCoins: clampNumber(questState.ecoCoins, 0, 10000000),
    lifetimeEcoCoins: clampNumber(
      Math.max(questState.lifetimeEcoCoins, questState.ecoCoins),
      0,
      10000000,
    ),
    totalStepsWalked: clampNumber(questState.totalStepsWalked, 0, 50000000),
    totalMetersWalked: clampNumber(questState.totalMetersWalked, 0, 50000000),
    completedWalkQuests: clampNumber(questState.completedWalkQuests, 0, 100000),
    dailyDateKey: safeDateKey,
    dailyWalksCompleted: clampNumber(questState.dailyWalksCompleted, 0, 500),
    dailyContainersRecycled: clampNumber(questState.dailyContainersRecycled, 0, 5000),
    dailyStepsWalked: clampNumber(questState.dailyStepsWalked, 0, 500000),
    claimedDailyTaskIds: sanitizeStringList(
      questState.claimedDailyTaskIds,
      APP_CONFIG.profile.maxClaimedDailyTasksSynced,
    ),
    updatedAt: serverTimestamp(),
  };

  if (!userDocExists) {
    batch.set(userRef, {
      uid,
      email: email.slice(0, 160),
      walletId: safeWalletId,
      ...mutableUserFields,
      createdAt: serverTimestamp(),
    });
  } else {
    batch.update(userRef, mutableUserFields);
  }

  const mutableLeaderboardFields = {
    displayName: cleanProfile.displayName,
    avatarId: cleanProfile.avatarId,
    avatarBg: cleanProfile.avatarBg,
    avatarAccessory: cleanProfile.avatarAccessory,
    region: cleanProfile.region,
    neighbourhood: cleanProfile.neighbourhood,
    lifetimeEcoCoins: mutableUserFields.lifetimeEcoCoins,
    totalContainersRecycled: mutableUserFields.totalContainersRecycled,
    totalStepsWalked: mutableUserFields.totalStepsWalked,
    rankTitle,
    isPublic: cleanProfile.isPublic,
    updatedAt: serverTimestamp(),
  };

  if (!leaderboardDocExists) {
    batch.set(leaderboardRef, {
      uid,
      ...mutableLeaderboardFields,
      createdAt: serverTimestamp(),
    });
  } else {
    batch.update(leaderboardRef, mutableLeaderboardFields);
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(
      error,
      userDocExists ? OperationType.UPDATE : OperationType.CREATE,
      `users/${uid}`,
    );
  }
}

/**
 * Persists a newly redeemed HPB or NTUC FairPrice QR voucher into `/users/{uid}/vouchers/{id}`.
 *
 * @param uid - Verified Firebase Auth UID.
 * @param voucher - Newly issued voucher object.
 */
export async function saveRedeemedVoucherToCloud(
  uid: string,
  voucher: RedeemedVoucher,
): Promise<void> {
  const safeId = voucher.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `vch-${Date.now()}`;
  const path = `users/${uid}/vouchers/${safeId}`;
  logFunctionCall('cloudProgressService.saveRedeemedVoucherToCloud', { uid, voucherId: safeId });

  try {
    await setDoc(doc(db, 'users', uid, 'vouchers', safeId), {
      id: safeId,
      ownerId: uid,
      offerId: voucher.offerId.slice(0, 64),
      partner: voucher.partner === 'HPB' ? 'HPB' : 'NTUC',
      title: voucher.title.slice(0, 80),
      valueSgd: clampNumber(voucher.valueSgd, 1, 500, 2),
      voucherCode: voucher.voucherCode.slice(0, 40),
      paidWith: voucher.paidWith.slice(0, 40),
      redeemedAt: voucher.redeemedAt.slice(0, 40),
      expiresAt: voucher.expiresAt.slice(0, 40),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Fetches live public Singapore local leaderboard participants from Firestore (bounded at 50 docs
 * using single-field index `isPublic == true` so no composite index is required).
 *
 * @param currentUid - Currently signed-in user's UID for highlighting their row.
 * @returns Array of live cloud `LeaderboardPlayer` entries.
 */
export async function fetchSingaporeLeaderboard(
  currentUid: string | null,
): Promise<LeaderboardPlayer[]> {
  logFunctionCall('cloudProgressService.fetchSingaporeLeaderboard', { currentUid });
  if (!currentUid) return [];

  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, path),
      where('isPublic', '==', true),
      limit(APP_CONFIG.leaderboard.maxFetchLimit),
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const d = docSnap.data();
      const safeProfile = sanitizeUserProfile({
        displayName: d.displayName,
        avatarId: d.avatarId,
        avatarBg: d.avatarBg,
        avatarAccessory: d.avatarAccessory,
        region: d.region,
        neighbourhood: d.neighbourhood,
      });
      return {
        uid: String(d.uid || docSnap.id),
        displayName: safeProfile.displayName,
        avatarId: safeProfile.avatarId,
        avatarBg: safeProfile.avatarBg,
        avatarAccessory: safeProfile.avatarAccessory,
        region: safeProfile.region,
        neighbourhood: safeProfile.neighbourhood,
        lifetimeEcoCoins: typeof d.lifetimeEcoCoins === 'number' ? d.lifetimeEcoCoins : 0,
        totalContainersRecycled:
          typeof d.totalContainersRecycled === 'number' ? d.totalContainersRecycled : 0,
        totalStepsWalked: typeof d.totalStepsWalked === 'number' ? d.totalStepsWalked : 0,
        rankTitle:
          typeof d.rankTitle === 'string' && d.rankTitle.length >= 2
            ? d.rankTitle
            : resolveRecyclerRank(typeof d.lifetimeEcoCoins === 'number' ? d.lifetimeEcoCoins : 0)
                .currentRank.name,
        isCurrentUser: (d.uid || docSnap.id) === currentUid,
        source: 'cloud',
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
