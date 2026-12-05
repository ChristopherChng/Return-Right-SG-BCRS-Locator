/**
 * @fileoverview Structured Info Logger and Sanitized GenAI Telemetry Utility.
 *
 * This module provides standardized `console.info` logging across both browser and Node.js
 * server runtimes. It satisfies two strict observability requirements:
 *
 * 1. Every domain, API, service, and UI handler function call can be logged at `info` level
 *    with its function name and parameters.
 * 2. Every Google GenAI (`@google/genai`) invocation logs its full model name, prompt text,
 *    configuration object, and structured output while automatically stripping heavy base64
 *    `inlineData` binary payloads so logs remain readable, fast, and clean.
 *
 * Use Cases:
 * - Auditing function execution paths and parameter inputs during hackathon demos and debugging.
 * - Inspecting Gemini prompt engineering, structured response schemas, and model outputs without
 *   flooding stdout with megabytes of raw base64 image strings.
 */

export interface GenAiLogPayload {
  model: string;
  prompt: unknown;
  config?: unknown;
  output?: unknown;
  durationMs?: number;
  error?: string;
}

const SENSITIVE_KEY_PATTERN = /(api[_-]?key|secret|password|authorization|bearer|private[_-]?key)/i;
const GOOGLE_API_KEY_PATTERN = /AIza[0-9A-Za-z_-]{20,}/g;

/**
 * Recursively clones and sanitizes arbitrary values for info logging by replacing inline binary
 * data (such as base64 `inlineData.data` or `data:image/...` URIs) with compact byte-length summaries
 * and automatically redacting API keys or sensitive credential fields.
 *
 * @param value - Any JavaScript value passed as a function argument or GenAI payload.
 * @param depth - Internal recursion guard to prevent circular reference stack overflows.
 * @returns A log-safe copy of the input value with inline binary payloads and credentials stripped.
 */
export function stripInlineData(value: unknown, depth = 0): unknown {
  if (depth > 8) {
    return '[MaxDepth]';
  }
  if (value === null || value === undefined) {
    return value;
  }
  if (typeof value === 'string') {
    if (value.startsWith('data:') && value.includes(';base64,')) {
      const commaIdx = value.indexOf(',');
      const header = value.slice(0, commaIdx);
      const byteEstimate = Math.round(((value.length - commaIdx - 1) * 3) / 4);
      return `[STRIPPED_DATA_URI ${header} ~${byteEstimate} bytes]`;
    }
    if (value.length > 400 && /^[A-Za-z0-9+/=\s]+$/.test(value.slice(0, 120))) {
      return `[STRIPPED_BASE64 ~${value.length} chars]`;
    }
    if (GOOGLE_API_KEY_PATTERN.test(value)) {
      return value.replace(GOOGLE_API_KEY_PATTERN, '[REDACTED_API_KEY]');
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripInlineData(item, depth + 1));
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const sanitized: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(record)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        sanitized[key] = '[REDACTED]';
      } else if (key === 'inlineData' && val && typeof val === 'object') {
        const inlineObj = val as Record<string, unknown>;
        const rawData = typeof inlineObj.data === 'string' ? inlineObj.data : '';
        sanitized[key] = {
          mimeType: inlineObj.mimeType ?? 'unknown',
          data: `[STRIPPED_INLINE_DATA ~${rawData.length} chars]`,
        };
      } else if (key === 'imageBase64' || key === 'base64Data' || key === 'imageDataUrl') {
        const strLen = typeof val === 'string' ? val.length : 0;
        sanitized[key] = `[STRIPPED_INLINE_DATA ~${strLen} chars]`;
      } else {
        sanitized[key] = stripInlineData(val, depth + 1);
      }
    }
    return sanitized;
  }
  return value;
}

/**
 * Logs an informational trace for any function invocation along with its sanitized parameters.
 *
 * @param functionName - Descriptive identifier of the invoked function (e.g., `fetchBcrsMachines`).
 * @param params - Key-value map of arguments passed to the function.
 */
export function logFunctionCall(functionName: string, params: Record<string, unknown> = {}): void {
  const sanitizedParams = stripInlineData(params);
  console.info(
    `[INFO][FN] ${functionName}`,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      params: sanitizedParams,
    }),
  );
}

/**
 * Logs a complete Google GenAI invocation (model name, prompt, config, and output) at `info` level
 * while automatically stripping any base64 `inlineData` image buffers.
 *
 * @param payload - Structured GenAI request and response details.
 */
export function logGenAiCall(payload: GenAiLogPayload): void {
  const sanitizedPayload = stripInlineData(payload);
  console.info(
    `[INFO][GENAI] model=${payload.model}`,
    JSON.stringify({
      timestamp: new Date().toISOString(),
      ...(sanitizedPayload as Record<string, unknown>),
    }),
  );
}
