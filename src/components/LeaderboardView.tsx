/**
 * @fileoverview Singapore Local Rankings Leaderboard View.
 *
 * Displays island-wide and regional Singapore recycling rankings powered by live Cloud Firestore
 * entries (`/leaderboard/{uid}`) merged seamlessly with local Singapore neighbourhood benchmarks:
 *
 * 1. **Your Singapore Standing Banner**: Immediately highlights the user's custom Avatar, current
 *    rank number, and how many Eco Coins are needed to pass the next Singapore neighbour.
 * 2. **Celebratory Top-3 Podium**: Warm gold, silver, and bronze podium cards with oversized
 *    custom `EcoAvatar` illustrations that children and seniors can read at a glance.
 * 3. **Region & Category Filters**: Filter by `All Singapore`, `Central`, `East`, `West`, `North`,
 *    or `North-East`, and sort by `Eco Coins`, `Bottles & Cans`, or `Healthy Steps`.
 *
 * Use Cases:
 * - Rendered when the user taps the "Rankings" tab in the navigation bar.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Coins,
  Crown,
  Footprints,
  MapPin,
  Medal,
  Recycle,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import { fetchSingaporeLeaderboard } from '../services/cloudProgressService.ts';
import type {
  LeaderboardPlayer,
  MachineRegion,
  QuestState,
  UserProfile,
  WalletState,
} from '../types/bcrs.ts';
import { resolveRecyclerRank } from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { EcoAvatar } from './EcoAvatar.tsx';

type RegionFilter = 'All' | MachineRegion;
type LeaderboardMetric = 'coins' | 'containers' | 'steps';

interface LeaderboardViewProps {
  user: User | null;
  authReady: boolean;
  profile: UserProfile;
  wallet: WalletState;
  questState: QuestState;
  onSignInWithGoogle: () => Promise<void>;
  onOpenProfile: () => void;
}

/**
 * Renders the joyful, accessible Singapore Local Rankings Leaderboard with Top-3 Podium,
 * regional filters, and live Firestore competitor synchronization.
 *
 * @param props - Auth user, user profile, local progress stats, and navigation callbacks.
 * @returns Responsive Singapore leaderboard workspace.
 */
export function LeaderboardView({
  user,
  authReady,
  profile,
  wallet,
  questState,
  onSignInWithGoogle,
  onOpenProfile,
}: LeaderboardViewProps) {
  const { t } = useLanguage();
  const [cloudPlayers, setCloudPlayers] = useState<LeaderboardPlayer[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('All');
  const [metric, setMetric] = useState<LeaderboardMetric>('coins');

  /**
   * Fetches live signed-in Singapore recyclers from Firestore `/leaderboard` (bounded at 50 docs).
   */
  const loadLeaderboard = useCallback(async () => {
    if (!authReady || !user) {
      setCloudPlayers([]);
      return;
    }
    logFunctionCall('LeaderboardView.loadLeaderboard', { uid: user.uid });
    setLoadingCloud(true);
    try {
      const liveEntries = await fetchSingaporeLeaderboard(user.uid);
      setCloudPlayers(liveEntries);
    } catch (err) {
      console.error('[LeaderboardView] Failed to fetch leaderboard:', err);
    } finally {
      setLoadingCloud(false);
    }
  }, [authReady, user]);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  // Combine live Firestore accounts + current player's latest stats + Singapore local neighbourhood benchmarks
  const rankedPlayers = useMemo(() => {
    const currentRankName = resolveRecyclerRank(questState.lifetimeEcoCoins).currentRank.name;
    const currentEntry: LeaderboardPlayer = {
      uid: user?.uid ?? 'local-current-user',
      displayName: profile.displayName,
      avatarId: profile.avatarId,
      avatarBg: profile.avatarBg,
      avatarAccessory: profile.avatarAccessory,
      region: profile.region,
      neighbourhood: profile.neighbourhood,
      lifetimeEcoCoins: questState.lifetimeEcoCoins,
      totalContainersRecycled: wallet.totalContainersRecycled,
      totalStepsWalked: questState.totalStepsWalked,
      rankTitle: currentRankName,
      isCurrentUser: true,
      source: user ? 'cloud' : 'community',
    };

    // Deduplicate by uid, ensuring the current user's latest live stats always show accurately
    const map = new Map<string, LeaderboardPlayer>();
    for (const benchmark of APP_CONFIG.leaderboard.communityBenchmarks) {
      map.set(benchmark.uid, benchmark);
    }
    for (const player of cloudPlayers) {
      map.set(player.uid, player);
    }
    map.set(currentEntry.uid, currentEntry);

    const list = Array.from(map.values()).filter((p) =>
      regionFilter === 'All' ? true : p.region === regionFilter,
    );

    list.sort((a, b) => {
      if (metric === 'containers') {
        return b.totalContainersRecycled - a.totalContainersRecycled || b.lifetimeEcoCoins - a.lifetimeEcoCoins;
      }
      if (metric === 'steps') {
        return b.totalStepsWalked - a.totalStepsWalked || b.lifetimeEcoCoins - a.lifetimeEcoCoins;
      }
      return b.lifetimeEcoCoins - a.lifetimeEcoCoins || b.totalContainersRecycled - a.totalContainersRecycled;
    });

    return list;
  }, [
    cloudPlayers,
    user,
    profile,
    questState.lifetimeEcoCoins,
    questState.totalStepsWalked,
    wallet.totalContainersRecycled,
    regionFilter,
    metric,
  ]);

  const myIndex = rankedPlayers.findIndex((p) => p.isCurrentUser);
  const myRank = myIndex >= 0 ? myIndex + 1 : null;
  const playerAbove = myIndex > 0 ? rankedPlayers[myIndex - 1] : null;
  const topThree = rankedPlayers.slice(0, 3);

  /**
   * Formats a player's score according to the selected leaderboard category.
   *
   * @param player - Ranked player entry.
   * @returns Human-friendly metric string.
   */
  const formatScore = (player: LeaderboardPlayer): string => {
    if (metric === 'containers') return `${player.totalContainersRecycled.toLocaleString()} items`;
    if (metric === 'steps') return `${player.totalStepsWalked.toLocaleString()} steps`;
    return `${player.lifetimeEcoCoins.toLocaleString()} coins`;
  };

  /**
   * Computes the encouraging gap to overtake the neighbour directly ahead.
   *
   * @returns Plain-English encouragement text.
   */
  const getNextRankMessage = (): string => {
    if (!myRank) {
      return `Switch filter to ${profile.region} or All Singapore to see your local rank!`;
    }
    if (!playerAbove) {
      return `Amazing! You are #1 in ${regionFilter === 'All' ? 'Singapore' : regionFilter}!`;
    }
    if (metric === 'containers') {
      const diff = Math.max(1, playerAbove.totalContainersRecycled - wallet.totalContainersRecycled + 1);
      return `Recycle ${diff.toLocaleString()} more bottles or cans to pass ${playerAbove.displayName}!`;
    }
    if (metric === 'steps') {
      const diff = Math.max(1, playerAbove.totalStepsWalked - questState.totalStepsWalked + 1);
      return `Walk ${diff.toLocaleString()} more steps to pass ${playerAbove.displayName}!`;
    }
    const diff = Math.max(1, playerAbove.lifetimeEcoCoins - questState.lifetimeEcoCoins + 1);
    return `Earn ${diff.toLocaleString()} more Eco Coins to pass ${playerAbove.displayName}!`;
  };

  return (
    <div className="space-y-6">
      {/* Top Celebration Hero & Your Singapore Rank Spotlight */}
      <section className="rounded-2xl border-2 border-emerald-200/80 bg-gradient-to-br from-emerald-50 via-white to-amber-50/70 p-4 shadow-xs sm:rounded-3xl sm:p-6">
        <div className="flex flex-col gap-3.5 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="font-display text-xl font-bold text-slate-900 sm:text-3xl">
              {t.leaderboard.title}
            </h1>
            <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{t.leaderboard.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!user ? (
              <button
                type="button"
                onClick={() => void onSignInWithGoogle()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 whitespace-nowrap sm:w-auto sm:text-sm"
              >
                <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t.nav.googleSignIn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void loadLeaderboard()}
                disabled={loadingCloud}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap sm:text-sm"
              >
                <RefreshCw
                  className={`h-4 w-4 text-emerald-600 ${loadingCloud ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{loadingCloud ? '...' : t.leaderboard.refresh}</span>
              </button>
            )}
          </div>
        </div>

        {/* Highlighted "Your Rank" Card */}
        <div className="mt-5 flex flex-col gap-4 rounded-2xl border-2 border-emerald-300 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-600 font-mono text-lg font-extrabold text-white">
              {myRank ? `#${myRank}` : '—'}
            </div>
            <EcoAvatar
              avatarId={profile.avatarId}
              avatarBg={profile.avatarBg}
              avatarAccessory={profile.avatarAccessory}
              size="md"
            />
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-slate-900">
                {profile.displayName}{' '}
                <span className="text-xs font-semibold text-emerald-700">
                  ({t.leaderboard.you})
                </span>
              </p>
              <p className="text-xs font-medium text-slate-600">
                {profile.neighbourhood} · {getNextRankMessage()}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenProfile}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-xl bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 transition-colors hover:bg-emerald-100 whitespace-nowrap"
          >
            {t.leaderboard.editAvatar}
          </button>
        </div>
      </section>

      {/* Friendly Category Tabs & Singapore Region Filter */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {/* Metric Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
            {(
              [
                { id: 'coins', label: t.leaderboard.ecoCoins, icon: Coins },
                { id: 'containers', label: t.leaderboard.bottles, icon: Recycle },
                { id: 'steps', label: t.leaderboard.steps, icon: Footprints },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = metric === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    logFunctionCall('LeaderboardView.setMetric', { metric: tab.id });
                    setMetric(tab.id);
                  }}
                  className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-all whitespace-nowrap ${
                    active
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Singapore Region Filter (Horizontal scroll on mobile, wrapped on desktop) */}
          <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {(['All', 'Central', 'East', 'West', 'North', 'North-East'] as RegionFilter[]).map(
              (reg) => {
                const active = regionFilter === reg;
                return (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => {
                      logFunctionCall('LeaderboardView.setRegionFilter', { region: reg });
                      setRegionFilter(reg);
                    }}
                    className={`min-h-[40px] shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    {reg === 'All' ? t.leaderboard.allSg : reg}
                  </button>
                );
              },
            )}
          </div>
        </div>
      </section>

      {/* Top 3 Singapore Podium */}
      {topThree.length > 0 && (
        <section aria-label="Top 3 Singapore Recyclers" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          {topThree.map((player, idx) => {
            const medalConfig =
              idx === 0
                ? {
                    cardClass: 'border-amber-300 bg-gradient-to-b from-amber-50 to-white',
                    badgeClass: 'bg-amber-400 text-amber-950',
                    label: '1st Place',
                  }
                : idx === 1
                  ? {
                      cardClass: 'border-slate-300 bg-gradient-to-b from-slate-50 to-white',
                      badgeClass: 'bg-slate-200 text-slate-800',
                      label: '2nd Place',
                    }
                  : {
                      cardClass: 'border-orange-200 bg-gradient-to-b from-orange-50/70 to-white',
                      badgeClass: 'bg-orange-200 text-orange-950',
                      label: '3rd Place',
                    };

            return (
              <div
                key={player.uid}
                className={`relative flex flex-col items-center rounded-3xl border-2 p-5 text-center shadow-xs ${medalConfig.cardClass}`}
              >
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-extrabold ${medalConfig.badgeClass}`}
                >
                  {idx === 0 ? (
                    <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Medal className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{medalConfig.label}</span>
                </span>

                <div className="mt-3">
                  <EcoAvatar
                    avatarId={player.avatarId}
                    avatarBg={player.avatarBg}
                    avatarAccessory={player.avatarAccessory}
                    size="lg"
                  />
                </div>

                <h3 className="mt-3 max-w-full truncate font-display text-lg font-bold text-slate-900">
                  {player.displayName}
                  {player.isCurrentUser ? ' (You)' : ''}
                </h3>
                <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                  <MapPin className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                  <span>
                    {player.neighbourhood} · {player.region}
                  </span>
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-700">{player.rankTitle}</p>

                <div className="mt-3 rounded-2xl bg-slate-900 px-4 py-1.5 font-mono text-sm font-extrabold tabular-nums text-white">
                  {formatScore(player)}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Full Singapore Neighbourhood Rankings Table */}
      <section className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <h2 className="font-display text-lg font-bold text-slate-900">
            {regionFilter === 'All'
              ? 'All Singapore Recyclers'
              : `${regionFilter} Singapore Recyclers`}
          </h2>
          <span className="font-mono text-xs font-semibold tabular-nums text-slate-500">
            {rankedPlayers.length} {t.leaderboard.recyclers}
          </span>
        </div>

        <ol className="mt-3 divide-y divide-slate-100">
          {rankedPlayers.map((player, idx) => {
            const rankNum = idx + 1;
            return (
              <li
                key={player.uid}
                className={`flex items-center justify-between gap-3 rounded-2xl px-3 py-3.5 transition-colors ${
                  player.isCurrentUser ? 'bg-emerald-50 ring-2 ring-emerald-400/60' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-sm font-extrabold tabular-nums ${
                      rankNum === 1
                        ? 'bg-amber-400 text-amber-950'
                        : rankNum === 2
                          ? 'bg-slate-200 text-slate-800'
                          : rankNum === 3
                            ? 'bg-orange-200 text-orange-950'
                            : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    #{rankNum}
                  </span>

                  <EcoAvatar
                    avatarId={player.avatarId}
                    avatarBg={player.avatarBg}
                    avatarAccessory={player.avatarAccessory}
                    size="sm"
                  />

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-slate-900 sm:text-base">
                        {player.displayName}
                      </p>
                      {player.isCurrentUser && (
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
                          YOU
                        </span>
                      )}
                      {player.source === 'cloud' && !player.isCurrentUser && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                          LIVE
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-slate-600">
                      {player.neighbourhood} ({player.region}) · {player.rankTitle}
                    </p>
                  </div>
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-mono text-sm font-extrabold tabular-nums text-emerald-800 sm:text-base">
                    {formatScore(player)}
                  </p>
                  <p className="font-mono text-[11px] tabular-nums text-slate-500">
                    {player.totalContainersRecycled.toLocaleString()} items
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </div>
  );
}
