/**
 * @fileoverview Express Full-Stack Server Entrypoint for ReturnRight SG.
 *
 * This server hosts both the backend API routes and the Vite React frontend on port 3000:
 * - In development (`NODE_ENV !== 'production'`), it mounts Vite's middleware engine directly inside
 *   Express so frontend edits and backend APIs share a single origin with zero CORS friction.
 * - In production, it serves the compiled `dist/` bundle with SPA fallback routing.
 *
 * Backend Endpoints:
 * - `GET /api/bcrs/machines` — Fetches normalized Singapore BCRS RVM locations and live bottle
 *   capacity estimates (querying upstream `bts.bcrs.sg` with curated Singapore fallback).
 * - `POST /api/bcrs/machines/:id/deposit` — Records a direct kiosk bottle/can return to update
 *   machine remaining capacity in real time.
 * - `POST /api/receipts/process` — Accepts a captured/uploaded receipt image and executes
 *   server-side Gemini Vision (`gemini-4-hydrogen`) extraction + automated claim verification.
 *
 * Use Cases:
 * - Running locally via `npm run dev` (`tsx server.ts`) and deploying via `npm start`.
 */

import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { APP_CONFIG } from './src/config/appConfig.ts';
import { logFunctionCall } from './src/utils/logger.ts';
import {
  getBcrsMachineFeed,
  recordMachineDeposit,
} from './server/bcrsTelemetryService.ts';
import { processBcrsReceiptWithAi } from './server/geminiReceiptService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Registers all ReturnRight SG REST API routes on the Express application instance.
 *
 * @param app - Express application instance.
 */
function registerApiRoutes(app: express.Express): void {
  logFunctionCall('registerApiRoutes', {});

  app.get('/api/health', (_req, res) => {
    logFunctionCall('GET /api/health', {});
    res.json({
      status: 'ok',
      appName: APP_CONFIG.appName,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/bcrs/machines', async (req, res) => {
    const forceRefresh = req.query.forceRefresh === 'true';
    logFunctionCall('GET /api/bcrs/machines', { forceRefresh });
    try {
      const feed = await getBcrsMachineFeed(forceRefresh);
      res.json(feed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to load BCRS machines.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/bcrs/machines/:id/deposit', async (req, res) => {
    const machineId = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    const plasticCount = Number(req.body?.plasticCount ?? 0);
    const metalCount = Number(req.body?.metalCount ?? 0);
    logFunctionCall('POST /api/bcrs/machines/:id/deposit', {
      machineId,
      plasticCount,
      metalCount,
    });

    if (
      !/^[a-zA-Z0-9_-]{1,64}$/.test(machineId) ||
      !Number.isFinite(plasticCount) ||
      !Number.isFinite(metalCount) ||
      (plasticCount <= 0 && metalCount <= 0)
    ) {
      res.status(400).json({ error: 'Provide a valid machine ID and at least 1 bottle or can.' });
      return;
    }

    try {
      const updated = await recordMachineDeposit(machineId, plasticCount, metalCount);
      if (!updated) {
        res.status(404).json({ error: 'BCRS machine not found.' });
        return;
      }
      res.json({ machine: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update machine capacity.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/receipts/process', async (req, res) => {
    const rawBase64 = typeof req.body?.imageBase64 === 'string' ? req.body.imageBase64 : '';
    const mimeType =
      typeof req.body?.mimeType === 'string' && req.body.mimeType.startsWith('image/')
        ? req.body.mimeType
        : 'image/png';

    logFunctionCall('POST /api/receipts/process', {
      mimeType,
      imageBase64: rawBase64,
    });

    if (!rawBase64 || rawBase64.length < 100) {
      res.status(400).json({ error: 'Please capture or upload a clear receipt photo first.' });
      return;
    }

    // Strip optional data URI prefix if sent by client
    const cleanBase64 = rawBase64.includes(',') ? rawBase64.split(',')[1] : rawBase64;

    try {
      const claimResult = await processBcrsReceiptWithAi(cleanBase64, mimeType);
      res.json(claimResult);
    } catch (error) {
      const rawMessage = error instanceof Error ? error.message : 'Failed to process receipt with AI.';
      const statusCode =
        rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')
          ? 403
          : rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')
            ? 429
            : 500;
      const safeMessage = rawMessage.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED]');
      res.status(statusCode).json({ error: safeMessage });
    }
  });
}

/**
 * Bootstraps the Express HTTP server, attaches API routes plus Vite middleware (dev) or static
 * build assets (prod), and listens on port 3000.
 */
async function startServer(): Promise<void> {
  const port = Number(process.env.PORT) || APP_CONFIG.server.defaultPort;
  const isProd = process.env.NODE_ENV === 'production';
  logFunctionCall('startServer', { port, isProd });

  const app = express();
  app.use(express.json({ limit: APP_CONFIG.server.jsonPayloadLimit }));

  registerApiRoutes(app);
  app.use(express.static(path.resolve(__dirname, 'public')));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.info(`[INFO][SERVER] ${APP_CONFIG.appName} listening on http://0.0.0.0:${port}`);
  });
}

void startServer();
