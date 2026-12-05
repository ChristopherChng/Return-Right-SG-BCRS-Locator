/**
 * @fileoverview Frontend HTTP Client for ReturnRight SG Backend APIs.
 *
 * This module encapsulates all client-to-server `fetch` requests against `/api/*` endpoints so
 * UI components never contain raw URL strings or direct SDK calls (ensuring `GEMINI_API_KEY`
 * stays strictly server-side).
 *
 * Use Cases:
 * - Loading and refreshing island-wide Singapore BCRS machine telemetry and remaining capacities.
 * - Submitting simulated kiosk deposits to keep machine fill levels in sync.
 * - Sending base64 receipt images to `/api/receipts/process` for automated Gemini OCR settlement.
 */

import type {
  BcrsFeedResponse,
  BcrsMachine,
  ReceiptClaimResult,
} from '../types/bcrs.ts';
import { logFunctionCall } from '../utils/logger.ts';

/**
 * Fetches Singapore BCRS reverse vending machines and live capacity estimates from the backend proxy.
 *
 * @param forceRefresh - When true, asks the server to bypass its short cache and re-check upstream.
 * @returns Full BCRS machine feed response including source status and totals.
 */
export async function fetchBcrsMachines(forceRefresh = false): Promise<BcrsFeedResponse> {
  logFunctionCall('fetchBcrsMachines', { forceRefresh });
  const query = forceRefresh ? '?forceRefresh=true' : '';
  const response = await fetch(`/api/bcrs/machines${query}`);
  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `Failed to load BCRS machines (${response.status}).`);
  }
  return (await response.json()) as BcrsFeedResponse;
}

/**
 * Submits a direct bottle/can return at a specific BCRS machine to update remaining bin capacity.
 *
 * @param machineId - Target BCRS machine ID.
 * @param plasticCount - Number of plastic bottles deposited.
 * @param metalCount - Number of metal cans deposited.
 * @returns Updated machine telemetry snapshot.
 */
export async function submitMachineDeposit(
  machineId: string,
  plasticCount: number,
  metalCount: number,
): Promise<BcrsMachine> {
  logFunctionCall('submitMachineDeposit', { machineId, plasticCount, metalCount });
  const response = await fetch(`/api/bcrs/machines/${encodeURIComponent(machineId)}/deposit`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plasticCount, metalCount }),
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errPayload.error || `Failed to record deposit (${response.status}).`);
  }

  const data = (await response.json()) as { machine: BcrsMachine };
  return data.machine;
}

/**
 * Sends a captured or uploaded BCRS paper receipt photo to the backend Gemini AI claim processor.
 *
 * @param imageBase64 - Base64-encoded image string (or full data URL).
 * @param mimeType - Image MIME type (e.g., `image/jpeg`, `image/png`).
 * @returns Automated verification result with extracted receipt data and auto-approval decision.
 */
export async function submitReceiptForAiClaim(
  imageBase64: string,
  mimeType: string,
): Promise<ReceiptClaimResult> {
  logFunctionCall('submitReceiptForAiClaim', { mimeType, imageBase64 });
  const response = await fetch('/api/receipts/process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageBase64, mimeType }),
  });

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(
      errPayload.error || `AI receipt processing failed with status ${response.status}.`,
    );
  }

  return (await response.json()) as ReceiptClaimResult;
}
