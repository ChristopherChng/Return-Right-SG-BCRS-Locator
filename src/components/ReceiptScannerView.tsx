/**
 * @fileoverview Automated Gemini AI BCRS Paper Receipt Claim Scanner View.
 *
 * When a Singapore BCRS Reverse Vending Machine prints a paper receipt because the user lacks
 * an EZ-Link card or DBS PayLah! account, the current manual email process takes up to a month.
 * This feature replaces manual review with instant end-to-end AI automation:
 *
 * 1. Captures a receipt photo via mobile rear camera (`capture="environment"`), desktop/mobile
 *    photo upload, or a one-tap authentic Singapore BCRS thermal receipt sample generator.
 * 2. Sends the image to `/api/receipts/process` where server-side Gemini Vision (`gemini-4-hydrogen`)
 *    extracts receipt serial code, machine ID, location, date, PET bottle count, metal can count,
 *    and total SGD refund into a strict JSON schema.
 * 3. Runs automated verification (deposit arithmetic check, authenticity confidence, and client
 *    anti-duplicate serial registry) and credits the user's ReturnRight virtual wallet immediately
 *    with zero human intervention.
 *
 * Use Cases:
 * - Instant claim settlement for tourists and seniors holding paper BCRS receipts.
 * - Live hackathon demonstration of both successful auto-credit and duplicate-receipt blocking.
 */

import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  RefreshCw,
  ShieldCheck,
  Upload,
  Wallet,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext.tsx';
import { submitReceiptForAiClaim } from '../services/bcrsApiClient.ts';
import type { ReceiptClaimResult } from '../types/bcrs.ts';
import { formatSgd } from '../utils/currencyFormatter.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { generateSampleBcrsReceiptImage } from '../utils/sampleReceiptGenerator.ts';

interface ReceiptScannerViewProps {
  onClaimVerified: (
    claim: ReceiptClaimResult,
  ) => { ok: boolean; error?: string; creditedSgd: number };
  onOpenWallet: () => void;
}

type PipelineStage = 'idle' | 'reading' | 'verifying' | 'approved' | 'rejected' | 'error';

/**
 * Reads a browser `File` object into a base64 data URL and extracts the raw payload + MIME type.
 *
 * @param file - Image file chosen from camera or file picker.
 * @returns Promise resolving to the data URL, raw base64 string, and MIME type.
 */
function readImageFileAsBase64(
  file: File,
): Promise<{ dataUrl: string; base64: string; mimeType: string }> {
  logFunctionCall('readImageFileAsBase64', {
    fileName: file.name,
    fileSize: file.size,
    fileType: file.type,
  });

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      resolve({
        dataUrl,
        base64,
        mimeType: file.type || 'image/jpeg',
      });
    };
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Renders the AI Receipt Scanner workspace with camera/upload inputs, one-tap sample BCRS receipt
 * testing, transparent Gemini extraction breakdown, and instant wallet crediting.
 *
 * @param props - Wallet credit callback and navigation handler to Wallet tab.
 * @returns Responsive two-column scanner and verification result view.
 */
export function ReceiptScannerView({
  onClaimVerified,
  onOpenWallet,
}: ReceiptScannerViewProps) {
  const { t } = useLanguage();
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastPayload, setLastPayload] = useState<{ base64: string; mimeType: string } | null>(null);
  const [stage, setStage] = useState<PipelineStage>('idle');
  const [claimResult, setClaimResult] = useState<ReceiptClaimResult | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [creditedAmount, setCreditedAmount] = useState<number>(0);

  /**
   * Executes the full automated server-side Gemini Vision receipt claim pipeline and settles
   * the verified amount directly into the user's virtual wallet.
   *
   * @param base64 - Raw base64 image content.
   * @param mimeType - Image MIME type.
   * @param dataUrl - Preview data URL to display beside the verification summary.
   */
  const runAutomatedClaim = async (base64: string, mimeType: string, dataUrl: string) => {
    logFunctionCall('ReceiptScannerView.runAutomatedClaim', {
      mimeType,
      imageBase64: base64,
    });

    setPreviewUrl(dataUrl);
    setLastPayload({ base64, mimeType });
    setClaimResult(null);
    setStatusMessage(null);
    setCreditedAmount(0);
    setStage('reading');

    try {
      const result = await submitReceiptForAiClaim(base64, mimeType);
      setStage('verifying');
      setClaimResult(result);

      const settlement = onClaimVerified(result);
      if (settlement.ok) {
        setStage('approved');
        setCreditedAmount(settlement.creditedSgd);
        setStatusMessage(
          `Verified automatically and credited ${formatSgd(settlement.creditedSgd)} to your ReturnRight wallet.`,
        );
      } else {
        setStage('rejected');
        setStatusMessage(
          settlement.error || 'Receipt could not be auto-approved. Check details below.',
        );
      }
    } catch (error) {
      setStage('error');
      const message =
        error instanceof Error ? error.message : 'Unable to process receipt right now.';
      setStatusMessage(message);
    }
  };

  /**
   * Handles image selection from either the mobile camera capture or gallery/file upload input.
   *
   * @param event - File input change event.
   */
  const handleFileSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    logFunctionCall('ReceiptScannerView.handleFileSelection', {
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    });

    try {
      const { dataUrl, base64, mimeType } = await readImageFileAsBase64(file);
      await runAutomatedClaim(base64, mimeType, dataUrl);
    } catch (error) {
      setStage('error');
      setStatusMessage(
        error instanceof Error ? error.message : 'Unable to load the selected receipt photo.',
      );
    }
  };

  /**
   * Generates a realistic Singapore BCRS thermal receipt image and runs it through live Gemini OCR.
   */
  const handleTrySampleReceipt = async () => {
    logFunctionCall('ReceiptScannerView.handleTrySampleReceipt', {});
    const sample = generateSampleBcrsReceiptImage();
    await runAutomatedClaim(sample.base64, sample.mimeType, sample.dataUrl);
  };

  /**
   * Re-submits the exact same receipt image to demonstrate automated duplicate-claim prevention.
   */
  const handleTestDuplicateScan = async () => {
    logFunctionCall('ReceiptScannerView.handleTestDuplicateScan', {
      hasLastPayload: lastPayload !== null,
    });
    if (!lastPayload || !previewUrl) return;
    await runAutomatedClaim(lastPayload.base64, lastPayload.mimeType, previewUrl);
  };

  const isBusy = stage === 'reading' || stage === 'verifying';

  return (
    <div className="space-y-5">
      {/* Compact Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <h1 className="font-display text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">
          {t.scanner.title}
        </h1>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">{t.scanner.subtitle}</p>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column: Capture Controls & Receipt Preview */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <h2 className="font-display text-base font-bold text-slate-900">{t.scanner.step1}</h2>

          {/* Hidden File / Camera Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFileSelection}
            className="hidden"
          />
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileSelection}
            className="hidden"
          />

          {/* Primary Capture Actions */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                logFunctionCall('ReceiptScannerView.openCamera', {});
                cameraInputRef.current?.click();
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 whitespace-nowrap"
            >
              <Camera className="h-4 w-4" />
              <span>{t.scanner.scanCamera}</span>
            </button>

            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                logFunctionCall('ReceiptScannerView.openUpload', {});
                uploadInputRef.current?.click();
              }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
            >
              <Upload className="h-4 w-4 text-slate-600" />
              <span>{t.scanner.uploadPhoto}</span>
            </button>
          </div>

          {/* One-Tap Demo Sample BCRS Receipt Button */}
          <div className="mt-3 border-t border-slate-100 pt-3">
            <button
              type="button"
              disabled={isBusy}
              onClick={handleTrySampleReceipt}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-200/80 disabled:opacity-60"
            >
              <FileText className="h-4 w-4 shrink-0 text-emerald-700" />
              <span>{t.scanner.trySample}</span>
            </button>
          </div>

          {/* Receipt Preview Frame */}
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Captured Singapore BCRS paper receipt"
                referrerPolicy="no-referrer"
                className="mx-auto max-h-[340px] w-full object-contain p-3"
              />
            ) : (
              <div className="flex min-h-[180px] flex-col items-center justify-center px-4 py-6 text-center sm:min-h-[220px]">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-200/80 text-slate-600">
                  <Camera className="h-5 w-5" />
                </div>
                <p className="mt-2.5 text-sm font-medium text-slate-800">
                  {t.scanner.noReceiptYet}
                </p>
                <p className="mt-0.5 text-xs text-slate-500">{t.scanner.noReceiptHint}</p>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Automated AI Verification Pipeline & Audit Output */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-slate-900">{t.scanner.step2}</h2>
            <span className="text-xs font-medium text-slate-500">{t.scanner.instant}</span>
          </div>

          {/* 3-Step Automation Progress Strip */}
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              {
                num: '01',
                title: 'AI Vision OCR',
                desc: 'Reads voucher serial & counts',
                done: stage === 'verifying' || stage === 'approved' || stage === 'rejected',
                active: stage === 'reading',
              },
              {
                num: '02',
                title: 'Deposit Audit',
                desc: 'Checks S$0.10 math & duplicates',
                done: stage === 'approved' || stage === 'rejected',
                active: stage === 'verifying',
              },
              {
                num: '03',
                title: 'Wallet Credit',
                desc: 'Ready for kopitiam QR pay',
                done: stage === 'approved',
                active: false,
              },
            ].map((step) => (
              <div
                key={step.num}
                className={`rounded-xl border px-3.5 py-3 transition-colors ${
                  step.active
                    ? 'border-emerald-600 bg-emerald-50/70'
                    : step.done
                      ? 'border-emerald-200 bg-slate-50'
                      : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-slate-500">{step.num}</span>
                  {step.active && <RefreshCw className="h-3.5 w-3.5 animate-spin text-emerald-700" />}
                  {step.done && !step.active && (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  )}
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-900">{step.title}</p>
                <p className="mt-0.5 text-[11px] text-slate-500">{step.desc}</p>
              </div>
            ))}
          </div>

          {/* Processing Spinner */}
          {isBusy && (
            <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
              <RefreshCw className="h-5 w-5 shrink-0 animate-spin text-emerald-600" />
              <div>
                <p className="font-medium text-slate-900">
                  Reading receipt with Gemini AI & validating BCRS deposit math...
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Usually completes in 2 to 4 seconds with no manual email submission.
                </p>
              </div>
            </div>
          )}

          {/* Approval / Rejection / Error Banner */}
          {!isBusy && statusMessage && (
            <div
              className={`mt-5 rounded-xl border p-4 ${
                stage === 'approved'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-red-200 bg-red-50 text-red-950'
              }`}
            >
              <div className="flex items-start gap-3">
                {stage === 'approved' ? (
                  <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                ) : (
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {stage === 'approved'
                      ? t.scanner.approved
                      : stage === 'rejected'
                        ? t.scanner.blocked
                        : 'Processing Error'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed opacity-90">{statusMessage}</p>

                  {stage === 'approved' && (
                    <div className="mt-3 flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={onOpenWallet}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 whitespace-nowrap"
                      >
                        <Wallet className="h-4 w-4" />
                        <span>
                          {t.scanner.spendAtKopitiam} ({formatSgd(creditedAmount)})
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={handleTestDuplicateScan}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100/60 whitespace-nowrap"
                      >
                        <span>{t.scanner.testDuplicate}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Extracted Receipt Data Audit Table */}
          {claimResult && (
            <div className="mt-5 border-t border-slate-100 pt-5">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Extracted Receipt Fields
                </h3>
                <span className="font-mono text-xs tabular-nums text-slate-500">
                  Confidence {Math.round(claimResult.confidence * 100)}%
                </span>
              </div>

              <dl className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Receipt Serial Code</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {claimResult.receiptId || 'Not detected'}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">BCRS Machine ID</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {claimResult.machineId || 'Not detected'}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5 sm:col-span-2">
                  <dt className="text-[11px] font-medium text-slate-500">Machine Location & Date</dt>
                  <dd className="mt-0.5 text-sm font-medium text-slate-900">
                    {claimResult.machineLocation || 'Unknown location'}
                    {claimResult.receiptDate && (
                      <span className="ml-2 font-mono text-xs font-normal text-slate-500">
                        · {claimResult.receiptDate}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Returned Containers</dt>
                  <dd className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
                    {claimResult.plasticBottleCount} plastic · {claimResult.metalCanCount} cans (
                    {claimResult.verifiedContainerCount} total)
                  </dd>
                </div>
                <div className="rounded-xl bg-slate-50 px-3.5 py-2.5">
                  <dt className="text-[11px] font-medium text-slate-500">Verified Refund Amount</dt>
                  <dd className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700">
                    {formatSgd(claimResult.verifiedAmountSgd)}
                  </dd>
                </div>
              </dl>

              {claimResult.notes && (
                <p className="mt-3 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">Audit note:</span>{' '}
                  {claimResult.notes}
                </p>
              )}
            </div>
          )}

          {/* Concise Idle Tip */}
          {stage === 'idle' && (
            <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              {t.scanner.idleTip}
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
