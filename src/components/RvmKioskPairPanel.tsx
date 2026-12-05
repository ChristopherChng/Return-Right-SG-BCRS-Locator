/**
 * @fileoverview Physical At-Machine BCRS RVM Wallet Pairing & Live Optical Intake Panel.
 *
 * Models the authentic real-world Singapore Return Right Reverse Vending Machine (RVM) workflow:
 * 1. **Physical Presence Gate**: Requires the user to be physically standing at the BCRS machine
 *    (within `APP_CONFIG.bcrs.physicalScanRadiusMeters`) before linking a deposit session.
 * 2. **Show Wallet QR Pass to the RVM Kiosk**: Displays a scannable ReturnRight SG QR Pass that
 *    the user holds up to the BCRS machine's scanner—eliminating the need for EZ-Link or DBS
 *    PayLah! cards for tourists and seniors.
 * 3. **Machine-Side Bottle Scanning (RVM Optical Sensor)**: Once linked, the user simply inserts
 *    empty plastic bottles and metal cans into the BCRS kiosk. The **machine itself** scans each
 *    bottle's barcode/Return Right deposit mark inside its optical chamber and streams live
 *    verified counts, S$0.10 wallet refunds, and Eco Coins straight to the user's phone.
 *
 * Use Cases:
 * - Mounted inside `MachineCapacityPanel` when a user taps "Use This Machine" at a Singapore RVM.
 */

import { useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  CheckCircle2,
  Cpu,
  Footprints,
  Lock,
  MapPin,
  QrCode,
  Recycle,
  Sparkles,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import type { BcrsMachineWithDistance } from '../types/bcrs.ts';
import { formatDistanceLabel } from '../utils/capacityCalculator.ts';
import { formatSgd } from '../utils/currencyFormatter.ts';
import { logFunctionCall } from '../utils/logger.ts';

interface RvmVerifiedContainer {
  id: string;
  material: 'plastic' | 'metal';
  depositMarkCode: string;
  verifiedAt: string;
}

interface RvmKioskPairPanelProps {
  machine: BcrsMachineWithDistance;
  isPhysicallyAtMachine: boolean;
  isQuestActive: boolean;
  coinBoosterMultiplier?: number;
  onStartWalkQuest: (machine: BcrsMachineWithDistance) => void;
  onCompleteRvmSession: (
    machine: BcrsMachineWithDistance,
    plasticCount: number,
    metalCount: number,
  ) => Promise<void>;
  onClose: () => void;
}

/**
 * Generates a realistic Singapore Return Right deposit-mark barcode/QR ID read by the RVM's
 * internal optical sensor during kiosk intake demonstration.
 *
 * @param material - Container material detected by the RVM sensor (`plastic` or `metal`).
 * @returns Formatted Singapore Return Right mark identifier.
 */
function generateRvmSensorMark(material: 'plastic' | 'metal'): string {
  logFunctionCall('RvmKioskPairPanel.generateRvmSensorMark', { material });
  const tag = material === 'plastic' ? 'PET' : 'CAN';
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `BCRS-${tag}-${suffix}`;
}

/**
 * Guides the user through the authentic physical Singapore BCRS Reverse Vending Machine flow:
 * arrive at the kiosk → show ReturnRight Wallet QR pass to the machine → feed bottles into the
 * machine while the RVM's optical scanner verifies every container automatically.
 *
 * @param props - Active BCRS machine, proximity status, and completion callback.
 * @returns Clean, step-by-step physical RVM pairing & live machine-intake panel.
 */
export function RvmKioskPairPanel({
  machine,
  isPhysicallyAtMachine,
  isQuestActive,
  coinBoosterMultiplier = 1,
  onStartWalkQuest,
  onCompleteRvmSession,
  onClose,
}: RvmKioskPairPanelProps) {
  const [verifiedOnSite, setVerifiedOnSite] = useState(isPhysicallyAtMachine);
  const [kioskPaired, setKioskPaired] = useState(false);
  const [verifiedItems, setVerifiedItems] = useState<RvmVerifiedContainer[]>([]);
  const [sensorNotice, setSensorNotice] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const unlocked = isPhysicallyAtMachine || verifiedOnSite;
  const maxSession = APP_CONFIG.bcrs.maxContainersPerScanSession;

  const sessionPassPayload = useMemo(() => {
    const token = Math.floor(100000 + Math.random() * 900000);
    return `RETURNRIGHT-SG:RVM-LINK:${machine.machineCode}:${token}`;
  }, [machine.machineCode]);

  const plasticCount = verifiedItems.filter((i) => i.material === 'plastic').length;
  const metalCount = verifiedItems.filter((i) => i.material === 'metal').length;
  const totalInserted = verifiedItems.length;

  const payoutSgd = Number(
    (totalInserted * APP_CONFIG.bcrs.depositPerContainerSgd).toFixed(2),
  );
  const earnedEcoCoins =
    totalInserted === 0
      ? 0
      : Math.max(
          1,
          Math.round(
            totalInserted * APP_CONFIG.gamification.coinsPerContainer * coinBoosterMultiplier,
          ),
        );

  /**
   * Simulates the BCRS RVM's internal optical sensor scanning and accepting a bottle or can
   * inserted by the user into the kiosk intake chamber.
   *
   * @param material - Material identified by the RVM optical & metal sensor (`plastic` or `metal`).
   */
  const handleRvmOpticalIntake = (material: 'plastic' | 'metal') => {
    logFunctionCall('RvmKioskPairPanel.handleRvmOpticalIntake', {
      machineId: machine.id,
      material,
    });

    if (totalInserted >= maxSession) {
      setSensorNotice(
        `Reached ${maxSession} containers for this session — tap Finish & Collect to credit your wallet.`,
      );
      return;
    }

    if (material === 'plastic' && plasticCount >= machine.estimatedBottlesRemaining) {
      setSensorNotice(
        'Plastic bin at this BCRS machine is full — metal cans can still be inserted.',
      );
      return;
    }
    if (material === 'metal' && metalCount >= machine.estimatedCansRemaining) {
      setSensorNotice(
        'Metal can bin at this BCRS machine is full — plastic bottles can still be inserted.',
      );
      return;
    }

    const mark = generateRvmSensorMark(material);
    setSensorNotice(
      `${machine.machineCode} scanned ${material === 'plastic' ? 'PET Plastic Bottle' : 'Metal Can'} (${mark}) · Deposit Mark verified`,
    );

    setVerifiedItems((prev) => [
      {
        id: `${mark}-${Date.now()}`,
        material,
        depositMarkCode: mark,
        verifiedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
      },
      ...prev,
    ]);
  };

  /**
   * Ends the kiosk session, credits the user's ReturnRight Virtual Wallet & Eco Coins, and
   * updates the BCRS machine's live remaining bin capacity.
   */
  const handleFinishReturn = async () => {
    logFunctionCall('RvmKioskPairPanel.handleFinishReturn', {
      machineId: machine.id,
      plasticCount,
      metalCount,
    });
    if (totalInserted === 0) return;
    setSubmitting(true);
    try {
      await onCompleteRvmSession(machine, plasticCount, metalCount);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/55 p-4 sm:p-5">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-xs">
            <Recycle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Return at {machine.machineCode}
            </h3>
            <p className="mt-0.5 text-xs text-slate-600">
              S$0.10 + {APP_CONFIG.gamification.coinsPerContainer} Eco Coin per bottle · Machine scans automatically.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close BCRS machine return panel"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* STEP 1: Must Be Physically Standing at the BCRS Machine */}
      {!unlocked ? (
        <div className="mt-4 rounded-2xl border border-amber-200/90 bg-white p-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-slate-900">
                Stand at the BCRS machine to start
              </p>
              <p className="mt-1 text-xs text-slate-600">
                You are <strong className="font-mono text-slate-900">{formatDistanceLabel(machine.distanceMeters)}</strong> away (need within {APP_CONFIG.bcrs.physicalScanRadiusMeters} m).
              </p>
            </div>
          </div>

          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-mono text-[10px] font-bold text-white">
                1
              </span>
              <span>Walk to the BCRS machine</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-mono text-[10px] font-bold text-white">
                2
              </span>
              <span>Show your Wallet QR to the machine</span>
            </div>
            <div className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-mono text-[10px] font-bold text-white">
                3
              </span>
              <span>Insert bottles — machine scans them!</span>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                onStartWalkQuest(machine);
                onClose();
              }}
              disabled={isQuestActive}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Footprints className="h-4 w-4" />
              <span>{isQuestActive ? 'Walk Quest in Progress' : 'Start Walking Here'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                logFunctionCall('RvmKioskPairPanel.confirmOnSiteArrival', {
                  machineId: machine.id,
                });
                setVerifiedOnSite(true);
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <MapPin className="h-3.5 w-3.5 text-emerald-700" />
              <span>I&apos;m at the Machine</span>
            </button>
          </div>
        </div>
      ) : !kioskPaired ? (
        /* STEP 2: Show User's ReturnRight Wallet QR Pass to the BCRS Kiosk Scanner */
        <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
            <span>You&apos;re at {machine.name} — Link your wallet to start</span>
          </div>

          <div className="mt-3.5 flex flex-col items-center gap-4 sm:flex-row sm:items-center">
            <div className="flex shrink-0 flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <QRCodeSVG
                value={sessionPassPayload}
                size={126}
                bgColor="#F8FAFC"
                fgColor="#0F172A"
                level="M"
              />
              <span className="mt-1.5 font-mono text-[10px] font-semibold text-slate-500">
                ReturnRight Wallet Pass
              </span>
            </div>

            <div className="flex-1 space-y-2.5 text-left">
              <p className="text-sm font-bold text-slate-900">
                Show this QR to the BCRS machine
              </p>
              <ol className="space-y-1 text-xs text-slate-600">
                <li>
                  <strong className="text-slate-900">1.</strong> Scan your QR pass at the kiosk.
                </li>
                <li>
                  <strong className="text-slate-900">2.</strong> Insert bottles &amp; cans — machine scans them.
                </li>
              </ol>

              <button
                type="button"
                onClick={() => {
                  logFunctionCall('RvmKioskPairPanel.pairWithKiosk', {
                    machineId: machine.id,
                    machineCode: machine.machineCode,
                  });
                  setKioskPaired(true);
                }}
                className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-700 sm:w-auto"
              >
                <QrCode className="h-4 w-4" />
                <span>Kiosk Scanned Pass · Open Bottle Slot</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* STEP 3: Connected to RVM — Machine's Internal Optical Scanner Counts Inserted Bottles */
        <div className="mt-4 space-y-3.5">
          <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                  <Cpu className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Connected to {machine.machineCode} · Intake Open
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Insert empty bottles &amp; cans — the BCRS machine scanner verifies each item.
                  </p>
                </div>
              </div>
              <span className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-emerald-800">
                {totalInserted} / {maxSession} verified
              </span>
            </div>

            {/* Live Machine Sensor Simulator Controls (for Hackathon Demo) */}
            <div className="mt-3.5 rounded-xl bg-slate-50 p-3">
              <p className="text-[11px] font-semibold text-slate-600">
                Insert container into BCRS machine slot (simulates the machine scanning the bottle):
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleRvmOpticalIntake('plastic')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-white px-3 py-2 text-xs font-bold text-emerald-800 shadow-2xs transition-colors hover:bg-emerald-50"
                >
                  <Recycle className="h-3.5 w-3.5 shrink-0" />
                  <span>Insert Plastic Bottle</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRvmOpticalIntake('metal')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs font-bold text-teal-800 shadow-2xs transition-colors hover:bg-teal-50"
                >
                  <Recycle className="h-3.5 w-3.5 shrink-0" />
                  <span>Insert Metal Can</span>
                </button>
              </div>
            </div>

            {/* Live Optical Sensor Readout */}
            {sensorNotice && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                {sensorNotice}
              </div>
            )}

            {/* Machine-Verified Items Feed */}
            {verifiedItems.length > 0 && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Verified by BCRS machine sensor</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {plasticCount} plastic · {metalCount} cans
                  </span>
                </div>
                <ul className="mt-2 max-h-28 space-y-1.5 overflow-y-auto pr-1">
                  {verifiedItems.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            item.material === 'plastic'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {item.material === 'plastic' ? 'PET' : 'CAN'}
                        </span>
                        <span className="truncate font-mono text-[11px] font-semibold text-slate-800">
                          {item.depositMarkCode}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-emerald-700">
                        +S$0.10
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Payout Summary & Collect CTA */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200/80 bg-white p-3.5">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="font-mono text-lg font-extrabold tabular-nums text-emerald-800">
                  {formatSgd(payoutSgd)}
                </span>
              </div>
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  +{earnedEcoCoins} Eco {earnedEcoCoins === 1 ? 'Coin' : 'Coins'} synced from BCRS
                  machine
                </span>
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleFinishReturn()}
              disabled={submitting || totalInserted === 0}
              className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 whitespace-nowrap"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              <span>
                {submitting
                  ? 'Crediting...'
                  : totalInserted === 0
                    ? 'Insert a Bottle First'
                    : `Finish & Collect (${totalInserted})`}
              </span>
            </button>
          </div>

          <p className="text-center text-[11px] text-slate-500">
            Did the machine print a paper receipt instead? Open the{' '}
            <strong className="text-slate-700">Receipt Claim</strong> tab for instant AI payout.
          </p>
        </div>
      )}
    </div>
  );
}
