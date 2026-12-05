/**
 * @fileoverview Root Application Shell for ReturnRight SG.
 *
 * Coordinates global state and navigation across all five integrated Singapore BCRS capabilities:
 * 1. **Find Machine (`BcrsLocatorView`)**: Pokémon Go–style 3D Walk-to-Recycle locator and Google
 *    Map with live remaining bottle/can capacity estimates, walking directions, healthy step
 *    quests, standardized **Eco Coins**, **Donation Tiers** (6 Recycler Rank Titles with Coin
 *    Booster, Birthday Reward, and F&B Discounts), **Daily Tasks**, and HPB / NTUC FairPrice
 *    vouchers.
 * 2. **Receipt Claim (`ReceiptScannerView`)**: Instant Gemini Vision paper-receipt OCR and
 *    automated claim settlement without human review or 30-day email delays.
 * 3. **Virtual Deposit Wallet (`TouristWalletView`)**: Singapore Dollar (SGD) deposit wallet with
 *    scannable kopitiam SGQR code, stall payment simulation, and chronological ledger.
 * 4. **Singapore Local Rankings (`LeaderboardView`)**: Island-wide and regional Singapore
 *    leaderboard powered by live Cloud Firestore profiles & rankings.
 * 5. **Profile & Avatar Studio (`ProfileView`)**: Google Account login to save progress in the
 *    cloud, customizable Singapore mascot avatar & display name, and Senior/Child Easy-Read Mode.
 *
 * Use Cases:
 * - Mounted by `/src/main.tsx` inside `<ErrorBoundary>` as the single-page application root.
 */

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AppHeader } from './components/AppHeader.tsx';
import { BcrsLocatorView } from './components/BcrsLocatorView.tsx';
import { LeaderboardView } from './components/LeaderboardView.tsx';
import { MobileBottomNav } from './components/MobileBottomNav.tsx';
import { ProfileView } from './components/ProfileView.tsx';
import { ReceiptScannerView } from './components/ReceiptScannerView.tsx';
import { TouristWalletView } from './components/TouristWalletView.tsx';
import { useAuthAndProfile } from './hooks/useAuthAndProfile.ts';
import { useQuestStore } from './hooks/useQuestStore.ts';
import { useWalletStore } from './hooks/useWalletStore.ts';
import { fetchBcrsMachines, submitMachineDeposit } from './services/bcrsApiClient.ts';
import type {
  ActiveWalkQuest,
  AppTab,
  BcrsFeedResponse,
  BcrsMachineWithDistance,
  DailyTaskDefinition,
  ReceiptClaimResult,
  RewardVoucherOffer,
} from './types/bcrs.ts';
import { formatSgd } from './utils/currencyFormatter.ts';
import { resolveRecyclerRank } from './utils/gamificationEngine.ts';
import { logFunctionCall } from './utils/logger.ts';

/**
 * Root React component for ReturnRight SG.
 *
 * @returns Full responsive application shell with warm header, active workspace view, toast, and mobile nav.
 */
export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('locator');
  const [feed, setFeed] = useState<BcrsFeedResponse | null>(null);
  const [loadingFeed, setLoadingFeed] = useState<boolean>(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const walletStore = useWalletStore();
  const questStore = useQuestStore();

  /**
   * Displays a concise non-blocking confirmation toast at the bottom-right / above mobile tabs.
   *
   * @param message - Plain-English confirmation text.
   */
  const showToast = useCallback((message: string) => {
    logFunctionCall('App.showToast', { message });
    setToastMessage(message);
  }, []);

  const authProfile = useAuthAndProfile({
    wallet: walletStore.wallet,
    questState: questStore.questState,
    onHydrateWallet: walletStore.hydrateFromCloud,
    onHydrateQuest: questStore.hydrateFromCloud,
    onToast: showToast,
  });

  useEffect(() => {
    if (!toastMessage) return;
    const id = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(id);
  }, [toastMessage]);

  /**
   * Loads Singapore BCRS machine telemetry from the server-side proxy.
   *
   * @param forceRefresh - When true, forces upstream re-fetch bypassing short server cache.
   */
  const loadFeed = useCallback(async (forceRefresh = false) => {
    logFunctionCall('App.loadFeed', { forceRefresh });
    setLoadingFeed(true);
    setFeedError(null);
    try {
      const data = await fetchBcrsMachines(forceRefresh);
      setFeed(data);
    } catch (error) {
      setFeedError(
        error instanceof Error ? error.message : 'Unable to load Singapore BCRS machine data.',
      );
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    void loadFeed(false);
  }, [loadFeed]);

  /**
   * Handles a direct bottle/can return at a BCRS machine, updating backend machine capacity,
   * crediting the user's virtual wallet, and awarding boosted Eco Coins toward Donation Tiers.
   *
   * @param machine - Target BCRS machine.
   * @param plasticCount - Number of plastic bottles inserted.
   * @param metalCount - Number of metal cans inserted.
   */
  const handleDirectDeposit = useCallback(
    async (machine: BcrsMachineWithDistance, plasticCount: number, metalCount: number) => {
      logFunctionCall('App.handleDirectDeposit', {
        machineId: machine.id,
        plasticCount,
        metalCount,
      });

      const updatedMachine = await submitMachineDeposit(machine.id, plasticCount, metalCount);
      setFeed((prev) => {
        if (!prev) return prev;
        const machines = prev.machines.map((m) =>
          m.id === updatedMachine.id ? updatedMachine : m,
        );
        return {
          ...prev,
          machines,
          totalOperational: machines.filter(
            (m) => m.status === 'operational' || m.status === 'filling_fast',
          ).length,
          totalEstimatedBottleSlots: machines.reduce(
            (sum, m) => sum + m.totalRemainingCapacity,
            0,
          ),
        };
      });

      const { creditedSgd, totalContainers } = walletStore.creditDirectDeposit(
        machine.name,
        plasticCount,
        metalCount,
      );
      const earnedCoins = questStore.awardContainerRecycleCoins(totalContainers);
      showToast(
        `Credited ${formatSgd(creditedSgd)} + ${earnedCoins} Eco Coins for ${totalContainers} containers.`,
      );
    },
    [walletStore, questStore, showToast],
  );

  /**
   * Awards Eco Coins and healthy steps when a Walk-to-Recycle quest reaches its BCRS station.
   *
   * @param quest - Completed walk quest payload.
   */
  const handleCompleteWalkQuest = useCallback(
    (quest: ActiveWalkQuest) => {
      logFunctionCall('App.handleCompleteWalkQuest', {
        machineId: quest.machineId,
        rewardCoins: quest.rewardCoins,
      });
      const prevRank = resolveRecyclerRank(questStore.questState.lifetimeEcoCoins).currentRank;
      const { coinsEarned, stepsEarned } = questStore.awardWalkQuestCompletion(quest);
      const nextRank = resolveRecyclerRank(
        questStore.questState.lifetimeEcoCoins + coinsEarned,
      ).currentRank;

      if (nextRank.id !== prevRank.id) {
        showToast(
          `Rank Up! You are now ${nextRank.name} (${nextRank.coinBoosterLabel}) · +${coinsEarned} Eco Coins!`,
        );
      } else {
        showToast(
          `Arrived at ${quest.machineName}! Earned +${coinsEarned} Eco Coins (${stepsEarned.toLocaleString()} steps).`,
        );
      }
    },
    [questStore, showToast],
  );

  /**
   * Claims a completed Daily Task reward in Eco Coins.
   *
   * @param task - Daily task definition.
   * @returns Outcome object with earned Eco Coins.
   */
  const handleClaimDailyTask = useCallback(
    (task: DailyTaskDefinition) => {
      logFunctionCall('App.handleClaimDailyTask', { taskId: task.id });
      const result = questStore.claimDailyTask(task);
      if (result.ok) {
        showToast(`Daily Task complete! +${result.coinsEarned} Eco Coins added.`);
      }
      return result;
    },
    [questStore, showToast],
  );

  /**
   * Redeems a Health Promotion Board (HPB) or NTUC FairPrice voucher using Eco Coins and persists
   * the newly issued voucher into the user's cloud subcollection when signed in.
   *
   * @param offer - Voucher offer definition.
   * @returns Redemption outcome with issued e-voucher.
   */
  const handleRedeemVoucher = useCallback(
    (offer: RewardVoucherOffer) => {
      logFunctionCall('App.handleRedeemVoucher', { offerId: offer.id });
      const result = questStore.redeemVoucherOffer(offer);
      if (result.ok && result.voucher) {
        void authProfile.syncVoucherToCloud(result.voucher);
        showToast(`Redeemed ${offer.title} (${result.voucher.voucherCode}).`);
      }
      return result;
    },
    [questStore, authProfile, showToast],
  );

  /**
   * Simulates a community bulk container drop (e.g., +50 cans) for live hackathon rank-tier demos.
   *
   * @param containerCount - Number of cans/bottles donated.
   */
  const handleDemoCommunityDrop = useCallback(
    (containerCount: number) => {
      logFunctionCall('App.handleDemoCommunityDrop', { containerCount });
      const half = Math.floor(containerCount / 2);
      walletStore.creditDirectDeposit('Community Bulk Recycling Drop', half, containerCount - half);
      questStore.awardContainerRecycleCoins(containerCount);
    },
    [walletStore, questStore],
  );

  /**
   * Processes a verified Gemini AI receipt claim into the virtual wallet and awards Eco Coins.
   *
   * @param claim - Structured claim response from `/api/receipts/process`.
   * @returns Settlement outcome object.
   */
  const handleReceiptClaimVerified = useCallback(
    (claim: ReceiptClaimResult) => {
      logFunctionCall('App.handleReceiptClaimVerified', {
        receiptId: claim.receiptId,
        autoApproved: claim.autoApproved,
      });
      const result = walletStore.creditAiReceiptClaim(claim);
      if (result.ok) {
        const coins = questStore.awardContainerRecycleCoins(claim.verifiedContainerCount);
        showToast(
          `Receipt ${claim.receiptId} settled: +${formatSgd(result.creditedSgd)} & +${coins} Eco Coins.`,
        );
      }
      return result;
    },
    [walletStore, questStore, showToast],
  );

  return (
    <div className="min-h-screen bg-[#f6fbf8] text-slate-900">
      <AppHeader
        activeTab={activeTab}
        walletBalanceSgd={walletStore.wallet.balanceSgd}
        user={authProfile.user}
        profile={authProfile.profile}
        signingIn={authProfile.signingIn}
        onSelectTab={setActiveTab}
        onSignInWithGoogle={authProfile.signInWithGoogle}
        onToggleEasyReadMode={authProfile.toggleEasyReadMode}
      />

      <main className="mx-auto w-full max-w-7xl px-3 pb-24 pt-4 sm:px-6 sm:pt-5 lg:px-8 lg:pb-12">
        {activeTab === 'locator' && (
          <BcrsLocatorView
            feed={feed}
            loadingFeed={loadingFeed}
            feedError={feedError}
            questState={questStore.questState}
            profile={authProfile.profile}
            isSignedIn={Boolean(authProfile.user)}
            totalContainersRecycled={walletStore.wallet.totalContainersRecycled}
            onRefreshFeed={() => loadFeed(true)}
            onDirectDeposit={handleDirectDeposit}
            onCompleteWalkQuest={handleCompleteWalkQuest}
            onClaimDailyTask={handleClaimDailyTask}
            onRedeemVoucher={handleRedeemVoucher}
            onDemoCommunityDrop={handleDemoCommunityDrop}
            onSignInWithGoogle={authProfile.signInWithGoogle}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
          />
        )}

        {activeTab === 'scanner' && (
          <ReceiptScannerView
            onClaimVerified={handleReceiptClaimVerified}
            onOpenWallet={() => setActiveTab('wallet')}
          />
        )}

        {activeTab === 'wallet' && (
          <TouristWalletView
            wallet={walletStore.wallet}
            onPayStall={walletStore.payKopitiamStall}
            onResetDemoWallet={() => {
              walletStore.resetDemoWallet();
              questStore.resetDemoQuests();
              showToast('Demo wallet, walk quests, and vouchers reset.');
            }}
            onNavigateToScanner={() => setActiveTab('scanner')}
          />
        )}

        {activeTab === 'leaderboard' && (
          <LeaderboardView
            user={authProfile.user}
            authReady={authProfile.authReady}
            profile={authProfile.profile}
            wallet={walletStore.wallet}
            questState={questStore.questState}
            onSignInWithGoogle={authProfile.signInWithGoogle}
            onOpenProfile={() => setActiveTab('profile')}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            user={authProfile.user}
            authReady={authProfile.authReady}
            signingIn={authProfile.signingIn}
            syncStatus={authProfile.syncStatus}
            lastSyncedAt={authProfile.lastSyncedAt}
            profile={authProfile.profile}
            wallet={walletStore.wallet}
            questState={questStore.questState}
            onSignInWithGoogle={authProfile.signInWithGoogle}
            onSignOut={authProfile.signOutAccount}
            onSaveProfile={authProfile.updateProfile}
            onToggleEasyReadMode={authProfile.toggleEasyReadMode}
            onOpenLeaderboard={() => setActiveTab('leaderboard')}
          />
        )}
      </main>

      {/* Non-blocking Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-x-3 bottom-20 z-50 mx-auto flex max-w-sm items-center gap-2.5 rounded-2xl border-2 border-emerald-300 bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-lg sm:inset-x-auto sm:right-4 lg:bottom-6"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <MobileBottomNav
        activeTab={activeTab}
        walletBalanceSgd={walletStore.wallet.balanceSgd}
        onSelectTab={setActiveTab}
      />
    </div>
  );
}
