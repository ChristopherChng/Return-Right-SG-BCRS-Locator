/**
 * @fileoverview Zero-Login Virtual Wallet State Hook (`localStorage` Persistence).
 *
 * This module manages the user's ReturnRight SG virtual deposit wallet without requiring Singpass,
 * bank-linking, EZ-Link, or DBS PayLah! registration—removing onboarding barriers for international
 * tourists and less tech-savvy seniors.
 *
 * Capabilities:
 * 1. Persists SGD deposit balance, selected tourist display currency, total recycled container
 *    count, chronological ledger, and claimed BCRS paper receipt serial registry in `localStorage`.
 * 2. Enforces client-side anti-duplicate receipt protection so a single printed paper BCRS voucher
 *    cannot be scanned and credited twice.
 * 3. Credits instant S$0.10-per-container deposits from either direct kiosk returns or automated
 *    Gemini AI receipt claims.
 * 4. Deducts instant SGD payments when spending credits at Singapore coffeeshops / hawker stalls
 *    via the SGQR payment workflow.
 *
 * Use Cases:
 * - Shared across the Locator view (direct kiosk return), AI Receipt Scanner view (automated claim
 *   credit), and Tourist Wallet view (currency conversion, SGQR payment, and ledger history).
 */

import { useCallback, useEffect, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  ReceiptClaimResult,
  SupportedCurrency,
  WalletState,
  WalletTransaction,
} from '../types/bcrs.ts';
import { logFunctionCall } from '../utils/logger.ts';

/**
 * Generates a unique local wallet identifier (`RR-SG-XXXXXX`) for QR voucher payloads.
 *
 * @returns Formatted ReturnRight SG wallet ID.
 */
function createWalletId(): string {
  logFunctionCall('createWalletId', {});
  const suffix = Math.floor(100000 + Math.random() * 900000);
  return `RR-SG-${suffix}`;
}

/**
 * Constructs the default seeded hackathon wallet state so first-time visitors immediately see
 * realistic transaction history and have ready funds to demo a kopitiam QR payment.
 *
 * @returns Initial `WalletState` object.
 */
function buildInitialWalletState(): WalletState {
  logFunctionCall('buildInitialWalletState', {});
  const now = Date.now();
  return {
    walletId: createWalletId(),
    balanceSgd: APP_CONFIG.wallet.initialDemoBalanceSgd,
    selectedCurrency: 'SGD',
    claimedReceiptIds: ['BCRS-2026-410982'],
    totalContainersRecycled: APP_CONFIG.wallet.initialContainersRecycled,
    transactions: [
      {
        id: 'tx-seed-1',
        type: 'receipt_claim',
        title: 'AI Receipt Claim · 313@somerset',
        subtitle: 'Receipt BCRS-2026-410982 · 10 containers auto-verified',
        amountSgd: 1.0,
        containerCount: 10,
        receiptId: 'BCRS-2026-410982',
        timestamp: new Date(now - 1000 * 60 * 95).toISOString(),
      },
      {
        id: 'tx-seed-2',
        type: 'direct_deposit',
        title: 'BCRS Machine Return · Chinatown Point',
        subtitle: '14 containers credited directly to wallet',
        amountSgd: 1.4,
        containerCount: 14,
        timestamp: new Date(now - 1000 * 60 * 320).toISOString(),
      },
    ],
  };
}

/**
 * Safely reads and validates persisted wallet state from `window.localStorage`.
 *
 * @returns Hydrated `WalletState` or a fresh seeded wallet if storage is empty/corrupt.
 */
function loadPersistedWallet(): WalletState {
  logFunctionCall('loadPersistedWallet', { storageKey: APP_CONFIG.wallet.storageKey });
  try {
    const raw = window.localStorage.getItem(APP_CONFIG.wallet.storageKey);
    if (!raw) {
      return buildInitialWalletState();
    }
    const parsed = JSON.parse(raw) as Partial<WalletState>;
    if (typeof parsed.balanceSgd !== 'number' || !Array.isArray(parsed.transactions)) {
      return buildInitialWalletState();
    }
    return {
      walletId: parsed.walletId || createWalletId(),
      balanceSgd: Number(parsed.balanceSgd.toFixed(2)),
      selectedCurrency: 'SGD',
      claimedReceiptIds: Array.isArray(parsed.claimedReceiptIds) ? parsed.claimedReceiptIds : [],
      totalContainersRecycled:
        typeof parsed.totalContainersRecycled === 'number'
          ? parsed.totalContainersRecycled
          : APP_CONFIG.wallet.initialContainersRecycled,
      transactions: parsed.transactions,
    };
  } catch {
    return buildInitialWalletState();
  }
}

export interface WalletStoreApi {
  wallet: WalletState;
  setSelectedCurrency: (currency: SupportedCurrency) => void;
  hasClaimedReceipt: (receiptId: string) => boolean;
  creditDirectDeposit: (
    machineName: string,
    plasticCount: number,
    metalCount: number,
  ) => { creditedSgd: number; totalContainers: number };
  creditAiReceiptClaim: (
    claim: ReceiptClaimResult,
  ) => { ok: boolean; error?: string; creditedSgd: number };
  payKopitiamStall: (
    stallName: string,
    itemLabel: string,
    amountSgd: number,
  ) => { ok: boolean; error?: string };
  hydrateFromCloud: (patch: Partial<WalletState>) => void;
  resetDemoWallet: () => void;
}

/**
 * React hook providing persistent virtual wallet operations for ReturnRight SG.
 *
 * @returns Current wallet state and mutation handlers for deposits, AI claims, and QR payments.
 */
export function useWalletStore(): WalletStoreApi {
  const [wallet, setWallet] = useState<WalletState>(() => loadPersistedWallet());

  useEffect(() => {
    try {
      window.localStorage.setItem(APP_CONFIG.wallet.storageKey, JSON.stringify(wallet));
    } catch {
      // Ignore storage quota exceptions in private browsing modes
    }
  }, [wallet]);

  /**
   * Updates the tourist's chosen home-currency conversion display.
   *
   * @param currency - ISO currency code to display alongside SGD.
   */
  const setSelectedCurrency = useCallback((currency: SupportedCurrency) => {
    logFunctionCall('useWalletStore.setSelectedCurrency', { currency });
    setWallet((prev) => ({ ...prev, selectedCurrency: currency }));
  }, []);

  /**
   * Checks whether a given BCRS receipt serial number has already been settled in this wallet.
   *
   * @param receiptId - Extracted BCRS paper receipt serial string.
   * @returns True if the receipt ID is already recorded as claimed.
   */
  const hasClaimedReceipt = useCallback(
    (receiptId: string): boolean => {
      logFunctionCall('useWalletStore.hasClaimedReceipt', { receiptId });
      const normalized = receiptId.trim().toUpperCase();
      return wallet.claimedReceiptIds.some((id) => id.trim().toUpperCase() === normalized);
    },
    [wallet.claimedReceiptIds],
  );

  /**
   * Credits a direct kiosk bottle/can deposit immediately to the user's virtual wallet.
   *
   * @param machineName - Human-readable BCRS machine name.
   * @param plasticCount - Number of PET plastic bottles returned.
   * @param metalCount - Number of metal cans returned.
   * @returns Summary of credited SGD amount and container count.
   */
  const creditDirectDeposit = useCallback(
    (machineName: string, plasticCount: number, metalCount: number) => {
      logFunctionCall('useWalletStore.creditDirectDeposit', {
        machineName,
        plasticCount,
        metalCount,
      });

      const totalContainers = Math.max(0, plasticCount) + Math.max(0, metalCount);
      const creditedSgd = Number(
        (totalContainers * APP_CONFIG.bcrs.depositPerContainerSgd).toFixed(2),
      );

      if (totalContainers > 0) {
        const tx: WalletTransaction = {
          id: `tx-dep-${Date.now()}`,
          type: 'direct_deposit',
          title: `BCRS Machine Return · ${machineName}`,
          subtitle: `${plasticCount} plastic, ${metalCount} cans credited instantly`,
          amountSgd: creditedSgd,
          containerCount: totalContainers,
          timestamp: new Date().toISOString(),
        };

        setWallet((prev) => ({
          ...prev,
          balanceSgd: Number((prev.balanceSgd + creditedSgd).toFixed(2)),
          totalContainersRecycled: prev.totalContainersRecycled + totalContainers,
          transactions: [tx, ...prev.transactions],
        }));
      }

      return { creditedSgd, totalContainers };
    },
    [],
  );

  /**
   * Settles an auto-approved Gemini AI paper receipt claim directly into the virtual wallet,
   * rejecting duplicate receipt serial numbers automatically.
   *
   * @param claim - Verified `ReceiptClaimResult` returned by the server AI processor.
   * @returns Outcome object indicating success or duplicate/invalid rejection reason.
   */
  const creditAiReceiptClaim = useCallback(
    (claim: ReceiptClaimResult): { ok: boolean; error?: string; creditedSgd: number } => {
      logFunctionCall('useWalletStore.creditAiReceiptClaim', {
        receiptId: claim.receiptId,
        autoApproved: claim.autoApproved,
        verifiedAmountSgd: claim.verifiedAmountSgd,
      });

      if (!claim.autoApproved) {
        return {
          ok: false,
          error: claim.rejectionReason || 'Receipt did not pass automated verification.',
          creditedSgd: 0,
        };
      }

      const normalizedSerial = claim.receiptId.trim().toUpperCase();
      if (wallet.claimedReceiptIds.some((id) => id.trim().toUpperCase() === normalizedSerial)) {
        return {
          ok: false,
          error: `Duplicate receipt blocked: voucher ${claim.receiptId} was already claimed.`,
          creditedSgd: 0,
        };
      }

      const creditedSgd = Number(claim.verifiedAmountSgd.toFixed(2));
      const tx: WalletTransaction = {
        id: `tx-ai-${Date.now()}`,
        type: 'receipt_claim',
        title: `AI Receipt Claim · ${claim.machineLocation || claim.machineId}`,
        subtitle: `Receipt ${claim.receiptId} · ${claim.verifiedContainerCount} containers auto-credited`,
        amountSgd: creditedSgd,
        containerCount: claim.verifiedContainerCount,
        receiptId: claim.receiptId,
        timestamp: new Date().toISOString(),
      };

      setWallet((prev) => ({
        ...prev,
        balanceSgd: Number((prev.balanceSgd + creditedSgd).toFixed(2)),
        totalContainersRecycled: prev.totalContainersRecycled + claim.verifiedContainerCount,
        claimedReceiptIds: [claim.receiptId, ...prev.claimedReceiptIds],
        transactions: [tx, ...prev.transactions],
      }));

      return { ok: true, creditedSgd };
    },
    [wallet.claimedReceiptIds],
  );

  /**
   * Deducts a coffeeshop/hawker stall QR payment from the user's virtual wallet balance.
   *
   * @param stallName - Name of the Singapore kopitiam or hawker stall.
   * @param itemLabel - Description of the food/drink item paid for.
   * @param amountSgd - Price in SGD to deduct.
   * @returns Result indicating whether the payment succeeded or failed due to low balance.
   */
  const payKopitiamStall = useCallback(
    (stallName: string, itemLabel: string, amountSgd: number): { ok: boolean; error?: string } => {
      logFunctionCall('useWalletStore.payKopitiamStall', {
        stallName,
        itemLabel,
        amountSgd,
      });

      const safeAmount = Number(amountSgd.toFixed(2));
      if (safeAmount <= 0) {
        return { ok: false, error: 'Payment amount must be greater than S$0.00.' };
      }
      if (safeAmount > wallet.balanceSgd) {
        return {
          ok: false,
          error: `Insufficient wallet balance (S$${wallet.balanceSgd.toFixed(2)} available). Return more bottles or scan a receipt first.`,
        };
      }

      const tx: WalletTransaction = {
        id: `tx-pay-${Date.now()}`,
        type: 'kopitiam_payment',
        title: stallName,
        subtitle: `${itemLabel} · Paid via ReturnRight SGQR`,
        amountSgd: -safeAmount,
        merchantName: stallName,
        timestamp: new Date().toISOString(),
      };

      setWallet((prev) => ({
        ...prev,
        balanceSgd: Number(Math.max(0, prev.balanceSgd - safeAmount).toFixed(2)),
        transactions: [tx, ...prev.transactions],
      }));

      return { ok: true };
    },
    [wallet.balanceSgd],
  );

  /**
   * Hydrates wallet state from Cloud Firestore after Google Sign-In while keeping local ledger entries.
   *
   * @param patch - Partial cloud-persisted wallet values.
   */
  const hydrateFromCloud = useCallback((patch: Partial<WalletState>) => {
    logFunctionCall('useWalletStore.hydrateFromCloud', {
      balanceSgd: patch.balanceSgd,
      totalContainersRecycled: patch.totalContainersRecycled,
    });
    setWallet((prev) => ({
      ...prev,
      walletId: patch.walletId ?? prev.walletId,
      balanceSgd: typeof patch.balanceSgd === 'number' ? patch.balanceSgd : prev.balanceSgd,
      selectedCurrency: 'SGD',
      totalContainersRecycled:
        typeof patch.totalContainersRecycled === 'number'
          ? patch.totalContainersRecycled
          : prev.totalContainersRecycled,
      claimedReceiptIds: Array.isArray(patch.claimedReceiptIds)
        ? patch.claimedReceiptIds
        : prev.claimedReceiptIds,
    }));
  }, []);

  /**
   * Restores the demo wallet back to its clean initial seeded state for repeated hackathon pitches.
   */
  const resetDemoWallet = useCallback(() => {
    logFunctionCall('useWalletStore.resetDemoWallet', {});
    setWallet(buildInitialWalletState());
  }, []);

  return {
    wallet,
    setSelectedCurrency,
    hasClaimedReceipt,
    creditDirectDeposit,
    creditAiReceiptClaim,
    payKopitiamStall,
    hydrateFromCloud,
    resetDemoWallet,
  };
}
