/**
 * @fileoverview Tourist-Friendly Currency Conversion & Formatting Utility.
 *
 * This module converts Singapore Dollar (SGD) BCRS container deposit refunds into major visitor
 * currencies (USD, MYR, EUR, JPY, AUD, GBP, CNY) using the centralized reference rates defined
 * in `APP_CONFIG.currencies`.
 *
 * Use Cases:
 * - Displaying a tourist's ReturnRight SG wallet balance in both native SGD and their chosen
 *   home currency simultaneously.
 * - Converting individual kopitiam/coffeeshop QR stall prices and AI-claimed receipt totals
 *   so international visitors understand the exact value of their 10-cent container deposits.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type { CurrencyConfig, SupportedCurrency } from '../types/bcrs.ts';
import { logFunctionCall } from './logger.ts';

/**
 * Retrieves the metadata configuration for a supported tourist display currency.
 *
 * @param currency - ISO currency code.
 * @returns Currency symbol, full name, decimal precision, and reference rate per SGD.
 */
export function getCurrencyMeta(currency: SupportedCurrency): CurrencyConfig {
  logFunctionCall('getCurrencyMeta', { currency });
  return APP_CONFIG.currencies[currency] ?? APP_CONFIG.currencies.SGD;
}

/**
 * Formats an amount in Singapore Dollars (`S$2.40`).
 *
 * @param amountSgd - Monetary value in SGD.
 * @returns Formatted SGD string with 2 decimal places.
 */
export function formatSgd(amountSgd: number): string {
  logFunctionCall('formatSgd', { amountSgd });
  const safe = Number.isFinite(amountSgd) ? amountSgd : 0;
  return `S$${safe.toFixed(2)}`;
}

/**
 * Converts a Singapore Dollar amount into the target currency using reference FX rates.
 *
 * @param amountSgd - Monetary amount in SGD.
 * @param targetCurrency - Desired output currency code.
 * @returns Converted numeric value.
 */
export function convertFromSgd(amountSgd: number, targetCurrency: SupportedCurrency): number {
  logFunctionCall('convertFromSgd', { amountSgd, targetCurrency });
  const meta = getCurrencyMeta(targetCurrency);
  return amountSgd * meta.ratePerSgd;
}

/**
 * Formats an SGD amount directly in the target tourist currency with its symbol and precision.
 *
 * @param amountSgd - Monetary amount in SGD.
 * @param targetCurrency - Desired display currency code.
 * @returns Formatted currency string (e.g., `US$1.80`, `¥274`, `RM7.94`).
 */
export function formatConvertedCurrency(
  amountSgd: number,
  targetCurrency: SupportedCurrency,
): string {
  logFunctionCall('formatConvertedCurrency', { amountSgd, targetCurrency });
  const meta = getCurrencyMeta(targetCurrency);
  const converted = convertFromSgd(amountSgd, targetCurrency);
  return `${meta.symbol}${converted.toFixed(meta.decimals)}`;
}
