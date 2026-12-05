/**
 * @fileoverview Pure Gamification Engine for ReturnRight SG's Walk-to-Recycle Mode (Eco Coins).
 *
 * Encapsulates all deterministic calculations for ReturnRight SG's standardized Eco Coin economy,
 * Rank Tier progression & perks, and Daily Task progress evaluation:
 *
 * 1. **Walking Quest Rewards**: Converts pedestrian walking distance to a BCRS machine into
 *    estimated steps, calories burned, and Eco Coin rewards (optionally boosted by the user's
 *    active Rank Tier Coin Booster).
 * 2. **Rank Tier Progression**: Resolves the user's current Recycler Rank Title (from *Kampong
 *    Starter* up to god-tier *Merlion Earth Guardian*) based on lifetime Eco Coins earned,
 *    exposing their Coin Booster, Birthday Reward, and F&B Discount benefits.
 * 3. **Daily Task Progress**: Computes live progress against each daily walking or recycling goal.
 * 4. **Voucher Code Issuance**: Generates authentic-format redemption codes for Health Promotion
 *    Board (HPB Healthy 365) and NTUC FairPrice e-vouchers.
 *
 * Use Cases:
 * - Powering the Walk Quest HUD, 3D third-person explorer badge, Donation Tiers rank ladder,
 *   Daily Tasks checklist, and HPB/NTUC voucher redemption.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  ActiveWalkQuest,
  BcrsMachineWithDistance,
  DailyTaskDefinition,
  LatLng,
  QuestState,
  RecyclerRankTitle,
  VoucherPartner,
} from '../types/bcrs.ts';
import { logFunctionCall } from './logger.ts';

export interface RankProgressSummary {
  currentRank: RecyclerRankTitle;
  nextRank: RecyclerRankTitle | null;
  coinsToNextRank: number;
  progressPct: number;
}

/**
 * Returns the local calendar date key (`YYYY-MM-DD`) used to reset Daily Tasks cleanly each day.
 *
 * @returns Current local calendar date string.
 */
export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculates walking quest health metrics (steps, calories) and Eco Coin rewards for walking
 * a given distance to a BCRS Reverse Vending Machine.
 *
 * @param distanceMeters - Pedestrian distance in meters to the selected BCRS machine.
 * @param coinBoosterMultiplier - Optional active Rank Tier Coin Booster multiplier (defaults to 1.0).
 * @returns Estimated steps, calories burned, and Eco Coins awarded upon arrival.
 */
export function calculateWalkQuestReward(
  distanceMeters: number,
  coinBoosterMultiplier = 1.0,
): {
  estimatedSteps: number;
  estimatedCalories: number;
  rewardCoins: number;
} {
  logFunctionCall('calculateWalkQuestReward', { distanceMeters, coinBoosterMultiplier });
  const safeMeters = Math.max(50, Math.round(distanceMeters));
  const estimatedSteps = Math.round(safeMeters * APP_CONFIG.gamification.stepsPerMeter);
  const estimatedCalories = Math.max(
    4,
    Math.round(estimatedSteps * APP_CONFIG.gamification.caloriesPerStep),
  );
  const distanceBonus = Math.floor(safeMeters / 100) * APP_CONFIG.gamification.coinsPer100mWalk;
  const baseCoins = Math.min(
    APP_CONFIG.gamification.maxWalkQuestCoins,
    APP_CONFIG.gamification.baseWalkQuestCoins + distanceBonus,
  );
  const rewardCoins = Math.max(1, Math.round(baseCoins * Math.max(1, coinBoosterMultiplier)));
  return { estimatedSteps, estimatedCalories, rewardCoins };
}

/**
 * Creates a fresh `ActiveWalkQuest` record targeting a specific Singapore BCRS machine.
 *
 * @param origin - User's starting coordinate.
 * @param machine - Target BCRS machine enriched with distance.
 * @param coinBoosterMultiplier - Active Rank Tier Coin Booster multiplier.
 * @returns Initialized active walking quest at 0% progress.
 */
export function createWalkQuestForMachine(
  origin: LatLng,
  machine: BcrsMachineWithDistance,
  coinBoosterMultiplier = 1.0,
): ActiveWalkQuest {
  logFunctionCall('createWalkQuestForMachine', {
    origin,
    machineId: machine.id,
    distanceMeters: machine.distanceMeters,
    coinBoosterMultiplier,
  });
  const metrics = calculateWalkQuestReward(machine.distanceMeters, coinBoosterMultiplier);
  return {
    machineId: machine.id,
    machineName: machine.name,
    machineCode: machine.machineCode,
    startOrigin: origin,
    targetLocation: { lat: machine.lat, lng: machine.lng },
    totalDistanceMeters: machine.distanceMeters,
    estimatedSteps: metrics.estimatedSteps,
    estimatedCalories: metrics.estimatedCalories,
    rewardCoins: metrics.rewardCoins,
    progressPct: 0,
    startedAt: new Date().toISOString(),
  };
}

/**
 * Linearly interpolates the explorer avatar's current map position between quest origin and
 * destination based on walk completion percentage (`0` to `100`).
 *
 * @param start - Starting WGS-84 coordinate.
 * @param target - Destination BCRS machine coordinate.
 * @param progressPct - Walk progress percentage from 0 to 100.
 * @returns Interpolated current avatar `LatLng` position.
 */
export function interpolateQuestPosition(
  start: LatLng,
  target: LatLng,
  progressPct: number,
): LatLng {
  logFunctionCall('interpolateQuestPosition', { start, target, progressPct });
  const t = Math.max(0, Math.min(1, progressPct / 100));
  return {
    lat: start.lat + (target.lat - start.lat) * t,
    lng: start.lng + (target.lng - start.lng) * t,
  };
}

/**
 * Resolves the user's current Recycler Rank Tier (with Coin Booster, Birthday Reward, and F&B
 * Discounts) and computes exact progress toward the next tier based on lifetime Eco Coins.
 *
 * @param lifetimeEcoCoins - Cumulative Eco Coins earned by the user.
 * @returns Current rank metadata, next rank (or null if max god-tier reached), and progress %.
 */
export function resolveRecyclerRank(lifetimeEcoCoins: number): RankProgressSummary {
  logFunctionCall('resolveRecyclerRank', { lifetimeEcoCoins });
  const ranks = APP_CONFIG.gamification.rankTitles;
  const safeCoins = Math.max(0, Math.floor(lifetimeEcoCoins));

  let currentIndex = 0;
  for (let i = 0; i < ranks.length; i++) {
    if (safeCoins >= ranks[i].minCoins) {
      currentIndex = i;
    }
  }

  const currentRank = ranks[currentIndex];
  const nextRank = currentIndex + 1 < ranks.length ? ranks[currentIndex + 1] : null;

  if (!nextRank) {
    return {
      currentRank,
      nextRank: null,
      coinsToNextRank: 0,
      progressPct: 100,
    };
  }

  const span = Math.max(1, nextRank.minCoins - currentRank.minCoins);
  const gainedInTier = safeCoins - currentRank.minCoins;
  const progressPct = Math.max(0, Math.min(100, Math.round((gainedInTier / span) * 100)));

  return {
    currentRank,
    nextRank,
    coinsToNextRank: Math.max(0, nextRank.minCoins - safeCoins),
    progressPct,
  };
}

/**
 * Evaluates a single Daily Task's current progress value, completion state, and percentage bar
 * against the user's `QuestState` counters for today.
 *
 * @param task - Daily Task definition from `APP_CONFIG.gamification.dailyTasks`.
 * @param questState - Current user quest state.
 * @returns Progress count, percentage (`0`–`100`), whether ready to claim, and whether claimed.
 */
export function evaluateDailyTaskProgress(
  task: DailyTaskDefinition,
  questState: QuestState,
): {
  currentValue: number;
  progressPct: number;
  isComplete: boolean;
  isClaimed: boolean;
} {
  const currentValue =
    task.metric === 'walks'
      ? questState.dailyWalksCompleted
      : task.metric === 'steps'
        ? questState.dailyStepsWalked
        : questState.dailyContainersRecycled;

  const progressPct = Math.min(100, Math.round((currentValue / Math.max(1, task.target)) * 100));
  const isClaimed = questState.claimedDailyTaskIds.includes(task.id);
  const isComplete = currentValue >= task.target;

  return {
    currentValue,
    progressPct,
    isComplete,
    isClaimed,
  };
}

/**
 * Generates a formatted e-voucher serial code for redeemed HPB or NTUC FairPrice vouchers.
 *
 * @param partner - Issuing Singapore reward partner (`HPB` or `NTUC FairPrice`).
 * @returns Formatted e-voucher redemption code string.
 */
export function generateVoucherCode(partner: VoucherPartner): string {
  logFunctionCall('generateVoucherCode', { partner });
  const prefix = partner === 'HPB' ? 'HPB365' : 'NTUCFP';
  const blockA = Math.floor(1000 + Math.random() * 9000);
  const blockB = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${blockA}-${blockB}`;
}
