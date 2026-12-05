/**
 * @fileoverview Selected BCRS Machine Capacity Inspector, Walking Directions & Direct Deposit Panel.
 *
 * This component gives residents, seniors, and tourists every detail they need before walking to a
 * Singapore BCRS Reverse Vending Machine:
 *
 * 1. Exact street address, Singapore postal code, operator, operating hours, and one-tap copy.
 * 2. Live bin capacity meters for both PET Plastic Bottles and Metal Cans alongside plain-English
 *    estimates of how many more bottles and cans the machine can still take right now.
 * 3. One-tap **Get Walking Directions** button that triggers the Google Maps Routes API overlay,
 *    displays turn-by-turn walking steps, and offers a direct Google Maps deep link.
 * 4. Interactive **Direct Deposit to Virtual Wallet** kiosk panel so users without EZ-Link or
 *    DBS PayLah! can simulate inserting bottles & cans and immediately receive S$0.10/container
 *    into their ReturnRight SG wallet while watching the machine's remaining bin slots update.
 *
 * Use Cases:
 * - Rendered inside `BcrsLocatorView` whenever a user taps a map marker or machine list card.
 */

import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Footprints,
  MapPin,
  Navigation,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type {
  BcrsMachineWithDistance,
  LatLng,
  WalkingRouteInfo,
} from '../types/bcrs.ts';
import {
  formatDistanceLabel,
  getCombinedCapacitySummary,
} from '../utils/capacityCalculator.ts';
import { calculateWalkQuestReward } from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { RvmKioskPairPanel } from './RvmKioskPairPanel.tsx';

interface MachineCapacityPanelProps {
  machine: BcrsMachineWithDistance;
  userOrigin: LatLng;
  activeRoute: WalkingRouteInfo | null;
  routeLoading: boolean;
  routeError: string | null;
  isQuestActive: boolean;
  coinBoosterMultiplier?: number;
  isPhysicallyAtMachine?: boolean;
  onStartWalkQuest: (machine: BcrsMachineWithDistance) => void;
  onRequestDirections: (machine: BcrsMachineWithDistance) => void;
  onClearDirections: () => void;
  onDirectDeposit: (
    machine: BcrsMachineWithDistance,
    plasticCount: number,
    metalCount: number,
  ) => Promise<void>;
}

/**
 * Resolves accessible surface, accent text, and progress-bar color classes for the combined
 * remaining-space card based on the machine's availability tone.
 *
 * @param tone - Semantic availability tone (`emerald`, `amber`, `red`, `slate`).
 * @returns Tailwind utility classes for card background, badge, primary text, and remaining-space bar.
 */
function getRemainingSpaceStyles(tone: 'emerald' | 'amber' | 'red' | 'slate'): {
  cardBg: string;
  barClass: string;
  pctTextClass: string;
  pillClass: string;
} {
  logFunctionCall('getRemainingSpaceStyles', { tone });
  switch (tone) {
    case 'emerald':
      return {
        cardBg: 'border-emerald-200/80 bg-emerald-50/55',
        barClass: 'bg-emerald-500',
        pctTextClass: 'text-emerald-700',
        pillClass: 'bg-emerald-100 text-emerald-800',
      };
    case 'amber':
      return {
        cardBg: 'border-amber-200/80 bg-amber-50/60',
        barClass: 'bg-amber-500',
        pctTextClass: 'text-amber-700',
        pillClass: 'bg-amber-100 text-amber-800',
      };
    case 'red':
      return {
        cardBg: 'border-red-200/80 bg-red-50/60',
        barClass: 'bg-red-500',
        pctTextClass: 'text-red-700',
        pillClass: 'bg-red-100 text-red-800',
      };
    case 'slate':
    default:
      return {
        cardBg: 'border-slate-200 bg-slate-50',
        barClass: 'bg-slate-400',
        pctTextClass: 'text-slate-600',
        pillClass: 'bg-slate-200 text-slate-700',
      };
  }
}

/**
 * Displays complete BCRS machine location, unified remaining bottle capacity & percentage left,
 * GPS walk quest starter, walking directions, and direct-to-wallet bottle deposit.
 *
 * @param props - Active machine, walking route state, quest state, and action handlers.
 * @returns Structured civic utility inspector panel.
 */
export function MachineCapacityPanel({
  machine,
  userOrigin,
  activeRoute,
  routeLoading,
  routeError,
  isQuestActive,
  coinBoosterMultiplier = 1,
  isPhysicallyAtMachine = false,
  onStartWalkQuest,
  onRequestDirections,
  onClearDirections,
  onDirectDeposit,
}: MachineCapacityPanelProps) {
  const { t } = useLanguage();
  const [copiedAddress, setCopiedAddress] = useState(false);
  const [showKioskPair, setShowKioskPair] = useState(false);

  const isMaintenance = machine.status === 'maintenance';
  const isFull = machine.status === 'full';
  const isRouteActiveForThisMachine = activeRoute?.machineId === machine.id;
  const walkMetrics = calculateWalkQuestReward(machine.distanceMeters, coinBoosterMultiplier);

  const capacitySummary = getCombinedCapacitySummary(machine);
  const capacityStyles = getRemainingSpaceStyles(capacitySummary.tone);

  const localizedCapacityHint =
    machine.status === 'maintenance'
      ? t.machine.hintMaintenance
      : machine.status === 'full'
        ? t.machine.hintFull
        : machine.status === 'filling_fast'
          ? t.machine.hintFillingFast
          : t.machine.hintAvailable;

  const withinPhysicalRadius =
    isPhysicallyAtMachine ||
    machine.distanceMeters <= APP_CONFIG.bcrs.physicalScanRadiusMeters;

  const googleMapsWalkUrl = `https://www.google.com/maps/dir/?api=1&origin=${userOrigin.lat},${userOrigin.lng}&destination=${machine.lat},${machine.lng}&travelmode=walking`;

  /**
   * Copies the machine's full Singapore address and postal code to the system clipboard.
   */
  const handleCopyAddress = async () => {
    logFunctionCall('MachineCapacityPanel.handleCopyAddress', {
      machineId: machine.id,
      postalCode: machine.postalCode,
    });
    const fullAddress = `${machine.name}, ${machine.address} ${machine.postalCode}`;
    try {
      await navigator.clipboard.writeText(fullAddress);
      setCopiedAddress(true);
      setTimeout(() => setCopiedAddress(false), 1800);
    } catch {
      // Clipboard API unavailable in restricted contexts
    }
  };

  const statusTextClass =
    machine.status === 'operational'
      ? 'text-emerald-700'
      : machine.status === 'filling_fast'
        ? 'text-amber-700'
        : machine.status === 'full'
          ? 'text-red-700'
          : 'text-slate-600';

  return (
    <section
      aria-label="Selected BCRS machine details"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
    >
      {/* Mobile-First Header: Full-width title on phones, side-by-side metrics on sm+ */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
            <span className={`font-semibold ${statusTextClass}`}>
              {t.machine.status[machine.status]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{machine.machineCode}</span>
            <span aria-hidden="true">·</span>
            <span>{machine.region}</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold leading-snug tracking-tight text-slate-900">
            {machine.name}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {machine.operator} · {machine.operatingHours}
          </p>
        </div>

        {/* Distance & Walk Reward Strip (clean inline bar on mobile, right-aligned on desktop) */}
        <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 sm:block sm:shrink-0 sm:rounded-none sm:bg-transparent sm:p-0 sm:text-right">
          <div className="font-mono text-sm font-bold tabular-nums text-slate-900 sm:text-base">
            {formatDistanceLabel(machine.distanceMeters)}
          </div>
          <div className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
            +{walkMetrics.rewardCoins} {t.machine.walkCoins} · ~{walkMetrics.estimatedSteps}{' '}
            {t.machine.steps}
          </div>
        </div>
      </div>

      {/* Full Address & Copy Control */}
      <div className="mt-3.5 flex items-start justify-between gap-3 border-t border-slate-100 pt-3.5">
        <div className="flex min-w-0 items-start gap-2 text-sm text-slate-700">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="leading-snug text-slate-800">{machine.address}</p>
            <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
              Singapore {machine.postalCode}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleCopyAddress}
          aria-label="Copy machine address"
          className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          {copiedAddress ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>{t.machine.copied}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5 text-slate-500" />
              <span>{t.machine.copy}</span>
            </>
          )}
        </button>
      </div>

      {/* Unified, Mobile-Friendly Estimated Remaining Capacity Card */}
      <div className="mt-3.5 border-t border-slate-100 pt-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{t.machine.estimatedCapacity}</h3>
          <span
            className={`shrink-0 rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold tabular-nums ${capacityStyles.pillClass}`}
          >
            {isMaintenance
              ? t.locator.offline
              : `${capacitySummary.remainingPct}% ${t.locator.leftSuffix}`}
          </span>
        </div>

        <div className={`mt-2.5 rounded-2xl border p-3.5 sm:p-4 ${capacityStyles.cardBg}`}>
          {/* Top Row: Big Bottle Count + Inline Percentage (Never wraps awkwardly on mobile) */}
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="font-mono text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-4xl">
                {isMaintenance
                  ? '0'
                  : capacitySummary.remainingContainers.toLocaleString()}
              </span>
              <span className="text-xs font-semibold text-slate-700 sm:text-sm">
                {t.locator.bottlesCansLeft}
              </span>
            </div>

            {!isMaintenance && (
              <div className="shrink-0 text-right">
                <span
                  className={`font-mono text-xl font-extrabold tabular-nums sm:text-2xl ${capacityStyles.pctTextClass}`}
                >
                  {capacitySummary.remainingPct}%
                </span>
                <p className="hidden text-[11px] font-medium text-slate-500 sm:block">
                  {t.machine.spaceRemaining}
                </p>
              </div>
            )}
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{localizedCapacityHint}</p>

          {/* Intuitive Remaining-Space Progress Bar */}
          <div
            className="mt-3 h-3 w-full overflow-hidden rounded-full bg-white/90 ring-1 ring-inset ring-slate-200/80"
            role="progressbar"
            aria-label="Percentage of remaining bottle space"
            aria-valuenow={capacitySummary.remainingPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full rounded-full transition-all duration-300 ${capacityStyles.barClass}`}
              style={{ width: `${capacitySummary.remainingPct}%` }}
            />
          </div>

          {/* Simple Human-Friendly Breakdown Footer */}
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono tabular-nums">
              <span>
                {t.machine.plastic}:{' '}
                <strong className="text-slate-900">{machine.estimatedBottlesRemaining}</strong>
              </span>
              <span className="text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                {t.machine.cans}:{' '}
                <strong className="text-slate-900">{machine.estimatedCansRemaining}</strong>
              </span>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-slate-500">
              {t.machine.totalCapacity}: {capacitySummary.totalMaxCapacity.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Primary Action Buttons (Responsive Grid on Mobile, Flex Row on Desktop) */}
      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
        <button
          type="button"
          onClick={() => onStartWalkQuest(machine)}
          disabled={isMaintenance || isFull || isQuestActive}
          className="col-span-2 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap sm:col-span-1 sm:flex-1"
        >
          <Footprints className="h-4 w-4 shrink-0" />
          <span>
            {isQuestActive
              ? t.machine.walkQuestActive
              : `${t.machine.walkAndEarn} +${walkMetrics.rewardCoins}`}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            isRouteActiveForThisMachine ? onClearDirections() : onRequestDirections(machine)
          }
          disabled={routeLoading}
          className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
        >
          {routeLoading ? (
            <>
              <RefreshCw className="h-4 w-4 animate-spin" />
              <span>{t.machine.routing}</span>
            </>
          ) : isRouteActiveForThisMachine ? (
            <>
              <Navigation className="h-4 w-4 text-emerald-700" />
              <span>{t.machine.hidePath}</span>
            </>
          ) : (
            <>
              <Navigation className="h-4 w-4 text-emerald-700" />
              <span>{t.machine.route}</span>
            </>
          )}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              logFunctionCall('MachineCapacityPanel.toggleKioskPair', {
                machineId: machine.id,
                nextOpen: !showKioskPair,
              });
              setShowKioskPair((v) => !v);
            }}
            disabled={isMaintenance || isFull}
            className={`inline-flex min-h-[48px] flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap sm:px-4 sm:text-sm ${
              showKioskPair
                ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50'
            }`}
          >
            <QrCode className="h-4 w-4 shrink-0 text-emerald-700" />
            <span className="sm:hidden">{t.machine.returnShort}</span>
            <span className="hidden sm:inline">{t.machine.returnAtBcrs}</span>
          </button>

          <a
            href={googleMapsWalkUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open walking directions in Google Maps"
            className="inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-slate-700 transition-colors hover:bg-slate-50"
            title="Open in Google Maps"
          >
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Route Error Notice */}
      {routeError && (
        <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
          {routeError}
        </div>
      )}

      {/* Turn-by-Turn Walking Directions Panel */}
      {isRouteActiveForThisMachine && activeRoute && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Footprints className="h-4 w-4 text-emerald-700" />
              <span>{t.machine.walkingRoute}</span>
            </div>
            <div className="font-mono text-xs font-semibold tabular-nums text-emerald-700">
              {activeRoute.distanceText} · {activeRoute.durationText}
            </div>
          </div>

          {activeRoute.steps.length > 0 ? (
            <ol className="mt-3 max-h-52 space-y-2 overflow-y-auto pr-1 text-xs text-slate-700">
              {activeRoute.steps.map((step, idx) => (
                <li
                  key={`${idx}-${step.instruction.slice(0, 20)}`}
                  className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-200 font-mono text-[10px] font-semibold text-slate-700">
                    {idx + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="leading-snug text-slate-800">{step.instruction}</p>
                    {(step.distanceText || step.durationText) && (
                      <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                        {[step.distanceText, step.durationText].filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-2 text-xs text-slate-600">
              {activeRoute.distanceText} · {activeRoute.durationText}
            </p>
          )}
        </div>
      )}

      {/* Physical At-Machine BCRS Wallet Pairing & Optical Intake Feed */}
      {showKioskPair && !isMaintenance && !isFull && (
        <RvmKioskPairPanel
          machine={machine}
          isPhysicallyAtMachine={withinPhysicalRadius}
          isQuestActive={isQuestActive}
          coinBoosterMultiplier={coinBoosterMultiplier}
          onStartWalkQuest={onStartWalkQuest}
          onCompleteRvmSession={onDirectDeposit}
          onClose={() => setShowKioskPair(false)}
        />
      )}
    </section>
  );
}
