/**
 * @fileoverview Donation Tiers (Rank Titles & Perks), Daily Tasks & HPB/NTUC Voucher Modal.
 *
 * Provides a clean three-tab rewards hub powered exclusively by **Eco Coins**:
 *
 * 1. **Donation Tiers (`tiers`)**: Showcases the 6-tier **Recycler Rank Titles** ladder (*Kampong
 *    Starter* up to god-tier *Merlion Earth Guardian*), with concrete benefits unlocked at every
 *    tier: **Coin Booster** multiplier (`1.0x` to `2.0x`), **Birthday Reward**, and **F&B
 *    Discounts** at participating Singapore kopitiams and eateries.
 * 2. **Daily Tasks (`tasks`)**: Replaces static milestone drops with encouraging daily walking and
 *    recycling challenges that refresh every day and reward bonus **Eco Coins**.
 * 3. **HPB & NTUC Vouchers (`vouchers`)**: Displays the user's redeemed QR e-vouchers and lets them
 *    redeem Eco Coins for official **Health Promotion Board (Healthy 365)** and **NTUC FairPrice**
 *    e-vouchers without ever reducing their unlocked Rank Tier.
 *
 * Use Cases:
 * - Opened from the Walk-to-Recycle Explorer HUD or 3D Explorer Rank portrait.
 */

import { useEffect, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Award,
  Cake,
  CheckCircle2,
  ClipboardCheck,
  Coins,
  Gift,
  Plus,
  Ticket,
  Utensils,
  X,
  Zap,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  DailyTaskDefinition,
  QuestState,
  RedeemedVoucher,
  RewardVoucherOffer,
} from '../types/bcrs.ts';
import {
  evaluateDailyTaskProgress,
  resolveRecyclerRank,
} from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';

export type RewardsModalTab = 'tiers' | 'tasks' | 'vouchers';

interface RewardsVoucherModalProps {
  isOpen: boolean;
  initialTab: RewardsModalTab;
  questState: QuestState;
  totalContainersRecycled: number;
  onClose: () => void;
  onClaimDailyTask: (
    task: DailyTaskDefinition,
  ) => { ok: boolean; error?: string; coinsEarned: number };
  onRedeemVoucher: (
    offer: RewardVoucherOffer,
  ) => { ok: boolean; error?: string; voucher?: RedeemedVoucher };
  onDemoCommunityDrop: (containerCount: number) => void;
}

/**
 * Renders the interactive Donation Tiers (Rank Titles & Perks), Daily Tasks, and HPB/NTUC
 * Voucher Redemption modal standardized exclusively on Eco Coins.
 *
 * @param props - Modal visibility, active tab, quest state, container count, and action handlers.
 * @returns Accessible modal overlay or null when closed.
 */
export function RewardsVoucherModal({
  isOpen,
  initialTab,
  questState,
  totalContainersRecycled,
  onClose,
  onClaimDailyTask,
  onRedeemVoucher,
  onDemoCommunityDrop,
}: RewardsVoucherModalProps) {
  const [activeTab, setActiveTab] = useState<RewardsModalTab>(initialTab);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setFeedback(null);
    }
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const rankSummary = resolveRecyclerRank(questState.lifetimeEcoCoins);
  const readyTasksCount = APP_CONFIG.gamification.dailyTasks.filter((task) => {
    const p = evaluateDailyTaskProgress(task, questState);
    return p.isComplete && !p.isClaimed;
  }).length;

  /**
   * Attempts to claim a completed Daily Task and surfaces immediate Eco Coin feedback.
   *
   * @param task - Daily Task definition.
   */
  const handleClaimTask = (task: DailyTaskDefinition) => {
    logFunctionCall('RewardsVoucherModal.handleClaimTask', { taskId: task.id });
    const outcome = onClaimDailyTask(task);
    if (outcome.ok) {
      setFeedback({
        type: 'success',
        message: `Task completed! +${outcome.coinsEarned} Eco Coins added to your balance.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: outcome.error || 'Complete the task goal first to claim Eco Coins.',
      });
    }
  };

  /**
   * Redeems a Health Promotion Board or NTUC FairPrice voucher using Eco Coins.
   *
   * @param offer - Selected voucher offer.
   */
  const handleRedeem = (offer: RewardVoucherOffer) => {
    logFunctionCall('RewardsVoucherModal.handleRedeem', { offerId: offer.id });
    const outcome = onRedeemVoucher(offer);
    if (outcome.ok && outcome.voucher) {
      setFeedback({
        type: 'success',
        message: `Redeemed ${offer.title}! Voucher code ${outcome.voucher.voucherCode} is ready above.`,
      });
    } else {
      setFeedback({
        type: 'error',
        message: outcome.error || 'Unable to redeem voucher.',
      });
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Donation Tiers, Daily Tasks and HPB/NTUC Vouchers"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-xl sm:rounded-3xl">
        {/* Sticky Modal Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              Lv.{rankSummary.currentRank.tierLevel} {rankSummary.currentRank.name} ·{' '}
              {rankSummary.currentRank.coinBoosterLabel}
            </p>
            <h2 className="mt-0.5 font-display text-lg font-bold text-slate-900 sm:text-xl">
              Eco Coins, Rank Tiers &amp; Daily Tasks
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close rewards hub"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Unified Eco Coins Balance + 3 Clean Tabs */}
        <div className="border-b border-slate-100 bg-slate-50/80 px-5 py-3 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 font-mono text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100/80 px-2.5 py-1 font-bold text-amber-950">
                <Coins className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
                {questState.ecoCoins.toLocaleString()} Eco Coins
              </span>
              <span className="text-slate-500">
                Lifetime: {questState.lifetimeEcoCoins.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
              {(
                [
                  { id: 'tiers', label: 'Donation Tiers' },
                  {
                    id: 'tasks',
                    label: readyTasksCount > 0 ? `Daily Tasks (${readyTasksCount})` : 'Daily Tasks',
                  },
                  {
                    id: 'vouchers',
                    label:
                      questState.redeemedVouchers.length > 0
                        ? `Vouchers (${questState.redeemedVouchers.length})`
                        : 'HPB & NTUC',
                  },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    logFunctionCall('RewardsVoucherModal.setActiveTab', { tab: tab.id });
                    setActiveTab(tab.id);
                  }}
                  className={`min-h-[38px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                    activeTab === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {feedback && (
            <div
              className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium ${
                feedback.type === 'success'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {feedback.message}
            </div>
          )}
        </div>

        {/* Scrollable Modal Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {/* TAB 1: DONATION TIERS (RECYCLER RANK TITLES + COIN BOOSTER, BIRTHDAY REWARD & F&B DISCOUNTS) */}
          {activeTab === 'tiers' && (
            <div className="space-y-4">
              {/* Active Rank Perks Highlight Banner */}
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/65 p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                        Your Active Tier · Level {rankSummary.currentRank.tierLevel}
                      </span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-900">
                      {rankSummary.currentRank.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {rankSummary.nextRank
                        ? `Earn ${rankSummary.coinsToNextRank.toLocaleString()} more lifetime Eco Coins to unlock ${rankSummary.nextRank.name} (${totalContainersRecycled.toLocaleString()} containers returned).`
                        : `Maximum God-Tier unlocked! All Eco Coin perks active (${totalContainersRecycled.toLocaleString()} containers returned).`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      logFunctionCall('RewardsVoucherModal.demoCommunityDrop', { count: 50 });
                      onDemoCommunityDrop(50);
                      setFeedback({
                        type: 'success',
                        message:
                          'Simulated +50 containers returned! Boosted Eco Coins & S$5.00 wallet credit added.',
                      });
                    }}
                    className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-bold text-emerald-900 transition-colors hover:bg-emerald-50 whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Demo +50 Cans</span>
                  </button>
                </div>

                {/* Active Benefits Strip */}
                <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <Zap className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Coin Booster
                      </p>
                      <p className="truncate font-bold text-slate-900">
                        {rankSummary.currentRank.coinBoosterLabel}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <Cake className="h-4 w-4 shrink-0 text-rose-500" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        Birthday Reward
                      </p>
                      <p className="truncate font-bold text-slate-900">
                        {rankSummary.currentRank.birthdayReward}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs shadow-2xs">
                    <Utensils className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase text-slate-500">
                        F&amp;B Discount
                      </p>
                      <p className="truncate font-bold text-slate-900">
                        {rankSummary.currentRank.fnbDiscount}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Complete 6-Tier Recycler Rank Ladder with Benefits */}
              <div className="space-y-2.5">
                {APP_CONFIG.gamification.rankTitles.map((rank) => {
                  const reached = questState.lifetimeEcoCoins >= rank.minCoins;
                  const isCurrent = rankSummary.currentRank.id === rank.id;

                  return (
                    <div
                      key={rank.id}
                      className={`rounded-2xl border p-4 transition-colors ${
                        isCurrent
                          ? 'border-emerald-400 bg-emerald-50/45 shadow-2xs'
                          : reached
                            ? 'border-slate-200 bg-white'
                            : 'border-slate-200/80 bg-slate-50/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`flex h-7 w-7 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                              isCurrent
                                ? 'bg-emerald-600 text-white'
                                : reached
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            L{rank.tierLevel}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <h4 className="text-sm font-bold text-slate-900">{rank.name}</h4>
                              {isCurrent && (
                                <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                  Current Tier
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-slate-500">{rank.tagline}</p>
                          </div>
                        </div>

                        <div className="font-mono text-xs font-bold tabular-nums">
                          <span className={reached ? 'text-emerald-700' : 'text-slate-500'}>
                            {rank.minCoins.toLocaleString()} Eco Coins
                          </span>
                        </div>
                      </div>

                      {/* 3 Concrete Rank Tier Benefits */}
                      <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-100 pt-3 text-xs sm:grid-cols-3">
                        <div className="flex items-start gap-1.5 text-slate-700">
                          <Zap className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                          <span>
                            <strong className="text-slate-900">Booster:</strong>{' '}
                            {rank.coinBoosterLabel}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5 text-slate-700">
                          <Cake className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-500" aria-hidden="true" />
                          <span>
                            <strong className="text-slate-900">Birthday:</strong>{' '}
                            {rank.birthdayReward}
                          </span>
                        </div>
                        <div className="flex items-start gap-1.5 text-slate-700">
                          <Utensils
                            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600"
                            aria-hidden="true"
                          />
                          <span>
                            <strong className="text-slate-900">F&amp;B:</strong> {rank.fnbDiscount}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: ENCOURAGING DAILY TASKS */}
          {activeTab === 'tasks' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <ClipboardCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <span>Today&apos;s Eco Challenges</span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Complete simple daily walking &amp; recycling goals to earn bonus Eco Coins and
                    level up your Rank Tier faster!
                  </p>
                </div>
                <div className="shrink-0 font-mono text-xs font-semibold tabular-nums text-emerald-700">
                  {questState.claimedDailyTaskIds.length} / {APP_CONFIG.gamification.dailyTasks.length}{' '}
                  claimed today
                </div>
              </div>

              <div className="space-y-3">
                {APP_CONFIG.gamification.dailyTasks.map((task) => {
                  const status = evaluateDailyTaskProgress(task, questState);
                  const unitLabel =
                    task.metric === 'walks'
                      ? 'walks'
                      : task.metric === 'steps'
                        ? 'steps'
                        : 'containers';

                  return (
                    <div
                      key={task.id}
                      className={`rounded-2xl border p-4 ${
                        status.isClaimed
                          ? 'border-emerald-200 bg-emerald-50/35'
                          : status.isComplete
                            ? 'border-emerald-300 bg-white shadow-2xs'
                            : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 font-mono font-bold tabular-nums text-amber-700">
                              <Coins className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />+
                              {task.rewardCoins} Eco Coins
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {Math.min(status.currentValue, task.target).toLocaleString()} /{' '}
                              {task.target.toLocaleString()} {unitLabel}
                            </span>
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-slate-900">{task.title}</h3>
                          <p className="mt-0.5 text-xs text-slate-600">{task.description}</p>
                        </div>

                        <div className="shrink-0">
                          {status.isClaimed ? (
                            <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-100 px-3 text-xs font-bold text-emerald-800">
                              <CheckCircle2 className="h-4 w-4" />
                              <span>Claimed</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={!status.isComplete}
                              onClick={() => handleClaimTask(task)}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                            >
                              {status.isComplete
                                ? `Claim +${task.rewardCoins} Coins`
                                : `${(task.target - status.currentValue).toLocaleString()} to go`}
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full transition-all duration-200 ${
                            status.isComplete ? 'bg-emerald-500' : 'bg-amber-500'
                          }`}
                          style={{ width: `${status.progressPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: HPB & NTUC VOUCHER REDEMPTION (ECO COINS ONLY) + MY REDEEMED VOUCHERS */}
          {activeTab === 'vouchers' && (
            <div className="space-y-5">
              {/* My Redeemed Vouchers (Shown first when user has active vouchers) */}
              {questState.redeemedVouchers.length > 0 && (
                <div>
                  <div className="flex items-center gap-2">
                    <Ticket className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <h3 className="font-display text-sm font-bold text-slate-900">
                      My Redeemed Vouchers ({questState.redeemedVouchers.length})
                    </h3>
                  </div>

                  <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    {questState.redeemedVouchers.map((voucher) => (
                      <div
                        key={voucher.id}
                        className="flex items-center gap-3.5 rounded-2xl border border-emerald-200 bg-emerald-50/45 p-3.5"
                      >
                        <div className="shrink-0 rounded-xl bg-white p-2 shadow-xs">
                          <QRCodeSVG
                            value={`${voucher.partner}:${voucher.voucherCode}:SGD${voucher.valueSgd}`}
                            size={64}
                            level="M"
                            bgColor="#ffffff"
                            fgColor="#0f172a"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-semibold text-emerald-800">
                            {voucher.partner} · S${voucher.valueSgd.toFixed(2)}
                          </p>
                          <p className="truncate text-xs font-bold text-slate-900">
                            {voucher.title}
                          </p>
                          <p className="mt-1 font-mono text-xs font-semibold tabular-nums text-slate-800">
                            {voucher.voucherCode}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Redeemed with {voucher.paidWith}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Redeem Catalog */}
              <div className="space-y-3">
                <p className="text-xs text-slate-600">
                  Redeem your <strong>Eco Coins</strong> for Health Promotion Board (Healthy 365) or
                  NTUC FairPrice e-vouchers. Spending Eco Coins never reduces your unlocked Rank
                  Tier!
                </p>

                {APP_CONFIG.gamification.voucherCatalog.map((offer) => {
                  const canAfford = questState.ecoCoins >= offer.costCoins;

                  return (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="font-semibold text-emerald-700">{offer.partner}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              Value S${offer.valueSgd.toFixed(2)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>Valid {offer.validDays} days</span>
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-slate-900">{offer.title}</h3>
                          <p className="mt-0.5 text-xs text-slate-600">{offer.subtitle}</p>
                        </div>

                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => handleRedeem(offer)}
                          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 font-mono text-xs font-bold tabular-nums text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 whitespace-nowrap"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          <span>{offer.costCoins} Eco Coins</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-5 py-3 text-xs text-slate-500 sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <Gift className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            <span>Higher Donation Tiers unlock bigger Coin Boosters, Birthday Rewards &amp; F&amp;B perks.</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-1.5 font-semibold text-white hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
