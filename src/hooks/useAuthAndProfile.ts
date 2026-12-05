/**
 * @fileoverview Google Account Authentication, Customizable Profile & Cloud Progress Sync Hook.
 *
 * Connects Firebase Google Sign-In (`signInWithPopup`) with ReturnRight SG's customizable user
 * profile (Avatar mascot, background color, accessory, display name, Singapore neighbourhood, and
 * Senior/Child Easy-Read mode) and coordinates automatic debounced cloud saving to Firestore.
 *
 * Capabilities:
 * 1. Subscribes to `onAuthStateChanged` so signed-in sessions restore seamlessly across reloads.
 * 2. Hydrates saved wallet balance, Eco Coins, daily task counters, and redeemed HPB/NTUC vouchers
 *    from Cloud Firestore on sign-in, or creates the user's cloud record from current local state.
 * 3. Debounces progress writes (`1200ms`) and skips no-op writes to stay ultra quota-efficient.
 * 4. Persists Easy-Read accessibility mode onto `<html class="easy-read-mode">` immediately.
 *
 * Use Cases:
 * - Mounted once inside `App.tsx` to power Header auth/avatar, Profile Studio, 3D Explorer Avatar
 *   badge, and Singapore Local Rankings synchronization.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { APP_CONFIG } from '../config/appConfig.ts';
import { auth, db, googleAuthProvider } from '../firebase.ts';
import {
  loadUserCloudProgress,
  sanitizeDisplayName,
  sanitizeUserProfile,
  saveRedeemedVoucherToCloud,
  saveUserCloudProgress,
} from '../services/cloudProgressService.ts';
import type { QuestState, RedeemedVoucher, UserProfile, WalletState } from '../types/bcrs.ts';
import { logFunctionCall } from '../utils/logger.ts';

/**
 * Loads locally persisted profile settings (avatar, display name, neighbourhood, Easy-Read mode)
 * from `window.localStorage` so guests also enjoy immediate customization before signing in.
 *
 * @returns Sanitized `UserProfile`.
 */
function loadLocalProfile(): UserProfile {
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.profile.storageKey);
    if (!raw) return { ...APP_CONFIG.profile.defaultProfile };
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    return sanitizeUserProfile(parsed);
  } catch {
    return { ...APP_CONFIG.profile.defaultProfile };
  }
}

export interface UseAuthAndProfileParams {
  wallet: WalletState;
  questState: QuestState;
  onHydrateWallet: (patch: Partial<WalletState>) => void;
  onHydrateQuest: (patch: Partial<QuestState>) => void;
  onToast: (message: string) => void;
}

export interface AuthAndProfileApi {
  user: User | null;
  authReady: boolean;
  signingIn: boolean;
  syncStatus: 'local' | 'syncing' | 'saved' | 'error';
  lastSyncedAt: string | null;
  profile: UserProfile;
  signInWithGoogle: () => Promise<void>;
  signOutAccount: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<boolean>;
  toggleEasyReadMode: () => void;
  syncVoucherToCloud: (voucher: RedeemedVoucher) => Promise<void>;
}

/**
 * React hook orchestrating Google Account login, Avatar/Name profile customization, Easy-Read
 * accessibility mode, and automatic debounced cloud persistence in Firestore.
 *
 * @param params - Current wallet/quest state and hydration/toast callbacks from `App.tsx`.
 * @returns Auth state, user profile, and action handlers.
 */
export function useAuthAndProfile({
  wallet,
  questState,
  onHydrateWallet,
  onHydrateQuest,
  onToast,
}: UseAuthAndProfileParams): AuthAndProfileApi {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'local' | 'syncing' | 'saved' | 'error'>('local');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile>(() => loadLocalProfile());

  // Refs to coordinate cloud hydration vs debounced background saves cleanly
  const hasHydratedUidRef = useRef<string | null>(null);
  const userDocExistsRef = useRef<boolean>(false);
  const leaderboardDocExistsRef = useRef<boolean>(false);
  const lastSavedSignatureRef = useRef<string>('');
  const latestWalletRef = useRef<WalletState>(wallet);
  const latestQuestRef = useRef<QuestState>(questState);
  const latestProfileRef = useRef<UserProfile>(profile);

  latestWalletRef.current = wallet;
  latestQuestRef.current = questState;
  latestProfileRef.current = profile;

  // Persist local profile & apply Easy-Read accessibility class on <html>
  useEffect(() => {
    try {
      window.localStorage.setItem(APP_CONFIG.profile.storageKey, JSON.stringify(profile));
    } catch {
      // Ignore storage quota exceptions
    }
    document.documentElement.classList.toggle('easy-read-mode', profile.easyReadMode);
  }, [profile]);

  // Subscribe to Firebase Auth state once on mount
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      logFunctionCall('useAuthAndProfile.onAuthStateChanged', {
        signedIn: Boolean(firebaseUser),
        uid: firebaseUser?.uid ?? null,
      });

      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        hasHydratedUidRef.current = null;
        userDocExistsRef.current = false;
        leaderboardDocExistsRef.current = false;
        lastSavedSignatureRef.current = '';
        setSyncStatus('local');
        return;
      }

      if (hasHydratedUidRef.current === firebaseUser.uid) {
        return;
      }

      setSyncStatus('syncing');
      try {
        const cloud = await loadUserCloudProgress(firebaseUser.uid);

        // Check if leaderboard doc already exists
        let lbExists = false;
        try {
          const lbSnap = await getDoc(doc(db, 'leaderboard', firebaseUser.uid));
          lbExists = lbSnap.exists();
        } catch {
          lbExists = false;
        }

        if (cloud.exists && cloud.profile) {
          userDocExistsRef.current = true;
          leaderboardDocExistsRef.current = lbExists;
          hasHydratedUidRef.current = firebaseUser.uid;
          setProfile(cloud.profile);
          if (cloud.walletPatch) onHydrateWallet(cloud.walletPatch);
          if (cloud.questPatch) onHydrateQuest(cloud.questPatch);
          setSyncStatus('saved');
          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        } else {
          // First-time Google sign-in: seed cloud profile from Google display name + current progress
          const initialProfile = sanitizeUserProfile({
            ...latestProfileRef.current,
            displayName:
              latestProfileRef.current.displayName ===
                APP_CONFIG.profile.defaultProfile.displayName && firebaseUser.displayName
                ? sanitizeDisplayName(firebaseUser.displayName)
                : latestProfileRef.current.displayName,
          });
          setProfile(initialProfile);
          await saveUserCloudProgress({
            user: firebaseUser,
            profile: initialProfile,
            wallet: latestWalletRef.current,
            questState: latestQuestRef.current,
            userDocExists: false,
            leaderboardDocExists: lbExists,
          });
          userDocExistsRef.current = true;
          leaderboardDocExistsRef.current = true;
          hasHydratedUidRef.current = firebaseUser.uid;
          setSyncStatus('saved');
          setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
        }
      } catch (err) {
        console.error('[useAuthAndProfile] Cloud hydration failed:', err);
        setSyncStatus('error');
      }
    });

    return unsubscribe;
  }, [onHydrateWallet, onHydrateQuest]);

  // Debounced cloud sync whenever wallet, Eco Coins, or profile changes while signed in
  useEffect(() => {
    if (!authReady || !user || hasHydratedUidRef.current !== user.uid) {
      return;
    }

    const signature = JSON.stringify({
      profile,
      balanceSgd: wallet.balanceSgd,
      selectedCurrency: wallet.selectedCurrency,
      totalContainersRecycled: wallet.totalContainersRecycled,
      claimedReceiptCount: wallet.claimedReceiptIds.length,
      ecoCoins: questState.ecoCoins,
      lifetimeEcoCoins: questState.lifetimeEcoCoins,
      totalStepsWalked: questState.totalStepsWalked,
      completedWalkQuests: questState.completedWalkQuests,
      dailyWalksCompleted: questState.dailyWalksCompleted,
      dailyContainersRecycled: questState.dailyContainersRecycled,
      dailyStepsWalked: questState.dailyStepsWalked,
      claimedDailyCount: questState.claimedDailyTaskIds.length,
    });

    if (signature === lastSavedSignatureRef.current) {
      return;
    }

    const timerId = window.setTimeout(async () => {
      setSyncStatus('syncing');
      try {
        await saveUserCloudProgress({
          user,
          profile,
          wallet,
          questState,
          userDocExists: userDocExistsRef.current,
          leaderboardDocExists: leaderboardDocExistsRef.current,
        });
        userDocExistsRef.current = true;
        leaderboardDocExistsRef.current = true;
        lastSavedSignatureRef.current = signature;
        setSyncStatus('saved');
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      } catch (err) {
        console.error('[useAuthAndProfile] Background cloud sync failed:', err);
        setSyncStatus('error');
      }
    }, 1200);

    return () => window.clearTimeout(timerId);
  }, [authReady, user, profile, wallet, questState]);

  /**
   * Opens the Google Sign-In popup so the user can save progress to their Google account.
   */
  const signInWithGoogle = useCallback(async () => {
    logFunctionCall('useAuthAndProfile.signInWithGoogle', {});
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      onToast(
        `Welcome, ${sanitizeDisplayName(result.user.displayName)}! Your progress is now saved to Google.`,
      );
    } catch (error) {
      const code = (error as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        onToast('Google Sign-In was cancelled. You can sign in anytime to save progress.');
      } else {
        onToast('Could not complete Google Sign-In. Please allow popups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  }, [onToast]);

  /**
   * Signs out of the current Google account cleanly while keeping the app usable locally.
   */
  const signOutAccount = useCallback(async () => {
    logFunctionCall('useAuthAndProfile.signOutAccount', {});
    try {
      await signOut(auth);
      onToast('Signed out safely. Sign back in anytime to restore your saved progress.');
    } catch {
      onToast('Unable to sign out right now. Please try again.');
    }
  }, [onToast]);

  /**
   * Updates the user's customizable display name, avatar mascot/background/accessory, neighbourhood,
   * or privacy preference and immediately saves to Cloud Firestore when signed in.
   *
   * @param patch - Partial profile fields to update.
   * @returns True when saved cleanly.
   */
  const updateProfile = useCallback(
    async (patch: Partial<UserProfile>): Promise<boolean> => {
      logFunctionCall('useAuthAndProfile.updateProfile', { patch });
      const nextProfile = sanitizeUserProfile({ ...latestProfileRef.current, ...patch });
      setProfile(nextProfile);

      if (user && hasHydratedUidRef.current === user.uid) {
        setSyncStatus('syncing');
        try {
          await saveUserCloudProgress({
            user,
            profile: nextProfile,
            wallet: latestWalletRef.current,
            questState: latestQuestRef.current,
            userDocExists: userDocExistsRef.current,
            leaderboardDocExists: leaderboardDocExistsRef.current,
          });
          userDocExistsRef.current = true;
          leaderboardDocExistsRef.current = true;
          setSyncStatus('saved');
          setLastSyncedAt(
            new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          );
          return true;
        } catch {
          setSyncStatus('error');
          return false;
        }
      }
      return true;
    },
    [user],
  );

  /**
   * Toggles Senior & Child Easy-Read Mode (larger friendly typography and high-clarity spacing).
   */
  const toggleEasyReadMode = useCallback(() => {
    const nextVal = !latestProfileRef.current.easyReadMode;
    logFunctionCall('useAuthAndProfile.toggleEasyReadMode', { easyReadMode: nextVal });
    void updateProfile({ easyReadMode: nextVal });
    onToast(nextVal ? 'Big Text & Easy-Read Mode turned ON.' : 'Standard text size restored.');
  }, [updateProfile, onToast]);

  /**
   * Saves a newly redeemed HPB or NTUC FairPrice voucher to the user's cloud subcollection.
   *
   * @param voucher - Newly redeemed e-voucher.
   */
  const syncVoucherToCloud = useCallback(
    async (voucher: RedeemedVoucher) => {
      if (!user) return;
      logFunctionCall('useAuthAndProfile.syncVoucherToCloud', {
        uid: user.uid,
        voucherId: voucher.id,
      });
      try {
        await saveRedeemedVoucherToCloud(user.uid, voucher);
      } catch (err) {
        console.error('[useAuthAndProfile] Voucher cloud sync failed:', err);
      }
    },
    [user],
  );

  return {
    user,
    authReady,
    signingIn,
    syncStatus,
    lastSyncedAt,
    profile,
    signInWithGoogle,
    signOutAccount,
    updateProfile,
    toggleEasyReadMode,
    syncVoucherToCloud,
  };
}
