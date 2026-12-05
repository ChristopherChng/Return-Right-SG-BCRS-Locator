/**
 * @fileoverview Authentic Singapore BCRS Paper Thermal Receipt Sample Generator.
 *
 * This module renders realistic Singapore "Return Right" BCRS printed paper receipts onto an
 * offscreen HTML5 canvas and exports them as real `image/png` data URLs. Because every generated
 * sample receipt is a genuine image file, submitting it exercises the full server-side Gemini
 * multimodal vision OCR pipeline end-to-end during hackathon demonstrations.
 *
 * Use Cases:
 * - Allowing hackathon judges and first-time testers to click "Generate Sample BCRS Receipt"
 *   without needing to hold a physical Singapore RVM thermal receipt up to their webcam.
 * - Testing unique serial codes (instant auto-approval & wallet credit) as well as re-scanning
 *   the same receipt image to verify automated anti-duplicate fraud protection.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import { logFunctionCall } from './logger.ts';

export interface SampleReceiptOutput {
  dataUrl: string;
  base64: string;
  mimeType: string;
  serialCode: string;
  machineCode: string;
  plasticCount: number;
  canCount: number;
  expectedSgd: number;
}

const SAMPLE_LOCATIONS = [
  { machineCode: 'RVM-SG-ORC-01', location: 'FairPrice Finest, 313@somerset #B3-10' },
  { machineCode: 'RVM-SG-CTN-04', location: 'Chinatown Point Atrium #B1-02' },
  { machineCode: 'RVM-SG-TMP-02', location: 'Our Tampines Hub Community Plaza #01-18' },
  { machineCode: 'RVM-SG-BGS-03', location: 'Bugis Junction Malay Street Entrance #01-05' },
];

/**
 * Generates a realistic Singapore BCRS thermal paper receipt image on an HTML5 canvas
 * so users can test live Gemini AI multimodal OCR and automated claim settlement.
 *
 * @param customSerial - Optional fixed serial number (useful for testing duplicate detection).
 * @returns PNG data URL, raw base64 payload, and expected ground-truth receipt metadata.
 */
export function generateSampleBcrsReceiptImage(customSerial?: string): SampleReceiptOutput {
  logFunctionCall('generateSampleBcrsReceiptImage', { customSerial: customSerial ?? 'random' });

  const loc = SAMPLE_LOCATIONS[Math.floor(Math.random() * SAMPLE_LOCATIONS.length)];
  const plasticCount = Math.floor(Math.random() * 6) + 3; // 3–8 plastic bottles
  const canCount = Math.floor(Math.random() * 5) + 2; // 2–6 aluminum cans
  const totalCount = plasticCount + canCount;
  const expectedSgd = Number((totalCount * APP_CONFIG.bcrs.depositPerContainerSgd).toFixed(2));
  const serialCode =
    customSerial ??
    `BCRS-2026-${Math.floor(100000 + Math.random() * 900000)}`;

  const now = new Date();
  const formattedDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')} SGT`;

  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 760;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Thermal paper background with subtle desk margin
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#fafaf7';
    ctx.fillRect(40, 30, 480, 700);

    // Subtle paper edge border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 30, 480, 700);

    // Receipt header
    ctx.fillStyle = '#0f172a';
    ctx.textAlign = 'center';
    ctx.font = 'bold 26px monospace';
    ctx.fillText('RETURN RIGHT SINGAPORE', 280, 92);

    ctx.font = '16px monospace';
    ctx.fillText('BEVERAGE CONTAINER RETURN SCHEME', 280, 120);
    ctx.fillText('BCRS LTD · DEPOSIT REFUND VOUCHER', 280, 144);

    ctx.font = '15px monospace';
    ctx.fillText('----------------------------------------', 280, 174);

    // Machine & Receipt Metadata
    ctx.textAlign = 'left';
    ctx.font = '16px monospace';
    ctx.fillText(`RECEIPT NO : ${serialCode}`, 72, 212);
    ctx.fillText(`MACHINE ID : ${loc.machineCode}`, 72, 240);
    ctx.fillText(`DATE/TIME  : ${formattedDate}`, 72, 268);
    ctx.fillText(`LOCATION   : ${loc.location.slice(0, 29)}`, 72, 296);
    if (loc.location.length > 29) {
      ctx.fillText(`             ${loc.location.slice(29)}`, 72, 320);
    }

    ctx.textAlign = 'center';
    ctx.fillText('----------------------------------------', 280, 354);

    // Container Line Items
    ctx.textAlign = 'left';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('ITEM                     QTY     AMOUNT', 72, 390);

    ctx.font = '17px monospace';
    const plasticAmt = (plasticCount * 0.1).toFixed(2);
    const canAmt = (canCount * 0.1).toFixed(2);
    ctx.fillText(
      `PET Plastic Bottle (10c) ${String(plasticCount).padStart(3, ' ')}    S$${plasticAmt.padStart(5, ' ')}`,
      72,
      426,
    );
    ctx.fillText(
      `Metal Beverage Can (10c) ${String(canCount).padStart(3, ' ')}    S$${canAmt.padStart(5, ' ')}`,
      72,
      458,
    );

    ctx.textAlign = 'center';
    ctx.fillText('========================================', 280, 496);

    ctx.textAlign = 'left';
    ctx.font = 'bold 22px monospace';
    ctx.fillText(`TOTAL CONTAINERS : ${totalCount}`, 72, 534);
    ctx.fillText(`TOTAL REFUND     : S$${expectedSgd.toFixed(2)}`, 72, 568);

    ctx.font = '14px monospace';
    ctx.fillStyle = '#334155';
    ctx.fillText('PAYMENT STATUS: UNCLAIMED (NO EZ-LINK/PAYLAH)', 72, 606);
    ctx.fillText('SCAN IN RETURNRIGHT APP FOR INSTANT CREDIT', 72, 628);

    // Simulated crisp thermal barcode
    ctx.fillStyle = '#0f172a';
    let barX = 95;
    for (let i = 0; i < 62; i++) {
      const barWidth = (i * 7 + serialCode.charCodeAt(i % serialCode.length)) % 3 === 0 ? 4 : 2;
      if (i % 2 === 0) {
        ctx.fillRect(barX, 648, barWidth, 44);
      }
      barX += barWidth + 2;
      if (barX > 460) break;
    }

    ctx.textAlign = 'center';
    ctx.font = '13px monospace';
    ctx.fillText(`*${serialCode}*`, 280, 710);
  }

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] ?? '';

  return {
    dataUrl,
    base64,
    mimeType: 'image/png',
    serialCode,
    machineCode: loc.machineCode,
    plasticCount,
    canCount,
    expectedSgd,
  };
}
