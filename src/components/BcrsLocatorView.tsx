/**
 * @fileoverview Singapore BCRS Pokémon Go–Style Walk-to-Recycle Locator & Capacity Explorer View.
 *
 * Combines practical BCRS machine wayfinding with healthy-lifestyle gamification:
 * 1. **Explorer HUD (`WalkQuestHud`)**: Tracks Recycler Rank Title, active Coin Booster, unified
 *    Eco Coins, Steps Walked, active walk mission progress, Daily Tasks, Donation Tiers, and
 *    HPB/NTUC Vouchers.
 * 2. **Origin & Filter Controls**: Live browser GPS (`navigator.geolocation`) or Singapore MRT
 *    neighbourhood anchors (`Orchard`, `Chinatown`, `Bugis`, `Tampines`, `Jurong East`) plus
 *    availability/capacity filters.
 * 3. **Interactive Pokémon Go–Style Map (`BcrsMapCanvas`)**: Live Explorer Avatar with radar ring
 *    that walks progressively toward the selected BCRS station along Google Maps walking routes.
 * 4. **Nearest Directory & Capacity Inspector (`MachineCapacityPanel`)**: Remaining PET bottle and
 *    metal can slots, boosted walk reward Eco Coins per station, and physical RVM pairing.
 *
 * Use Cases:
 * - Turning everyday Singapore bottle returns into an active walking game rewarded with Eco Coins,
 *   rank tier perks, and HPB / NTUC FairPrice vouchers.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Cloud,
  LocateFixed,
  RefreshCw,
  Search,
  Trophy,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import { useGpsWalkTracker } from '../hooks/useGpsWalkTracker.ts';
import type {
  ActiveWalkQuest,
  BcrsFeedResponse,
  BcrsMachineWithDistance,
  DailyTaskDefinition,
  LatLng,
  MachineFilterMode,
  QuestState,
  RedeemedVoucher,
  RewardVoucherOffer,
  UserProfile,
  WalkingRouteInfo,
} from '../types/bcrs.ts';
import {
  calculateHaversineMeters,
  formatDistanceLabel,
  getCombinedCapacitySummary,
  sortMachinesByDistance,
} from '../utils/capacityCalculator.ts';
import {
  calculateWalkQuestReward,
  createWalkQuestForMachine,
  resolveRecyclerRank,
} from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { BcrsMapCanvas } from './BcrsMapCanvas.tsx';
import { BcrsThirdPersonWorld } from './BcrsThirdPersonWorld.tsx';
import { MachineCapacityPanel } from './MachineCapacityPanel.tsx';
import { RewardsVoucherModal, type RewardsModalTab } from './RewardsVoucherModal.tsx';
import { WalkQuestHud } from './WalkQuestHud.tsx';

interface BcrsLocatorViewProps {
  feed: BcrsFeedResponse | null;
  loadingFeed: boolean;
  feedError: string | null;
  questState: QuestState;
  profile: UserProfile;
  isSignedIn: boolean;
  totalContainersRecycled: number;
  onRefreshFeed: () => Promise<void>;
  onDirectDeposit: (
    machine: BcrsMachineWithDistance,
    plasticCount: number,
    metalCount: number,
  ) => Promise<void>;
  onCompleteWalkQuest: (quest: ActiveWalkQuest) => void;
  onClaimDailyTask: (
    task: DailyTaskDefinition,
  ) => { ok: boolean; error?: string; coinsEarned: number };
  onRedeemVoucher: (
    offer: RewardVoucherOffer,
  ) => { ok: boolean; error?: string; voucher?: RedeemedVoucher };
  onDemoCommunityDrop: (containerCount: number) => void;
  onSignInWithGoogle: () => Promise<void>;
  onOpenLeaderboard: () => void;
}

/**
 * Renders the complete Pokémon Go–style Singapore BCRS Walk-to-Recycle Locator workspace.
 *
 * @param props - Live BCRS telemetry, wallet/quest/profile state, and interactive handlers.
 * @returns Responsive civic-utility locator and gamified walking experience.
 */
export function BcrsLocatorView({
  feed,
  loadingFeed,
  feedError,
  questState,
  profile,
  isSignedIn,
  totalContainersRecycled,
  onRefreshFeed,
  onDirectDeposit,
  onCompleteWalkQuest,
  onClaimDailyTask,
  onRedeemVoucher,
  onDemoCommunityDrop,
  onSignInWithGoogle,
  onOpenLeaderboard,
}: BcrsLocatorViewProps) {
  const { t } = useLanguage();
  const defaultPreset = APP_CONFIG.singaporePresets[0];
  const [userOrigin, setUserOrigin] = useState<LatLng>({
    lat: defaultPreset.lat,
    lng: defaultPreset.lng,
  });
  const [originLabel, setOriginLabel] = useState<string>(defaultPreset.label);
  const [hasLockedGpsOrigin, setHasLockedGpsOrigin] = useState(false);

  const handleSingaporeGpsFix = useCallback(
    (pos: LatLng) => {
      if (!hasLockedGpsOrigin) {
        setHasLockedGpsOrigin(true);
        setUserOrigin(pos);
        setOriginLabel('Live GPS');
      }
    },
    [hasLockedGpsOrigin],
  );

  const gpsTracker = useGpsWalkTracker(handleSingaporeGpsFix);

  const [filterMode, setFilterMode] = useState<MachineFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleMachineLimit, setVisibleMachineLimit] = useState<number>(
    APP_CONFIG.bcrs.nearbyMachinesPageSize,
  );
  const [selectedMachineId, setSelectedMachineId] = useState<string | null>(null);
  const [routeTargetId, setRouteTargetId] = useState<string | null>(null);
  const [activeRoute, setActiveRoute] = useState<WalkingRouteInfo | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);

  // Pokémon Go–style 3D Third-Person Walk View (default) vs 2D Google Map toggle
  const [mapViewMode, setMapViewMode] = useState<'3d' | '2d'>('3d');
  const [activeQuest, setActiveQuest] = useState<ActiveWalkQuest | null>(null);
  const [rewardsModalOpen, setRewardsModalOpen] = useState(false);
  const [rewardsModalTab, setRewardsModalTab] = useState<RewardsModalTab>('tiers');

  const sortedMachines = useMemo(() => {
    if (!feed?.machines) return [];
    return sortMachinesByDistance(feed.machines, userOrigin);
  }, [feed?.machines, userOrigin]);

  const filteredMachines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sortedMachines.filter((m) => {
      if (filterMode === 'high_capacity') {
        if (
          m.status === 'maintenance' ||
          m.estimatedBottlesRemaining < APP_CONFIG.bcrs.highCapacityBottleThreshold
        ) {
          return false;
        }
      } else if (filterMode === 'operational') {
        if (m.status !== 'operational' && m.status !== 'filling_fast') {
          return false;
        }
      }

      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.address.toLowerCase().includes(q) ||
        m.postalCode.includes(q) ||
        m.region.toLowerCase().includes(q) ||
        m.machineCode.toLowerCase().includes(q)
      );
    });
  }, [sortedMachines, filterMode, searchQuery]);

  // Reset visible nearby list back to the top 5 whenever origin, filter, or search changes
  useEffect(() => {
    setVisibleMachineLimit(APP_CONFIG.bcrs.nearbyMachinesPageSize);
  }, [filterMode, searchQuery, originLabel]);

  const visibleMachines = useMemo(
    () => filteredMachines.slice(0, visibleMachineLimit),
    [filteredMachines, visibleMachineLimit],
  );
  const remainingHiddenMachines = Math.max(0, filteredMachines.length - visibleMachines.length);

  const selectedMachine = useMemo(() => {
    if (selectedMachineId) {
      const match = filteredMachines.find((m) => m.id === selectedMachineId);
      if (match) return match;
    }
    return filteredMachines[0] ?? sortedMachines[0] ?? null;
  }, [filteredMachines, sortedMachines, selectedMachineId]);

  const routeTargetMachine = useMemo(() => {
    if (!routeTargetId) return null;
    return sortedMachines.find((m) => m.id === routeTargetId) ?? null;
  }, [sortedMachines, routeTargetId]);

  // Active Coin Booster multiplier derived from the user's current Recycler Rank Tier
  const activeCoinBooster = useMemo(
    () => resolveRecyclerRank(questState.lifetimeEcoCoins).currentRank.coinBoosterMultiplier,
    [questState.lifetimeEcoCoins],
  );

  // Explorer Avatar position is strictly live GPS when available (otherwise the viewing anchor)
  const explorerPosition = useMemo<LatLng>(() => {
    return gpsTracker.livePosition ?? userOrigin;
  }, [gpsTracker.livePosition, userOrigin]);

  // Live real-world GPS distance from user to active Walk Quest BCRS station
  const gpsDistanceToTargetMeters = useMemo<number | null>(() => {
    if (!activeQuest || !gpsTracker.livePosition) return null;
    return calculateHaversineMeters(gpsTracker.livePosition, activeQuest.targetLocation);
  }, [activeQuest, gpsTracker.livePosition]);

  // Update active Walk Quest progress strictly from real live GPS coordinates
  useEffect(() => {
    if (!activeQuest || gpsDistanceToTargetMeters === null) return;
    const arrivalRadius = APP_CONFIG.bcrs.physicalScanRadiusMeters;
    const nextPct =
      gpsDistanceToTargetMeters <= arrivalRadius
        ? 100
        : Math.max(
            0,
            Math.min(
              99,
              Math.round(
                ((activeQuest.totalDistanceMeters - gpsDistanceToTargetMeters) /
                  Math.max(1, activeQuest.totalDistanceMeters - arrivalRadius)) *
                  100,
              ),
            ),
          );

    if (nextPct !== activeQuest.progressPct) {
      setActiveQuest((prev) => (prev ? { ...prev, progressPct: nextPct } : null));
    }
  }, [activeQuest, gpsDistanceToTargetMeters]);

  /**
   * Starts continuous high-accuracy browser GPS tracking and centers the view on the user's live
   * Singapore GPS location.
   */
  const handleUseMyLocation = () => {
    logFunctionCall('BcrsLocatorView.handleUseMyLocation', {});
    setHasLockedGpsOrigin(false);
    if (gpsTracker.livePosition) {
      setUserOrigin(gpsTracker.livePosition);
      setOriginLabel('Live GPS');
      setHasLockedGpsOrigin(true);
    }
    gpsTracker.startGpsTracking();
  };

  /**
   * Selects a BCRS machine from either the interactive map or nearest list.
   *
   * @param machineId - Target machine ID.
   */
  const handleSelectMachine = (machineId: string) => {
    logFunctionCall('BcrsLocatorView.handleSelectMachine', { machineId });
    setSelectedMachineId(machineId);
    if (routeTargetId && routeTargetId !== machineId && !activeQuest) {
      setRouteTargetId(null);
      setActiveRoute(null);
    }
  };

  /**
   * Launches a GPS-only Walk-to-Recycle quest to the selected BCRS machine and activates continuous
   * live GPS tracking so progress advances strictly as the user physically walks.
   *
   * @param machine - Target BCRS machine to walk to.
   */
  const handleStartWalkQuest = (machine: BcrsMachineWithDistance) => {
    logFunctionCall('BcrsLocatorView.handleStartWalkQuest', {
      machineId: machine.id,
      distanceMeters: machine.distanceMeters,
      coinBoosterMultiplier: activeCoinBooster,
    });
    const startOrigin = gpsTracker.livePosition ?? userOrigin;
    const quest = createWalkQuestForMachine(startOrigin, machine, activeCoinBooster);
    setSelectedMachineId(machine.id);
    setRouteTargetId(machine.id);
    setActiveQuest(quest);
    gpsTracker.startGpsTracking();
  };

  /**
   * Completes the active Walk-to-Recycle quest, moves the user's origin to the BCRS station,
   * and awards healthy-lifestyle Eco Coins + Steps.
   */
  const handleFinishWalkQuest = () => {
    if (!activeQuest) return;
    logFunctionCall('BcrsLocatorView.handleFinishWalkQuest', {
      machineId: activeQuest.machineId,
      rewardCoins: activeQuest.rewardCoins,
    });
    onCompleteWalkQuest(activeQuest);
    setUserOrigin(activeQuest.targetLocation);
    setOriginLabel(activeQuest.machineName);
    setActiveQuest(null);
    setRouteTargetId(null);
    setActiveRoute(null);
  };

  /**
   * Triggers walking directions computation to the specified BCRS machine.
   *
   * @param machine - Target machine for walking navigation.
   */
  const handleRequestDirections = (machine: BcrsMachineWithDistance) => {
    logFunctionCall('BcrsLocatorView.handleRequestDirections', { machineId: machine.id });
    setSelectedMachineId(machine.id);
    setRouteTargetId(machine.id);
    setMapViewMode('2d');
  };

  return (
    <div className="space-y-5">
      {/* Compact Cloud-Save Bar */}
      {!isSignedIn && (
        <div className="flex flex-col gap-3 rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50 px-4 py-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Cloud className="h-4 w-4" aria-hidden="true" />
            </span>
            <p className="text-sm font-bold text-slate-900">{t.locator.saveProgressBanner}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={() => void onSignInWithGoogle()}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700 whitespace-nowrap"
            >
              <span>{t.nav.googleSignIn}</span>
            </button>
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3.5 py-2 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-50 whitespace-nowrap"
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.nav.sgRankings}</span>
            </button>
          </div>
        </div>
      )}

      {/* Explorer Rank, GPS Walk Quest & Vouchers HUD */}
      <WalkQuestHud
        questState={questState}
        activeQuest={activeQuest}
        gpsStatus={gpsTracker.gpsStatus}
        gpsAccuracyMeters={gpsTracker.accuracyMeters}
        gpsDistanceToTargetMeters={gpsDistanceToTargetMeters}
        onEnableGpsTracking={handleUseMyLocation}
        onCompleteWalkQuest={handleFinishWalkQuest}
        onCancelWalkQuest={() => {
          logFunctionCall('BcrsLocatorView.cancelWalkQuest', {});
          setActiveQuest(null);
          setRouteTargetId(null);
          setActiveRoute(null);
        }}
        onOpenRewardsModal={(tab = 'tiers') => {
          setRewardsModalTab(tab);
          setRewardsModalOpen(true);
        }}
      />

      {/* Main Responsive 2-Column Split: Unified Map Card (Header + 3D/2D Map) + Nearest Directory */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column (7 cols): Unified Singapore BCRS Map Card + Selected Machine Capacity */}
        <div className="space-y-4 lg:col-span-7">
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            {/* Merged Map Header Toolbar (Unified directly inside the Map Card) */}
            <div className="border-b border-slate-100 px-3.5 py-3 sm:px-4">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <h1 className="font-display text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                    {t.locator.mapTitle}
                  </h1>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {feed ? (
                      <>
                        <span>
                          {feed.totalOperational} {t.locator.machinesOpen}
                        </span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className="font-mono tabular-nums">
                          ~{feed.totalEstimatedBottleSlots.toLocaleString()} {t.locator.slotsLeft}
                        </span>
                      </>
                    ) : (
                      <span>{t.locator.loadingMachines}</span>
                    )}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={gpsTracker.gpsStatus === 'requesting'}
                    className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors disabled:opacity-60 whitespace-nowrap ${
                      gpsTracker.gpsStatus === 'watching'
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-slate-900 text-white hover:bg-slate-800'
                    }`}
                  >
                    <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {gpsTracker.gpsStatus === 'requesting'
                        ? t.locator.connecting
                        : gpsTracker.gpsStatus === 'watching'
                          ? gpsTracker.accuracyMeters
                            ? `${t.locator.gpsActive} ±${gpsTracker.accuracyMeters}m`
                            : t.locator.gpsActive
                          : t.locator.useMyGps}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      logFunctionCall('BcrsLocatorView.onRefreshFeed', {});
                      void onRefreshFeed();
                    }}
                    disabled={loadingFeed}
                    aria-label={t.locator.refresh}
                    title={t.locator.refresh}
                    className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap sm:px-3"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 shrink-0 ${loadingFeed ? 'animate-spin' : ''}`}
                    />
                    <span className="hidden sm:inline">{t.locator.refresh}</span>
                  </button>
                </div>
              </div>

              {gpsTracker.gpsError && (
                <p className="mt-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {gpsTracker.gpsError}
                </p>
              )}
              {feedError && (
                <p className="mt-2.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
                  {feedError}
                </p>
              )}
            </div>

            {/* Embedded Flush 3D Third-Person Walk World or 2D Google Map */}
            {mapViewMode === '3d' ? (
              <BcrsThirdPersonWorld
                machines={filteredMachines}
                userOrigin={userOrigin}
                originLabel={originLabel}
                selectedMachine={selectedMachine}
                activeQuest={activeQuest}
                questState={questState}
                profile={profile}
                gpsStatus={gpsTracker.gpsStatus}
                liveGpsPosition={gpsTracker.livePosition}
                gpsAccuracyMeters={gpsTracker.accuracyMeters}
                gpsDistanceToTargetMeters={gpsDistanceToTargetMeters}
                gpsWalkedSteps={gpsTracker.walkedStepsSession}
                onSelectMachine={handleSelectMachine}
                onStartWalkQuest={handleStartWalkQuest}
                onEnableGpsTracking={handleUseMyLocation}
                onCompleteWalkQuest={handleFinishWalkQuest}
                onOpenRewardsModal={() => {
                  setRewardsModalTab('tiers');
                  setRewardsModalOpen(true);
                }}
                onSwitchTo2DMap={() => {
                  logFunctionCall('BcrsLocatorView.setMapViewMode', { mapViewMode: '2d' });
                  setMapViewMode('2d');
                }}
              />
            ) : (
              <BcrsMapCanvas
                machines={filteredMachines}
                userOrigin={userOrigin}
                explorerPosition={explorerPosition}
                userOriginLabel={originLabel}
                selectedMachine={selectedMachine}
                routeTargetMachine={routeTargetMachine}
                activeQuestMachineId={activeQuest?.machineId ?? null}
                activeQuestProgressPct={activeQuest?.progressPct ?? 0}
                coinBoosterMultiplier={activeCoinBooster}
                onSelectMachine={handleSelectMachine}
                onRequestDirections={handleRequestDirections}
                onClearDirections={() => {
                  setRouteTargetId(null);
                  setActiveRoute(null);
                }}
                onRouteComputed={setActiveRoute}
                onRouteError={setRouteError}
                onRouteLoadingChange={setRouteLoading}
                onSwitchTo3DWalk={() => {
                  logFunctionCall('BcrsLocatorView.setMapViewMode', { mapViewMode: '3d' });
                  setMapViewMode('3d');
                }}
              />
            )}
          </section>

          {selectedMachine && (
            <MachineCapacityPanel
              machine={selectedMachine}
              userOrigin={userOrigin}
              activeRoute={activeRoute}
              routeLoading={routeLoading}
              routeError={routeError}
              isQuestActive={activeQuest?.machineId === selectedMachine.id}
              coinBoosterMultiplier={activeCoinBooster}
              isPhysicallyAtMachine={
                selectedMachine.distanceMeters <= APP_CONFIG.bcrs.physicalScanRadiusMeters ||
                (activeQuest?.machineId === selectedMachine.id && activeQuest.progressPct >= 100)
              }
              onStartWalkQuest={handleStartWalkQuest}
              onRequestDirections={handleRequestDirections}
              onClearDirections={() => {
                setRouteTargetId(null);
                setActiveRoute(null);
              }}
              onDirectDeposit={onDirectDeposit}
            />
          )}
        </div>

        {/* Right Column (5 cols): Search, Filter Tabs & Nearest-First BCRS Machine List */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                {t.locator.nearbyTitle}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {t.locator.nearestTo} {originLabel}
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-semibold tabular-nums text-slate-600">
              {visibleMachines.length} {t.locator.ofLabel} {filteredMachines.length}
            </span>
          </div>

          {/* Search input */}
          <div className="relative mt-3">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.locator.searchPlaceholder}
              aria-label={t.locator.searchPlaceholder}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Segmented Functional Filter Control */}
          <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1">
            {(
              [
                { id: 'all', shortLabel: t.locator.allBcrsShort, fullLabel: t.locator.allBcrsFull },
                {
                  id: 'high_capacity',
                  shortLabel: t.locator.fiftyPlusShort,
                  fullLabel: t.locator.fiftyPlusFull,
                },
                {
                  id: 'operational',
                  shortLabel: t.locator.available,
                  fullLabel: t.locator.available,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  logFunctionCall('BcrsLocatorView.setFilterMode', { filterMode: tab.id });
                  setFilterMode(tab.id);
                }}
                className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filterMode === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span className="sm:hidden">{tab.shortLabel}</span>
                <span className="hidden sm:inline">{tab.fullLabel}</span>
              </button>
            ))}
          </div>

          {/* Scrollable Nearest-First Station List */}
          <div className="mt-4 max-h-[580px] divide-y divide-slate-100 overflow-y-auto pr-1">
            {loadingFeed && filteredMachines.length === 0 ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-20 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : filteredMachines.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-medium text-slate-800">{t.locator.noMatches}</p>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode('all');
                    setSearchQuery('');
                  }}
                  className="mt-3 min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  {t.locator.resetFilters}
                </button>
              </div>
            ) : (
              visibleMachines.map((machine, idx) => {
                const isSelected = selectedMachine?.id === machine.id;
                const walkInfo = calculateWalkQuestReward(
                  machine.distanceMeters,
                  activeCoinBooster,
                );
                const capSummary = getCombinedCapacitySummary(machine);
                const statusTone =
                  machine.status === 'operational'
                    ? 'text-emerald-700'
                    : machine.status === 'filling_fast'
                      ? 'text-amber-700'
                      : machine.status === 'full'
                        ? 'text-red-700'
                        : 'text-slate-500';

                return (
                  <button
                    key={machine.id}
                    type="button"
                    onClick={() => handleSelectMachine(machine.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3.5 text-left transition-colors ${
                      isSelected ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                        {idx === 0 && (
                          <>
                            <span className="font-semibold text-emerald-700">
                              {t.locator.nearestTag}
                            </span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span className={`font-semibold ${statusTone}`}>
                          {t.machine.status[machine.status]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {formatDistanceLabel(machine.distanceMeters)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold tabular-nums text-emerald-700">
                          +{walkInfo.rewardCoins} {t.locator.coinsWalk}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                        {machine.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {machine.address} ({machine.postalCode})
                      </p>
                      <div className="mt-1.5 flex items-center gap-2 font-mono text-xs tabular-nums text-slate-700">
                        <span>
                          <strong className="text-slate-900">
                            {capSummary.remainingContainers.toLocaleString()}
                          </strong>{' '}
                          {t.locator.bottlesCansLeft}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className={`font-semibold ${statusTone}`}>
                          {machine.status === 'maintenance'
                            ? t.locator.offline
                            : `${capSummary.remainingPct}% ${t.locator.leftSuffix}`}
                        </span>
                      </div>
                    </div>
                    <ChevronRight
                      className={`h-4 w-4 shrink-0 ${
                        isSelected ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                  </button>
                );
              })
            )}
          </div>

          {/* Show More / Show Less Controls (Default 5 Nearby BCRS Machines) */}
          {filteredMachines.length > APP_CONFIG.bcrs.nearbyMachinesPageSize && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
              {remainingHiddenMachines > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextLimit = visibleMachineLimit + APP_CONFIG.bcrs.nearbyMachinesPageSize;
                    logFunctionCall('BcrsLocatorView.showMoreMachines', {
                      previousLimit: visibleMachineLimit,
                      nextLimit,
                      totalMatches: filteredMachines.length,
                    });
                    setVisibleMachineLimit(nextLimit);
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap"
                >
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {t.locator.showMore} (
                    {Math.min(APP_CONFIG.bcrs.nearbyMachinesPageSize, remainingHiddenMachines)}{' '}
                    {t.locator.ofLabel} {remainingHiddenMachines})
                  </span>
                </button>
              )}

              {visibleMachineLimit > APP_CONFIG.bcrs.nearbyMachinesPageSize && (
                <button
                  type="button"
                  onClick={() => {
                    logFunctionCall('BcrsLocatorView.showLessMachines', {
                      resetLimit: APP_CONFIG.bcrs.nearbyMachinesPageSize,
                    });
                    setVisibleMachineLimit(APP_CONFIG.bcrs.nearbyMachinesPageSize);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
                >
                  <ChevronUp className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {t.locator.showTop} {APP_CONFIG.bcrs.nearbyMachinesPageSize}
                  </span>
                </button>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Donation Tiers (Rank Titles & Perks), Daily Tasks & HPB/NTUC Vouchers */}
      <RewardsVoucherModal
        isOpen={rewardsModalOpen}
        initialTab={rewardsModalTab}
        questState={questState}
        totalContainersRecycled={totalContainersRecycled}
        onClose={() => setRewardsModalOpen(false)}
        onClaimDailyTask={onClaimDailyTask}
        onRedeemVoucher={onRedeemVoucher}
        onDemoCommunityDrop={onDemoCommunityDrop}
      />
    </div>
  );
}
