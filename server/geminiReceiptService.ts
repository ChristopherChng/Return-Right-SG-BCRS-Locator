/**
 * @fileoverview Server-Side Gemini AI Multimodal Receipt Claim Automation Service.
 *
 * This module eliminates Singapore's 30-day manual email claim bottleneck for BCRS paper receipts.
 * When a tourist or senior receives a printed thermal voucher from an RVM (because they lack
 * EZ-Link or DBS PayLah!), they scan the receipt in ReturnRight SG and this service:
 *
 * 1. Calls Google's Gemini API (`gemini-4-hydrogen` via `@google/genai`) strictly on the server
 *    side using `process.env.GEMINI_API_KEY` and `User-Agent: 'aistudio-build'`.
 * 2. Enforces a strict `responseSchema` (`Type.OBJECT`) to extract the receipt serial number,
 *    machine ID, site address, timestamp, plastic bottle count, metal can count, stated SGD refund,
 *    and authenticity confidence.
 * 3. Logs every GenAI request and response (model, prompt, config, and output) via `logGenAiCall`
 *    while stripping raw base64 `inlineData`.
 * 4. Runs deterministic automated claim verification (checking S$0.10-per-container deposit math,
 *    confidence threshold, and max single-receipt bounds) to auto-approve instant wallet credits
 *    without human intervention.
 *
 * Use Cases:
 * - Serving `POST /api/receipts/process` from camera captures, photo uploads, or sample receipts.
 */

import { GoogleGenAI, Type } from '@google/genai';
import { APP_CONFIG } from '../src/config/appConfig.ts';
import type { ReceiptClaimExtraction, ReceiptClaimResult } from '../src/types/bcrs.ts';
import { logFunctionCall, logGenAiCall } from '../src/utils/logger.ts';

let cachedClient: GoogleGenAI | null = null;

/**
 * Lazily initializes and returns the shared server-side GoogleGenAI SDK client with the required
 * `aistudio-build` telemetry User-Agent header.
 *
 * @returns Initialized `GoogleGenAI` client instance.
 */
function getGeminiClient(): GoogleGenAI {
  logFunctionCall('getGeminiClient', { hasCachedClient: cachedClient !== null });
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Please check Settings > Secrets.',
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': APP_CONFIG.genai.userAgent,
        },
      },
    });
  }
  return cachedClient;
}

/**
 * Builds the structured system instruction and extraction prompt for Singapore BCRS paper receipts.
 *
 * @returns Text prompt instructing Gemini to extract structured BCRS receipt fields.
 */
function buildReceiptExtractionPrompt(): string {
  logFunctionCall('buildReceiptExtractionPrompt', {});
  return [
    'Analyze this photograph of a printed receipt and determine whether it is a valid Singapore',
    'Beverage Container Return Scheme (BCRS / Return Right) Reverse Vending Machine deposit receipt.',
    'Extract the receipt serial/voucher number, machine ID, machine location, receipt date/time,',
    'count of plastic bottles returned, count of metal/aluminum cans returned, and the total SGD',
    'deposit refund printed on the receipt.',
    'In Singapore, each eligible beverage container carries a S$0.10 deposit.',
    'If the image is NOT a BCRS or beverage container return receipt (e.g., blank, random object,',
    'unrelated grocery receipt without container deposit refund), set isBcrsReceipt to false and',
    'explain clearly in notes.',
  ].join(' ');
}

/**
 * Performs deterministic server-side audit rules on Gemini's structured receipt extraction to
 * decide whether the refund can be auto-approved immediately without human review.
 *
 * @param extracted - Structured receipt fields returned by Gemini Vision.
 * @returns Verified `ReceiptClaimResult` ready for instant wallet crediting or clear rejection.
 */
export function verifyExtractedReceiptClaim(
  extracted: ReceiptClaimExtraction,
): ReceiptClaimResult {
  logFunctionCall('verifyExtractedReceiptClaim', {
    isBcrsReceipt: extracted.isBcrsReceipt,
    receiptId: extracted.receiptId,
    plasticBottleCount: extracted.plasticBottleCount,
    metalCanCount: extracted.metalCanCount,
    extractedTotalSgd: extracted.extractedTotalSgd,
    confidence: extracted.confidence,
  });

  const safePlastic = Math.max(0, Math.round(extracted.plasticBottleCount || 0));
  const safeMetal = Math.max(0, Math.round(extracted.metalCanCount || 0));
  const verifiedContainerCount = safePlastic + safeMetal;
  const computedSgd = Number(
    (verifiedContainerCount * APP_CONFIG.bcrs.depositPerContainerSgd).toFixed(2),
  );
  const statedSgd = Number((extracted.extractedTotalSgd || 0).toFixed(2));

  // If container counts were unreadable but total SGD is a clean multiple of S$0.10
  const effectiveContainers =
    verifiedContainerCount > 0
      ? verifiedContainerCount
      : Math.round(statedSgd / APP_CONFIG.bcrs.depositPerContainerSgd);
  const verifiedAmountSgd =
    verifiedContainerCount > 0 ? computedSgd : statedSgd;

  const mathMatchesReceipt =
    verifiedContainerCount === 0
      ? statedSgd > 0
      : Math.abs(computedSgd - statedSgd) <= APP_CONFIG.genai.mathToleranceSgd;

  let autoApproved = true;
  let rejectionReason: string | null = null;

  if (!extracted.isBcrsReceipt) {
    autoApproved = false;
    rejectionReason =
      extracted.notes ||
      'This image does not appear to be a valid Singapore BCRS deposit receipt.';
  } else if (!extracted.receiptId || extracted.receiptId.trim().length < 4) {
    autoApproved = false;
    rejectionReason = 'Could not read a valid BCRS receipt serial number. Please retake a sharper photo.';
  } else if (verifiedAmountSgd <= 0 || effectiveContainers <= 0) {
    autoApproved = false;
    rejectionReason = 'No eligible returned bottles or deposit amount were detected on the receipt.';
  } else if (verifiedAmountSgd > APP_CONFIG.genai.maxSingleReceiptAmountSgd) {
    autoApproved = false;
    rejectionReason = `Single receipt exceeds automated S$${APP_CONFIG.genai.maxSingleReceiptAmountSgd.toFixed(2)} instant claim limit.`;
  } else if (extracted.confidence < APP_CONFIG.genai.minAutoApproveConfidence) {
    autoApproved = false;
    rejectionReason = 'Receipt image quality is too low for automated settlement. Please retake in better light.';
  } else if (!mathMatchesReceipt) {
    autoApproved = false;
    rejectionReason = `Printed refund (S$${statedSgd.toFixed(2)}) does not match container deposit math (${verifiedContainerCount} × S$0.10 = S$${computedSgd.toFixed(2)}).`;
  }

  return {
    ...extracted,
    plasticBottleCount: safePlastic,
    metalCanCount: safeMetal,
    extractedTotalSgd: statedSgd,
    verifiedContainerCount: effectiveContainers,
    verifiedAmountSgd,
    mathMatchesReceipt,
    autoApproved,
    rejectionReason,
    processedAt: new Date().toISOString(),
    modelUsed: APP_CONFIG.genai.receiptOcrModel,
  };
}

/**
 * Processes an uploaded or camera-captured BCRS paper receipt image using server-side Gemini
 * multimodal structured extraction and automated verification.
 *
 * @param imageBase64 - Raw base64-encoded image string (without `data:...;base64,` prefix).
 * @param mimeType - IANA MIME type of the receipt image (e.g., `image/png`, `image/jpeg`).
 * @returns Fully audited `ReceiptClaimResult` ready to credit the user's virtual wallet.
 */
export async function processBcrsReceiptWithAi(
  imageBase64: string,
  mimeType: string,
): Promise<ReceiptClaimResult> {
  logFunctionCall('processBcrsReceiptWithAi', {
    mimeType,
    imageBase64,
  });

  const ai = getGeminiClient();
  const promptText = buildReceiptExtractionPrompt();
  const model = APP_CONFIG.genai.receiptOcrModel;

  const requestConfig = {
    systemInstruction:
      'You are an automated Singapore BCRS (Beverage Container Return Scheme) receipt verification agent. Return strictly accurate JSON matching the schema.',
    responseMimeType: 'application/json',
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        isBcrsReceipt: {
          type: Type.BOOLEAN,
          description: 'True if the image is a Singapore BCRS / Return Right bottle deposit receipt.',
        },
        receiptId: {
          type: Type.STRING,
          description: 'Receipt serial or voucher code printed on the slip.',
        },
        machineId: {
          type: Type.STRING,
          description: 'Reverse Vending Machine identifier code (e.g. RVM-SG-ORC-01).',
        },
        machineLocation: {
          type: Type.STRING,
          description: 'Supermarket or community location name printed on the receipt.',
        },
        receiptDate: {
          type: Type.STRING,
          description: 'Date and time printed on the receipt.',
        },
        plasticBottleCount: {
          type: Type.INTEGER,
          description: 'Number of PET plastic bottles returned.',
        },
        metalCanCount: {
          type: Type.INTEGER,
          description: 'Number of aluminum or metal beverage cans returned.',
        },
        extractedTotalSgd: {
          type: Type.NUMBER,
          description: 'Total refund amount in SGD printed on the receipt.',
        },
        confidence: {
          type: Type.NUMBER,
          description: 'Confidence score from 0.0 to 1.0 reflecting readability and authenticity.',
        },
        notes: {
          type: Type.STRING,
          description: 'Brief plain-English verification note.',
        },
      },
      required: [
        'isBcrsReceipt',
        'receiptId',
        'machineId',
        'machineLocation',
        'receiptDate',
        'plasticBottleCount',
        'metalCanCount',
        'extractedTotalSgd',
        'confidence',
        'notes',
      ],
    },
  };

  const contents = {
    parts: [
      {
        inlineData: {
          mimeType,
          data: imageBase64,
        },
      },
      {
        text: promptText,
      },
    ],
  };

  const startedAt = Date.now();
  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: requestConfig,
    });

    const rawText = (response.text ?? '').trim();
    logGenAiCall({
      model,
      prompt: contents,
      config: requestConfig,
      output: rawText,
      durationMs: Date.now() - startedAt,
    });

    if (!rawText) {
      throw new Error('Gemini returned an empty response while reading the receipt.');
    }

    const parsed = JSON.parse(rawText) as ReceiptClaimExtraction;
    return verifyExtractedReceiptClaim(parsed);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logGenAiCall({
      model,
      prompt: contents,
      config: requestConfig,
      error: message,
      durationMs: Date.now() - startedAt,
    });
    throw error;
  }
}
