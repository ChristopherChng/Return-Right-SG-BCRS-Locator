/**
 * @fileoverview Persistent Eco Coins, Daily Tasks, Rank Tier & Voucher Redemption Store Hook.
 *
 * Manages all player progression state for ReturnRight SG's Walk-to-Recycle mode in browser
 * `localStorage` (zero login required), standardized exclusively on **Eco Coins**:
 *
 * 1. Tracks spendable **Eco Coins** (`ecoCoins`) and cumulative **Lifetime Eco Coins**
 *    (`lifetimeEcoCoins`) so users progress through Recycler Rank Tiers (unlocking higher Coin
 *    Boosters, Birthday Rewards, and F&B Discounts) without losing their tier when redeeming
 *    HPB or NTUC FairPrice vouchers.
 * 2. Applies the user's active Rank Tier **Coin Booster** multiplier automatically whenever
 *    containers are recycled or walk quests complete.
 * 3. Tracks daily healthy walking and recycling progress for **Daily Tasks** (`dailyTasks`) with
 *    automatic calendar-day resets and duplicate-claim protection.
 * 4. Handles redeeming Eco Coins for **Health Promotion Board (HPB Healthy 365)** and
 *    **NTUC FairPrice** e-vouchers, persisting issued QR voucher codes locally.
 *
 * Use Cases:
 * - Powering the Walk Quest HUD, 3D Explorer Rank badge, Donation Tiers (Rank Ladder & Perks),
 *   Daily Tasks checklist, and HPB/NTUC Voucher redemption.
 */

import { useCallback, useEffect, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  ActiveWalkQuest,
  DailyTaskDefinition,
  QuestState,
  RedeemedVoucher,
  RewardVoucherOffer,
} from '../types/bcrs.ts';
import {
  evaluateDailyTaskProgress,
  generateVoucherCode,
  getTodayDateKey,
  resolveRecyclerRank,
} from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';

/**
 * Creates the initial seeded Eco Coins & Daily Tasks state for hackathon demos.
 *
 * @returns Initial `QuestState` with starter Eco Coins, steps, and daily progress.
 */
function buildInitialQuestState(): QuestState {
  logFunctionCall('buildInitialQuestState', {});
  return {
    ecoCoins: APP_CONFIG.gamification.initialEcoCoins,
    lifetimeEcoCoins: APP_CONFIG.gamification.initialLifetimeEcoCoins,
    totalStepsWalked: APP_CONFIG.gamification.initialStepsWalked,
    totalMetersWalked: APP_CONFIG.gamification.initialMetersWalked,
    completedWalkQuests: 2,
    dailyDateKey: getTodayDateKey(),
    dailyWalksCompleted: APP_CONFIG.gamification.initialDailyWalks,
    dailyContainersRecycled: APP_CONFIG.gamification.initialDailyContainers,
    dailyStepsWalked: APP_CONFIG.gamification.initialDailySteps,
    claimedDailyTaskIds: [],
    redeemedVouchers: [],
  };
}

/**
 * Hydrates persisted gamification state from `window.localStorage`, rolling over daily counters
 * automatically if the stored date is from a previous calendar day.
 *
 * @returns Stored `QuestState` or clean seeded initial state.
 */
function loadPersistedQuestState(): QuestState {
  logFunctionCall('loadPersistedQuestState', {
    storageKey: APP_CONFIG.gamification.storageKey,
  });
  const todayKey = getTodayDateKey();

  try {
    const raw = window.localStorage.getItem(APP_CONFIG.gamification.storageKey);
    if (!raw) return buildInitialQuestState();
    const parsed = JSON.parse(raw) as Partial<QuestState>;
    if (typeof parsed.ecoCoins !== 'number') {
      return buildInitialQuestState();
    }

    const isSameDay = parsed.dailyDateKey === todayKey;
    return {
      ecoCoins: parsed.ecoCoins,
      lifetimeEcoCoins:
        typeof parsed.lifetimeEcoCoins === 'number'
          ? Math.max(parsed.lifetimeEcoCoins, parsed.ecoCoins)
          : parsed.ecoCoins,
      totalStepsWalked: parsed.totalStepsWalked ?? 0,
      totalMetersWalked: parsed.totalMetersWalked ?? 0,
      completedWalkQuests: parsed.completedWalkQuests ?? 0,
      dailyDateKey: todayKey,
      dailyWalksCompleted: isSameDay ? (parsed.dailyWalksCompleted ?? 0) : 0,
      dailyContainersRecycled: isSameDay ? (parsed.dailyContainersRecycled ?? 0) : 0,
      dailyStepsWalked: isSameDay ? (parsed.dailyStepsWalked ?? 0) : 0,
      claimedDailyTaskIds:
        isSameDay && Array.isArray(parsed.claimedDailyTaskIds) ? parsed.claimedDailyTaskIds : [],
      redeemedVouchers: Array.isArray(parsed.redeemedVouchers) ? parsed.redeemedVouchers : [],
    };
  } catch {
    return buildInitialQuestState();
  }
}

export interface QuestStoreApi {
  questState: QuestState;
  awardWalkQuestCompletion: (quest: ActiveWalkQuest) => {
    coinsEarned: number;
    stepsEarned: number;
  };
  awardContainerRecycleCoins: (containerCount: number) => number;
  claimDailyTask: (
    task: DailyTaskDefinition,
  ) => { ok: boolean; error?: string; coinsEarned: number };
  redeemVoucherOffer: (
    offer: RewardVoucherOffer,
  ) => { ok: boolean; error?: string; voucher?: RedeemedVoucher };
  hydrateFromCloud: (patch: Partial<QuestState>) => void;
  resetDemoQuests: () => void;
}

/**
 * React hook providing persistent Eco Coins, Rank Tier Coin Booster rewards, Daily Task claims,
 * and HPB / NTUC FairPrice voucher redemption.
 *
 * @returns Current quest state and mutation handlers.
 */
export function useQuestStore(): QuestStoreApi {
  const [questState, setQuestState] = useState<QuestState>(() => loadPersistedQuestState());

  useEffect(() => {
    try {
      window.localStorage.setItem(APP_CONFIG.gamification.storageKey, JSON.stringify(questState));
    } catch {
      // Ignore storage quota exceptions
    }
  }, [questState]);

  /**
   * Credits Eco Coins, steps, and daily walk progress upon completing a walk to a BCRS RVM.
   *
   * @param quest - Completed walking quest object.
   * @returns Eco Coins and steps awarded.
   */
  const awardWalkQuestCompletion = useCallback((quest: ActiveWalkQuest) => {
    logFunctionCall('useQuestStore.awardWalkQuestCompletion', {
      machineId: quest.machineId,
      rewardCoins: quest.rewardCoins,
      estimatedSteps: quest.estimatedSteps,
    });

    const todayKey = getTodayDateKey();
    setQuestState((prev) => {
      const sameDay = prev.dailyDateKey === todayKey;
      return {
        ...prev,
        ecoCoins: prev.ecoCoins + quest.rewardCoins,
        lifetimeEcoCoins: prev.lifetimeEcoCoins + quest.rewardCoins,
        totalStepsWalked: prev.totalStepsWalked + quest.estimatedSteps,
        totalMetersWalked: prev.totalMetersWalked + quest.totalDistanceMeters,
        completedWalkQuests: prev.completedWalkQuests + 1,
        dailyDateKey: todayKey,
        dailyWalksCompleted: (sameDay ? prev.dailyWalksCompleted : 0) + 1,
        dailyStepsWalked: (sameDay ? prev.dailyStepsWalked : 0) + quest.estimatedSteps,
        dailyContainersRecycled: sameDay ? prev.dailyContainersRecycled : 0,
        claimedDailyTaskIds: sameDay ? prev.claimedDailyTaskIds : [],
      };
    });

    return {
      coinsEarned: quest.rewardCoins,
      stepsEarned: quest.estimatedSteps,
    };
  }, []);

  /**
   * Awards Rank-Tier-boosted Eco Coins whenever containers are returned at a BCRS RVM or settled
   * via Receipt Claim, and increments today's Daily Task container counter.
   *
   * @param containerCount - Number of bottles/cans recycled.
   * @returns Total Eco Coins awarded (including active Coin Booster).
   */
  const awardContainerRecycleCoins = useCallback(
    (containerCount: number): number => {
      logFunctionCall('useQuestStore.awardContainerRecycleCoins', { containerCount });
      const safeCount = Math.max(0, Math.floor(containerCount));
      if (safeCount === 0) return 0;

      const currentRank = resolveRecyclerRank(questState.lifetimeEcoCoins).currentRank;
      const baseCoins = safeCount * APP_CONFIG.gamification.coinsPerContainer;
      const boostedCoins = Math.max(
        baseCoins,
        Math.round(baseCoins * currentRank.coinBoosterMultiplier),
      );
      const todayKey = getTodayDateKey();

      setQuestState((prev) => {
        const sameDay = prev.dailyDateKey === todayKey;
        return {
          ...prev,
          ecoCoins: prev.ecoCoins + boostedCoins,
          lifetimeEcoCoins: prev.lifetimeEcoCoins + boostedCoins,
          dailyDateKey: todayKey,
          dailyContainersRecycled: (sameDay ? prev.dailyContainersRecycled : 0) + safeCount,
          dailyWalksCompleted: sameDay ? prev.dailyWalksCompleted : 0,
          dailyStepsWalked: sameDay ? prev.dailyStepsWalked : 0,
          claimedDailyTaskIds: sameDay ? prev.claimedDailyTaskIds : [],
        };
      });

      return boostedCoins;
    },
    [questState.lifetimeEcoCoins],
  );

  /**
   * Claims a completed Daily Task reward in Eco Coins and prevents duplicate claims today.
   *
   * @param task - Daily Task definition from `APP_CONFIG.gamification.dailyTasks`.
   * @returns Claim outcome including Eco Coins awarded.
   */
  const claimDailyTask = useCallback(
    (task: DailyTaskDefinition): { ok: boolean; error?: string; coinsEarned: number } => {
      logFunctionCall('useQuestStore.claimDailyTask', { taskId: task.id });

      const status = evaluateDailyTaskProgress(task, questState);
      if (status.isClaimed) {
        return {
          ok: false,
          error: `"${task.title}" has already been claimed today.`,
          coinsEarned: 0,
        };
      }

      if (!status.isComplete) {
        const remaining = Math.max(1, task.target - status.currentValue);
        return {
          ok: false,
          error: `Need ${remaining.toLocaleString()} more to complete "${task.title}".`,
          coinsEarned: 0,
        };
      }

      setQuestState((prev) => ({
        ...prev,
        ecoCoins: prev.ecoCoins + task.rewardCoins,
        lifetimeEcoCoins: prev.lifetimeEcoCoins + task.rewardCoins,
        claimedDailyTaskIds: [...prev.claimedDailyTaskIds, task.id],
      }));

      return {
        ok: true,
        coinsEarned: task.rewardCoins,
      };
    },
    [questState],
  );

  /**
   * Redeems a Health Promotion Board (HPB) or NTUC FairPrice voucher using Eco Coins only.
   * Spending Eco Coins never reduces `lifetimeEcoCoins` or the user's unlocked Rank Tier.
   *
   * @param offer - Selected voucher offer from `APP_CONFIG.gamification.voucherCatalog`.
   * @returns Outcome object containing the newly issued `RedeemedVoucher` on success.
   */
  const redeemVoucherOffer = useCallback(
    (offer: RewardVoucherOffer): { ok: boolean; error?: string; voucher?: RedeemedVoucher } => {
      logFunctionCall('useQuestStore.redeemVoucherOffer', {
        offerId: offer.id,
        partner: offer.partner,
        costCoins: offer.costCoins,
      });

      if (questState.ecoCoins < offer.costCoins) {
        return {
          ok: false,
          error: `Need ${offer.costCoins - questState.ecoCoins} more Eco Coins to redeem this voucher.`,
        };
      }

      const now = new Date();
      const expiry = new Date(now.getTime() + offer.validDays * 24 * 60 * 60 * 1000);
      const voucher: RedeemedVoucher = {
        id: `vch-${Date.now()}`,
        offerId: offer.id,
        partner: offer.partner,
        title: offer.title,
        valueSgd: offer.valueSgd,
        voucherCode: generateVoucherCode(offer.partner),
        paidWith: `${offer.costCoins} Eco Coins`,
        redeemedAt: now.toISOString(),
        expiresAt: expiry.toISOString(),
      };

      setQuestState((prev) => ({
        ...prev,
        ecoCoins: prev.ecoCoins - offer.costCoins,
        redeemedVouchers: [voucher, ...prev.redeemedVouchers],
      }));

      return { ok: true, voucher };
    },
    [questState.ecoCoins],
  );

  /**
   * Hydrates Eco Coins, steps, daily tasks, and redeemed vouchers from Cloud Firestore on sign-in.
   *
   * @param patch - Cloud-persisted `QuestState` fields.
   */
  const hydrateFromCloud = useCallback((patch: Partial<QuestState>) => {
    logFunctionCall('useQuestStore.hydrateFromCloud', {
      ecoCoins: patch.ecoCoins,
      lifetimeEcoCoins: patch.lifetimeEcoCoins,
    });
    setQuestState((prev) => ({
      ...prev,
      ...patch,
      redeemedVouchers:
        Array.isArray(patch.redeemedVouchers) && patch.redeemedVouchers.length > 0
          ? patch.redeemedVouchers
          : prev.redeemedVouchers,
    }));
  }, []);

  /**
   * Resets all walk quests, Eco Coins, daily tasks, and vouchers back to initial demo defaults.
   */
  const resetDemoQuests = useCallback(() => {
    logFunctionCall('useQuestStore.resetDemoQuests', {});
    setQuestState(buildInitialQuestState());
  }, []);

  return {
    questState,
    awardWalkQuestCompletion,
    awardContainerRecycleCoins,
    claimDailyTask,
    redeemVoucherOffer,
    hydrateFromCloud,
    resetDemoQuests,
  };
}
