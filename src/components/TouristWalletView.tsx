/**
 * @fileoverview Virtual Deposit Wallet & Kopitiam SGQR Payment View.
 *
 * Designed for Singapore residents, seniors, kids, and visitors who do not hold an
 * EZ-Link card or DBS PayLah! account. Features include:
 *
 * 1. Instant Singapore Dollar (SGD) deposit balance showing accumulated S$0.10 bottle refunds.
 * 2. Scannable high-contrast Kopitiam / Hawker SGQR Payment Display (`QRCodeSVG`) encoding a
 *    time-limited ReturnRight SG payment voucher token that coffeeshop food/drink stalls can scan.
 * 3. Interactive **Pay a Coffeeshop Stall** simulator with popular Singapore kopitiam items
 *    (Kopi O, Teh Peng, Kaya Toast, Sugarcane Juice) plus custom stall price entry to demonstrate
 *    real-time balance deduction.
 * 4. Complete chronological transaction ledger showing direct RVM deposits, AI receipt claims,
 *    and coffeeshop QR payments.
 *
 * Use Cases:
 * - Spending accumulated S$0.10 BCRS bottle refunds seamlessly at neighbourhood coffeeshops.
 * - Tracking total bottles & cans recycled and deposit refunds in Singapore Dollars (S$).
 */

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Coffee,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Store,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type { WalletState } from '../types/bcrs.ts';
import { formatSgd } from '../utils/currencyFormatter.ts';
import { logFunctionCall } from '../utils/logger.ts';

interface TouristWalletViewProps {
  wallet: WalletState;
  onPayStall: (
    stallName: string,
    itemLabel: string,
    amountSgd: number,
  ) => { ok: boolean; error?: string };
  onResetDemoWallet: () => void;
  onNavigateToScanner: () => void;
}

/**
 * Formats an ISO timestamp into a concise Singapore-friendly date/time string.
 *
 * @param iso - ISO-8601 timestamp string.
 * @returns Readable date/time label.
 */
function formatLedgerTimestamp(iso: string): string {
  logFunctionCall('formatLedgerTimestamp', { iso });
  try {
    return new Date(iso).toLocaleString('en-SG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

/**
 * Renders the complete Tourist Virtual Wallet, Kopitiam SGQR Payment card, live stall payment
 * simulator, and chronological deposit/spending ledger.
 *
 * @param props - Persistent wallet state and interactive wallet/navigation handlers.
 * @returns Responsive two-column civic wallet layout.
 */
export function TouristWalletView({
  wallet,
  onPayStall,
  onResetDemoWallet,
  onNavigateToScanner,
}: TouristWalletViewProps) {
  const { t } = useLanguage();
  const [qrNonce, setQrNonce] = useState<number>(() => Math.floor(100000 + Math.random() * 900000));
  const [secondsLeft, setSecondsLeft] = useState<number>(APP_CONFIG.wallet.qrValiditySeconds);
  const [customStallName, setCustomStallName] = useState('Maxwell Kopi & Drinks #01-19');
  const [customAmount, setCustomAmount] = useState('1.50');
  const [paymentFeedback, setPaymentFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setQrNonce(Math.floor(100000 + Math.random() * 900000));
          return APP_CONFIG.wallet.qrValiditySeconds;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const qrPayload = useMemo(() => {
    return JSON.stringify({
      scheme: APP_CONFIG.wallet.sgqrMerchantPrefix,
      walletId: wallet.walletId,
      availableSgd: wallet.balanceSgd.toFixed(2),
      token: `RR-${qrNonce}`,
      currency: 'SGD',
    });
  }, [wallet.walletId, wallet.balanceSgd, qrNonce]);

  const countdownLabel = `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`;

  /**
   * Generates a fresh dynamic QR payment token and resets the 5-minute validity window.
   */
  const handleRefreshQr = () => {
    logFunctionCall('TouristWalletView.handleRefreshQr', { walletId: wallet.walletId });
    setQrNonce(Math.floor(100000 + Math.random() * 900000));
    setSecondsLeft(APP_CONFIG.wallet.qrValiditySeconds);
  };

  /**
   * Executes a simulated kopitiam stall QR scan payment and shows immediate feedback.
   *
   * @param stallName - Name of the hawker/coffeeshop stall.
   * @param itemLabel - Ordered item label.
   * @param priceSgd - Price in SGD.
   */
  const handleExecuteStallPayment = (stallName: string, itemLabel: string, priceSgd: number) => {
    logFunctionCall('TouristWalletView.handleExecuteStallPayment', {
      stallName,
      itemLabel,
      priceSgd,
    });
    const outcome = onPayStall(stallName, itemLabel, priceSgd);
    if (outcome.ok) {
      setPaymentFeedback({
        type: 'success',
        message: `Paid ${formatSgd(priceSgd)} to ${stallName} (${itemLabel}) via ReturnRight SGQR.`,
      });
      handleRefreshQr();
    } else {
      setPaymentFeedback({
        type: 'error',
        message: outcome.error || 'Payment could not be completed.',
      });
    }
  };

  /**
   * Handles custom coffeeshop stall payment form submission.
   *
   * @param event - Form submit event.
   */
  const handleCustomPaymentSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(customAmount);
    logFunctionCall('TouristWalletView.handleCustomPaymentSubmit', {
      customStallName,
      parsedAmount: parsed,
    });
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setPaymentFeedback({
        type: 'error',
        message: 'Enter a valid SGD payment amount greater than 0.00.',
      });
      return;
    }
    handleExecuteStallPayment(
      customStallName.trim() || 'Neighbourhood Kopitiam Stall',
      'Custom QR Payment',
      parsed,
    );
  };

  return (
    <div className="space-y-5">
      {/* Top Wallet Balance Card (Singapore Dollars) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className="font-semibold text-emerald-700">{t.wallet.depositWallet}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{wallet.walletId}</span>
            </div>

            <div className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h1 className="font-mono text-3xl font-bold tracking-tight tabular-nums text-slate-900 sm:text-5xl">
                {formatSgd(wallet.balanceSgd)}
              </h1>
            </div>

            <p className="mt-1.5 text-xs text-slate-500">
              <span className="font-mono font-semibold tabular-nums text-slate-800">
                {wallet.totalContainersRecycled}
              </span>{' '}
              {t.wallet.recycledSuffix}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={onNavigateToScanner}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
            >
              <ScanLine className="h-4 w-4 shrink-0" />
              <span>{t.wallet.scanReceipt}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                logFunctionCall('TouristWalletView.onResetDemoWallet', {});
                setPaymentFeedback(null);
                onResetDemoWallet();
              }}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" />
              <span>{t.wallet.resetDemo}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Main 2-Column Split: Kopitiam Payment QR + Stall Simulator / Activity Ledger */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
        {/* Left Column (5 cols): High-Contrast Kopitiam SGQR Payment Display */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              {t.wallet.kopitiamQr}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{t.wallet.kopitiamQrHint}</p>
          </div>

          <div className="mt-4 flex flex-col items-center rounded-2xl border border-slate-200 bg-slate-50 px-4 py-5 sm:px-5 sm:py-6">
            <div className="rounded-2xl bg-white p-3.5 shadow-xs sm:p-4">
              <QRCodeSVG
                value={qrPayload}
                size={196}
                level="M"
                bgColor="#ffffff"
                fgColor="#0f172a"
                aria-label="ReturnRight SG Kopitiam Payment QR Code"
              />
            </div>

            <div className="mt-3.5 text-center">
              <p className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                RR-{qrNonce} · {countdownLabel}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRefreshQr}
              className="mt-3.5 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t.wallet.refreshQr}</span>
            </button>
          </div>
        </section>

        {/* Right Column (7 cols): Interactive Stall Payment Simulator + Transaction Ledger */}
        <div className="space-y-5 lg:col-span-7">
          {/* Coffeeshop Stall Payment Demo */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Coffee className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  {t.wallet.quickStallPay}
                </h2>
              </div>
              <span className="text-xs text-slate-500">{t.wallet.tapToPay}</span>
            </div>

            {paymentFeedback && (
              <div
                className={`mt-3 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                  paymentFeedback.type === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {paymentFeedback.message}
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {APP_CONFIG.kopitiamDemoItems.map((item) => {
                const canAfford = wallet.balanceSgd >= item.priceSgd;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      handleExecuteStallPayment(item.stallName, item.itemName, item.priceSgd)
                    }
                    className={`flex min-h-[68px] items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                      canAfford
                        ? 'border-slate-200 bg-white hover:border-emerald-600 hover:bg-emerald-50/40'
                        : 'border-slate-200 bg-slate-50 opacity-70 hover:bg-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">
                        {item.itemName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {item.stallName} · {item.hawkerCentre}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-mono text-sm font-bold tabular-nums text-slate-900">
                        {formatSgd(item.priceSgd)}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Custom Stall Payment Form */}
            <form
              onSubmit={handleCustomPaymentSubmit}
              className="mt-4 flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-end"
            >
              <div className="flex-1">
                <label
                  htmlFor="custom-stall-name"
                  className="block text-xs font-medium text-slate-600"
                >
                  {t.wallet.stallName}
                </label>
                <div className="relative mt-1">
                  <Store
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="custom-stall-name"
                    type="text"
                    value={customStallName}
                    onChange={(e) => setCustomStallName(e.target.value)}
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="w-full sm:w-32">
                <label
                  htmlFor="custom-stall-amount"
                  className="block text-xs font-medium text-slate-600"
                >
                  {t.wallet.amountSgd}
                </label>
                <input
                  id="custom-stall-amount"
                  type="number"
                  step="0.10"
                  min="0.10"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 font-mono text-sm tabular-nums text-slate-900 focus:border-emerald-600 focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap"
              >
                {t.wallet.payStall}
              </button>
            </form>
          </section>

          {/* Chronological Wallet Activity Ledger */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-slate-900">
                {t.wallet.recentActivity}
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {wallet.transactions.length} {t.wallet.records}
              </span>
            </div>

            {wallet.transactions.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">{t.wallet.noTransactions}</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {wallet.transactions.map((tx) => {
                  const isCredit = tx.amountSgd >= 0;
                  const absAmount = Math.abs(tx.amountSgd);
                  return (
                    <li key={tx.id} className="flex items-center justify-between gap-3 py-3.5">
                      <div className="flex min-w-0 items-start gap-3">
                        <div
                          className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                            isCredit
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {isCredit ? (
                            <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {tx.title}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-slate-500">{tx.subtitle}</p>
                          <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                            {formatLedgerTimestamp(tx.timestamp)}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <div
                          className={`font-mono text-sm font-bold tabular-nums ${
                            isCredit ? 'text-emerald-700' : 'text-slate-900'
                          }`}
                        >
                          {isCredit ? '+' : '-'}
                          {formatSgd(absAmount)}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
