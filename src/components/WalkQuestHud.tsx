/**
 * @fileoverview Walk-to-Recycle Explorer HUD Component (Standardized on Eco Coins).
 *
 * Renders a clean civic-utility gamification bar directly above the BCRS 3D Explorer & Google Map:
 *
 * 1. Displays the user's current **Recycler Rank Title** (from *Kampong Starter* up to god-tier
 *    *Merlion Earth Guardian*), active **Coin Booster** perk, progress toward the next tier,
 *    unified **Eco Coins** balance, **Steps Walked**, and one-tap buttons for **Daily Tasks**,
 *    **Donation Tiers**, and **HPB & NTUC Vouchers**.
 * 2. When a **Walk-to-Recycle Quest** is underway, renders an interactive mission bar tracking
 *    remaining distance, steps, calories, boosted Eco Coin reward, and live walking controls.
 *
 * Use Cases:
 * - Mounted inside `BcrsLocatorView` as the top gamification strip.
 */

import {
  Award,
  ClipboardCheck,
  Coins,
  Footprints,
  Gift,
  LocateFixed,
  Target,
  X,
  Zap,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type { GpsTrackingStatus } from '../hooks/useGpsWalkTracker.ts';
import type { ActiveWalkQuest, QuestState } from '../types/bcrs.ts';
import { formatDistanceLabel } from '../utils/capacityCalculator.ts';
import {
  evaluateDailyTaskProgress,
  resolveRecyclerRank,
} from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';
import type { RewardsModalTab } from './RewardsVoucherModal.tsx';

interface WalkQuestHudProps {
  questState: QuestState;
  activeQuest: ActiveWalkQuest | null;
  gpsStatus: GpsTrackingStatus;
  gpsAccuracyMeters: number | null;
  gpsDistanceToTargetMeters: number | null;
  onEnableGpsTracking: () => void;
  onCompleteWalkQuest: () => void;
  onCancelWalkQuest: () => void;
  onOpenRewardsModal: (initialTab?: RewardsModalTab) => void;
}

/**
 * Renders the Explorer Rank HUD (Eco Coins, active Coin Booster, Steps, Daily Tasks) and the
 * active GPS-only Walk-to-Recycle mission strip.
 *
 * @param props - Persistent Eco Coins & daily task state, active walk quest, GPS state, and handlers.
 * @returns Compact responsive civic gamification HUD.
 */
export function WalkQuestHud({
  questState,
  activeQuest,
  gpsStatus,
  gpsAccuracyMeters,
  gpsDistanceToTargetMeters,
  onEnableGpsTracking,
  onCompleteWalkQuest,
  onCancelWalkQuest,
  onOpenRewardsModal,
}: WalkQuestHudProps) {
  const { t } = useLanguage();
  const rankSummary = resolveRecyclerRank(questState.lifetimeEcoCoins);

  const claimableDailyTasksCount = APP_CONFIG.gamification.dailyTasks.filter((task) => {
    const status = evaluateDailyTaskProgress(task, questState);
    return status.isComplete && !status.isClaimed;
  }).length;

  const remainingMeters = activeQuest
    ? gpsDistanceToTargetMeters !== null
      ? Math.max(0, gpsDistanceToTargetMeters)
      : Math.max(0, Math.round(activeQuest.totalDistanceMeters * (1 - activeQuest.progressPct / 100)))
    : 0;
  const walkedStepsSoFar = activeQuest
    ? Math.round(activeQuest.estimatedSteps * (activeQuest.progressPct / 100))
    : 0;

  return (
    <section
      aria-label="Walk-to-Recycle Explorer HUD"
      className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5"
    >
      {/* Top Row: Rank Title, Eco Coins, Steps & Quick Actions */}
      <div className="flex flex-col gap-3.5 lg:flex-row lg:items-center lg:justify-between">
        {/* Rank Title + Progress */}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className="font-semibold text-emerald-700">
              {t.hud.tier} {rankSummary.currentRank.tierLevel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
              <Zap className="h-3 w-3 text-amber-500" aria-hidden="true" />
              {rankSummary.currentRank.coinBoosterMultiplier.toFixed(2).replace(/\.00$/, '.0')}x{' '}
              {t.hud.coinsMultiplier}
            </span>
          </div>

          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 sm:text-xl">
              {rankSummary.currentRank.name}
            </h2>
            {rankSummary.nextRank ? (
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {rankSummary.coinsToNextRank.toLocaleString()} {t.hud.coinsToNext}
              </span>
            ) : (
              <span className="font-mono text-xs font-semibold text-emerald-700">
                {t.hud.maxTier}
              </span>
            )}
          </div>

          <div className="mt-2 flex items-center gap-2.5">
            <div className="h-2 max-w-xs flex-1 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-600 transition-all duration-200"
                style={{ width: `${rankSummary.progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] font-semibold tabular-nums text-slate-600">
              {rankSummary.progressPct}%
            </span>
          </div>
        </div>

        {/* Eco Coins + Steps + Action Buttons */}
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-3">
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 px-3.5 py-2">
            <div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Coins className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                <span>{t.hud.ecoCoins}</span>
              </div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900">
                {questState.ecoCoins.toLocaleString()}
              </div>
            </div>

            <div className="border-l border-slate-200 pl-3">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Footprints className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>{t.hud.steps}</span>
              </div>
              <div className="mt-0.5 font-mono text-base font-bold tabular-nums text-slate-900">
                {questState.totalStepsWalked.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => {
                logFunctionCall('WalkQuestHud.openDailyTasks', {});
                onOpenRewardsModal('tasks');
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
            >
              <ClipboardCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {claimableDailyTasksCount > 0
                  ? `${t.hud.tasksReady} (${claimableDailyTasksCount})`
                  : t.hud.dailyTasks}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                logFunctionCall('WalkQuestHud.openVouchers', {});
                onOpenRewardsModal('vouchers');
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <Gift className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{t.hud.vouchers}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logFunctionCall('WalkQuestHud.openDonationTiers', {});
                onOpenRewardsModal('tiers');
              }}
              aria-label="View Donation Tiers and Rank Benefits"
              title="Donation Tiers & Perks"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <Award className="h-4 w-4 text-emerald-700" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Active Walk-to-Recycle Mission Bar */}
      {activeQuest && (
        <div className="mt-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-emerald-900">
                <Target className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span className="font-semibold">{t.hud.walkQuest}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold tabular-nums text-amber-800">
                  +{activeQuest.rewardCoins} {t.hud.ecoCoins}
                </span>
              </div>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
                {activeQuest.machineName}
              </p>
              <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-600">
                {remainingMeters > 0
                  ? `${formatDistanceLabel(remainingMeters)} ${t.locator.leftSuffix}`
                  : t.hud.arrived}
                <span className="mx-1.5 text-slate-300">·</span>
                {walkedStepsSoFar.toLocaleString()} / {activeQuest.estimatedSteps.toLocaleString()}{' '}
                {t.machine.steps}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {activeQuest.progressPct < 100 ? (
                gpsStatus === 'watching' ? (
                  <div className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 py-2 text-xs font-bold text-emerald-900 sm:flex-none">
                    <LocateFixed className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <span>
                      {t.locator.gpsActive}
                      {gpsAccuracyMeters ? ` (±${gpsAccuracyMeters}m)` : ''}
                    </span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      logFunctionCall('WalkQuestHud.onEnableGpsTracking', {
                        machineId: activeQuest.machineId,
                      });
                      onEnableGpsTracking();
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap sm:flex-none"
                  >
                    <LocateFixed className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {gpsStatus === 'requesting' ? t.locator.connecting : t.hud.enableGps}
                    </span>
                  </button>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    logFunctionCall('WalkQuestHud.onCompleteWalkQuest', {
                      machineId: activeQuest.machineId,
                    });
                    onCompleteWalkQuest();
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap sm:flex-none"
                >
                  <Coins className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {t.hud.claimCoins} +{activeQuest.rewardCoins}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={onCancelWalkQuest}
                aria-label="Cancel walk quest"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-emerald-100">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-200"
              style={{ width: `${activeQuest.progressPct}%` }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
