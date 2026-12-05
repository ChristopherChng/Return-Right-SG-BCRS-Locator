/**
 * @fileoverview Server-Side Singapore BCRS Machine Telemetry & Live Feed Proxy Service.
 *
 * Inspired by the open-source `TheDJVG/BCRSTracking` Go service that polls Singapore's public
 * Beverage Container Return Scheme (BCRS / Return Right) endpoints (`https://bts.bcrs.sg/forapi/v2/...`),
 * this service acts as a resilient server-side aggregator with short-TTL in-memory caching.
 *
 * Architecture & Resilience Strategy:
 * 1. Attempts to query upstream public Singapore BCRS endpoints with a tight timeout so browser
 *    clients never hit CORS restrictions.
 * 2. Normalizes heterogeneous upstream telemetry payloads into ReturnRight SG's canonical
 *    `BcrsMachine` schema and computes remaining bottle/can capacity via `calculateRemainingCapacity`.
 * 3. If upstream endpoints are unreachable, rate-limited, or return an unrecognized schema during
 *    a hackathon demo, automatically falls back to a curated 16-site Singapore island-wide RVM
 *    dataset spanning Central, East, West, North, and North-East neighbourhoods.
 * 4. Supports live in-memory deposit updates when users simulate returning bottles directly at a
 *    kiosk, dynamically incrementing bin fill percentage and decrementing remaining bottle slots.
 *
 * Use Cases:
 * - Serving `GET /api/bcrs/machines` with live or curated fallback telemetry.
 * - Handling `POST /api/bcrs/machines/:id/deposit` so direct-to-wallet returns update bin capacity.
 */

import { APP_CONFIG } from '../src/config/appConfig.ts';
import type {
  BcrsFeedResponse,
  BcrsMachine,
  DataSourceMode,
  MachineRegion,
} from '../src/types/bcrs.ts';
import {
  calculateRemainingCapacity,
  clampFillPercentage,
} from '../src/utils/capacityCalculator.ts';
import { logFunctionCall } from '../src/utils/logger.ts';

interface CuratedMachineSeed {
  id: string;
  machineCode: string;
  name: string;
  operator: string;
  address: string;
  postalCode: string;
  region: MachineRegion;
  lat: number;
  lng: number;
  plasticFillPct: number;
  metalFillPct: number;
  plasticMaxCapacity: number;
  metalMaxCapacity: number;
  operatingHours: string;
  isUnderMaintenance?: boolean;
}

const CURATED_SG_MACHINES: CuratedMachineSeed[] = [
  {
    id: 'sg-orchard-313',
    machineCode: 'RVM-SG-ORC-01',
    name: '313@somerset FairPrice Finest',
    operator: 'Return Right · FairPrice',
    address: '313 Orchard Road, #B3-10 Basement Linkway, Singapore',
    postalCode: '238895',
    region: 'Central',
    lat: 1.301,
    lng: 103.8384,
    plasticFillPct: 28,
    metalFillPct: 34,
    plasticMaxCapacity: 500,
    metalMaxCapacity: 700,
    operatingHours: '08:00 – 22:30 Daily',
  },
  {
    id: 'sg-orchard-ion',
    machineCode: 'RVM-SG-ORC-02',
    name: 'ION Orchard Cold Storage B4',
    operator: 'Return Right · Cold Storage',
    address: '2 Orchard Turn, #B4-03 MRT Linkway, Singapore',
    postalCode: '238801',
    region: 'Central',
    lat: 1.304,
    lng: 103.8318,
    plasticFillPct: 76,
    metalFillPct: 68,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '09:00 – 22:00 Daily',
  },
  {
    id: 'sg-chinatown-point',
    machineCode: 'RVM-SG-CTN-04',
    name: 'Chinatown Point FairPrice Atrium',
    operator: 'Return Right · FairPrice',
    address: '133 New Bridge Road, #B1-02 Chinatown Point, Singapore',
    postalCode: '059413',
    region: 'Central',
    lat: 1.2852,
    lng: 103.8449,
    plasticFillPct: 22,
    metalFillPct: 19,
    plasticMaxCapacity: 500,
    metalMaxCapacity: 700,
    operatingHours: '07:30 – 22:30 Daily',
  },
  {
    id: 'sg-maxwell-hawker',
    machineCode: 'RVM-SG-CTN-05',
    name: 'Maxwell Food Centre North Entrance',
    operator: 'Return Right · NEA Community Hub',
    address: '1 Kadayanallur Street, Beside Stall #01-01, Singapore',
    postalCode: '069184',
    region: 'Central',
    lat: 1.2804,
    lng: 103.8448,
    plasticFillPct: 54,
    metalFillPct: 48,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '24 Hours Daily',
  },
  {
    id: 'sg-tiong-bahru',
    machineCode: 'RVM-SG-TBR-01',
    name: 'Tiong Bahru Plaza FairPrice Finest',
    operator: 'Return Right · FairPrice',
    address: '302 Tiong Bahru Road, #B1-101, Singapore',
    postalCode: '168732',
    region: 'Central',
    lat: 1.2862,
    lng: 103.827,
    plasticFillPct: 38,
    metalFillPct: 41,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '08:00 – 22:30 Daily',
  },
  {
    id: 'sg-bugis-junction',
    machineCode: 'RVM-SG-BGS-03',
    name: 'Bugis Junction Malay Street Concourse',
    operator: 'Return Right · Cold Storage',
    address: '200 Victoria Street, #B1-18 Bugis Junction, Singapore',
    postalCode: '188021',
    region: 'Central',
    lat: 1.2994,
    lng: 103.8554,
    plasticFillPct: 45,
    metalFillPct: 52,
    plasticMaxCapacity: 480,
    metalMaxCapacity: 680,
    operatingHours: '08:30 – 22:00 Daily',
  },
  {
    id: 'sg-sunshine-plaza',
    machineCode: 'RVM-SG-BGS-07',
    name: 'Albert Centre Hawker Void Deck',
    operator: 'Return Right · HDB Town Council',
    address: '270 Queen Street, #01-12 Ground Walkway, Singapore',
    postalCode: '180270',
    region: 'Central',
    lat: 1.3009,
    lng: 103.8539,
    plasticFillPct: 95,
    metalFillPct: 94,
    plasticMaxCapacity: 400,
    metalMaxCapacity: 600,
    operatingHours: '24 Hours Daily',
  },
  {
    id: 'sg-tampines-hub',
    machineCode: 'RVM-SG-TMP-02',
    name: 'Our Tampines Hub Community Plaza',
    operator: 'Return Right · FairPrice 24H',
    address: '1 Tampines Walk, #B1-18 Festive Plaza, Singapore',
    postalCode: '528523',
    region: 'East',
    lat: 1.3531,
    lng: 103.9403,
    plasticFillPct: 18,
    metalFillPct: 24,
    plasticMaxCapacity: 550,
    metalMaxCapacity: 750,
    operatingHours: '24 Hours Daily',
  },
  {
    id: 'sg-tampines-mall',
    machineCode: 'RVM-SG-TMP-06',
    name: 'Tampines Mall FairPrice B1',
    operator: 'Return Right · FairPrice',
    address: '4 Tampines Central 5, #B1-12, Singapore',
    postalCode: '529510',
    region: 'East',
    lat: 1.3525,
    lng: 103.9447,
    plasticFillPct: 79,
    metalFillPct: 72,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '08:00 – 22:30 Daily',
  },
  {
    id: 'sg-bedok-mall',
    machineCode: 'RVM-SG-BDK-01',
    name: 'Bedok Mall Sheng Siong Linkway',
    operator: 'Return Right · FairPrice Finest',
    address: '311 New Upper Changi Road, #B2-60, Singapore',
    postalCode: '467360',
    region: 'East',
    lat: 1.3247,
    lng: 103.9296,
    plasticFillPct: 33,
    metalFillPct: 29,
    plasticMaxCapacity: 480,
    metalMaxCapacity: 680,
    operatingHours: '08:00 – 22:30 Daily',
  },
  {
    id: 'sg-jurong-jem',
    machineCode: 'RVM-SG-JRG-01',
    name: 'JEM FairPrice Xtra Basement',
    operator: 'Return Right · FairPrice Xtra',
    address: '50 Jurong Gateway Road, #B1-21 JEM, Singapore',
    postalCode: '608549',
    region: 'West',
    lat: 1.3332,
    lng: 103.7431,
    plasticFillPct: 31,
    metalFillPct: 27,
    plasticMaxCapacity: 550,
    metalMaxCapacity: 750,
    operatingHours: '08:00 – 23:00 Daily',
  },
  {
    id: 'sg-jurong-westgate',
    machineCode: 'RVM-SG-JRG-03',
    name: 'Westgate Courtyard Eco Kiosk',
    operator: 'Return Right · CapitaLand Eco',
    address: '3 Gateway Drive, #01-K4 Open Courtyard, Singapore',
    postalCode: '608532',
    region: 'West',
    lat: 1.3341,
    lng: 103.7426,
    plasticFillPct: 62,
    metalFillPct: 58,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '09:00 – 22:00 Daily',
  },
  {
    id: 'sg-clementi-mall',
    machineCode: 'RVM-SG-CLM-02',
    name: 'The Clementi Mall FairPrice Finest',
    operator: 'Return Right · FairPrice',
    address: '3155 Commonwealth Avenue West, #B1-12, Singapore',
    postalCode: '129588',
    region: 'West',
    lat: 1.3151,
    lng: 103.7644,
    plasticFillPct: 44,
    metalFillPct: 39,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '08:00 – 22:30 Daily',
  },
  {
    id: 'sg-woodlands-causeway',
    machineCode: 'RVM-SG-WDL-01',
    name: 'Causeway Point FairPrice',
    operator: 'Return Right · FairPrice',
    address: '1 Woodlands Square, #B1-31 Causeway Point, Singapore',
    postalCode: '738099',
    region: 'North',
    lat: 1.436,
    lng: 103.7861,
    plasticFillPct: 26,
    metalFillPct: 31,
    plasticMaxCapacity: 500,
    metalMaxCapacity: 700,
    operatingHours: '08:00 – 22:30 Daily',
  },
  {
    id: 'sg-serangoon-nex',
    machineCode: 'RVM-SG-SRG-01',
    name: 'NEX FairPrice Xtra 24H Return Point',
    operator: 'Return Right · FairPrice Xtra',
    address: '23 Serangoon Central, #03-42 NEX, Singapore',
    postalCode: '556083',
    region: 'North-East',
    lat: 1.3508,
    lng: 103.8722,
    plasticFillPct: 49,
    metalFillPct: 42,
    plasticMaxCapacity: 520,
    metalMaxCapacity: 720,
    operatingHours: '24 Hours Daily',
  },
  {
    id: 'sg-punggol-waterway',
    machineCode: 'RVM-SG-PGL-02',
    name: 'Waterway Point Sheng Siong / FairPrice',
    operator: 'Return Right · FairPrice Finest',
    address: '83 Punggol Central, #B2-32 West Wing, Singapore',
    postalCode: '828761',
    region: 'North-East',
    lat: 1.4067,
    lng: 103.9021,
    plasticFillPct: 0,
    metalFillPct: 0,
    plasticMaxCapacity: 450,
    metalMaxCapacity: 650,
    operatingHours: '08:00 – 22:30 Daily',
    isUnderMaintenance: true,
  },
];

interface TelemetryCache {
  machines: BcrsMachine[];
  dataSource: DataSourceMode;
  upstreamStatus: string;
  fetchedAt: number;
}

let telemetryCache: TelemetryCache | null = null;
const sessionDepositDelta = new Map<string, { plastic: number; metal: number }>();

/**
 * Validates that the configured upstream BCRS base URL uses HTTPS and targets a public host
 * (blocking loopback, link-local metadata, and private network addresses).
 *
 * @param rawUrl - Candidate upstream base URL string.
 * @returns True when the URL is safe to query.
 */
function isSafePublicUpstreamUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '::1' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Infers the Singapore planning region from a WGS-84 coordinate pair.
 *
 * @param lat - Latitude in decimal degrees.
 * @param lng - Longitude in decimal degrees.
 * @returns Singapore geographical region label.
 */
function inferSingaporeRegion(lat: number, lng: number): MachineRegion {
  logFunctionCall('inferSingaporeRegion', { lat, lng });
  if (lat > 1.405 && lng < 103.86) return 'North';
  if (lng > 103.905) return 'East';
  if (lng < 103.78) return 'West';
  if (lat > 1.345 && lng >= 103.86) return 'North-East';
  return 'Central';
}

/**
 * Extracts a numeric property from an unknown upstream JSON object using candidate field aliases.
 *
 * @param record - Raw upstream machine JSON record.
 * @param keys - Candidate property names to inspect.
 * @param fallback - Default value when no valid number is found.
 * @returns Parsed number or fallback.
 */
function pickNumericField(
  record: Record<string, unknown>,
  keys: string[],
  fallback: number,
): number {
  logFunctionCall('pickNumericField', { keys, fallback });
  for (const key of keys) {
    const raw = record[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return raw;
    }
    if (typeof raw === 'string' && raw.trim() !== '') {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }
  }
  return fallback;
}

/**
 * Extracts a string property from an unknown upstream JSON object using candidate field aliases.
 *
 * @param record - Raw upstream machine JSON record.
 * @param keys - Candidate property names to inspect.
 * @param fallback - Default string when no matching field exists.
 * @returns Trimmed string value or fallback.
 */
function pickStringField(
  record: Record<string, unknown>,
  keys: string[],
  fallback: string,
): string {
  logFunctionCall('pickStringField', { keys, fallback });
  for (const key of keys) {
    const raw = record[key];
    if (typeof raw === 'string' && raw.trim().length > 0) {
      return raw.trim();
    }
  }
  return fallback;
}

/**
 * Normalizes an arbitrary upstream BCRS JSON machine array (following `bts.bcrs.sg` field conventions)
 * into our canonical `BcrsMachine[]` structure.
 *
 * @param rawItems - Array of raw upstream machine objects.
 * @returns Normalized list of valid Singapore BCRS machines.
 */
function normalizeUpstreamMachines(rawItems: unknown[]): BcrsMachine[] {
  logFunctionCall('normalizeUpstreamMachines', { rawItemCount: rawItems.length });
  const nowIso = new Date().toISOString();
  const normalized: BcrsMachine[] = [];

  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;

    const lat = pickNumericField(rec, ['lat', 'latitude', 'Lat', 'Latitude'], NaN);
    const lng = pickNumericField(rec, ['lng', 'lon', 'longitude', 'Lng', 'Longitude'], NaN);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    // Validate coordinates fall within Singapore bounding box
    if (lat < 1.15 || lat > 1.48 || lng < 103.58 || lng > 104.12) continue;

    const id = pickStringField(rec, ['id', 'machineId', 'machine_id', 'code'], `bcrs-live-${i + 1}`);
    const machineCode = pickStringField(
      rec,
      ['machineCode', 'machine_code', 'serial', 'code'],
      `RVM-SG-${String(i + 1).padStart(3, '0')}`,
    );
    const name = pickStringField(rec, ['name', 'locationName', 'site_name', 'title'], `BCRS Return Point #${i + 1}`);
    const address = pickStringField(rec, ['address', 'fullAddress', 'street_address'], 'Singapore BCRS Return Point');
    const postalCode = pickStringField(rec, ['postalCode', 'postal_code', 'postcode'], '000000');
    const operator = pickStringField(rec, ['operator', 'partner', 'retailer'], 'Return Right · BCRS Ltd');

    const plasticFillPct = clampFillPercentage(
      pickNumericField(rec, ['plasticFillPct', 'plastic_fill', 'petFill', 'bin1Fill', 'fillLevel'], 35),
    );
    const metalFillPct = clampFillPercentage(
      pickNumericField(rec, ['metalFillPct', 'metal_fill', 'canFill', 'bin2Fill', 'fillLevel'], 35),
    );
    const statusText = pickStringField(rec, ['status', 'state', 'machineStatus'], 'online').toLowerCase();
    const isUnderMaintenance =
      statusText.includes('offline') ||
      statusText.includes('maint') ||
      statusText.includes('fault') ||
      statusText.includes('error');

    const plasticMaxCapacity = APP_CONFIG.bcrs.defaultPlasticBinCapacity;
    const metalMaxCapacity = APP_CONFIG.bcrs.defaultMetalBinCapacity;
    const estimate = calculateRemainingCapacity(
      plasticFillPct,
      metalFillPct,
      plasticMaxCapacity,
      metalMaxCapacity,
      isUnderMaintenance,
    );

    normalized.push({
      id,
      machineCode,
      name,
      operator,
      address,
      postalCode,
      region: inferSingaporeRegion(lat, lng),
      lat,
      lng,
      status: estimate.derivedStatus,
      plasticFillPct,
      metalFillPct,
      plasticMaxCapacity,
      metalMaxCapacity,
      estimatedBottlesRemaining: estimate.estimatedBottlesRemaining,
      estimatedCansRemaining: estimate.estimatedCansRemaining,
      totalRemainingCapacity: estimate.totalRemainingCapacity,
      operatingHours: pickStringField(rec, ['operatingHours', 'hours'], '08:00 – 22:00 Daily'),
      acceptedPaymentMethods: ['ReturnRight QR Wallet', 'EZ-Link', 'DBS PayLah!'],
      lastUpdated: nowIso,
      dataSource: 'live',
    });
  }

  return normalized;
}

/**
 * Attempts to fetch live machine telemetry from upstream public Singapore BCRS endpoints
 * (`APP_CONFIG.bcrs.upstreamBaseUrl`) using an abort timeout.
 *
 * @returns Live machines array if an upstream endpoint succeeds, otherwise `null` with status note.
 */
async function attemptUpstreamBcrsFetch(): Promise<{
  machines: BcrsMachine[] | null;
  statusNote: string;
}> {
  logFunctionCall('attemptUpstreamBcrsFetch', {
    upstreamBaseUrl: APP_CONFIG.bcrs.upstreamBaseUrl,
    candidatePaths: APP_CONFIG.bcrs.upstreamCandidatePaths,
  });

  const base = APP_CONFIG.bcrs.upstreamBaseUrl.replace(/\/+$/, '');
  if (!isSafePublicUpstreamUrl(base)) {
    return {
      machines: null,
      statusNote: 'Upstream BCRS URL rejected by host policy — using verified Singapore dataset',
    };
  }
  for (const pathSegment of APP_CONFIG.bcrs.upstreamCandidatePaths) {
    const targetUrl = `${base}${pathSegment}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), APP_CONFIG.bcrs.upstreamTimeoutMs);

    try {
      const response = await fetch(targetUrl, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ReturnRightSG-Hackathon/1.0',
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      if (!response.ok) {
        continue;
      }

      const payload: unknown = await response.json();
      const rawArray = Array.isArray(payload)
        ? payload
        : payload && typeof payload === 'object'
          ? ((payload as Record<string, unknown>).data ??
            (payload as Record<string, unknown>).machines ??
            (payload as Record<string, unknown>).items)
          : null;

      if (Array.isArray(rawArray) && rawArray.length > 0) {
        const parsed = normalizeUpstreamMachines(rawArray);
        if (parsed.length > 0) {
          return {
            machines: parsed,
            statusNote: `Live telemetry synced from ${targetUrl}`,
          };
        }
      }
    } catch {
      clearTimeout(timeoutId);
    }
  }

  return {
    machines: null,
    statusNote: 'Upstream BCRS feed unavailable — using verified Singapore island-wide dataset',
  };
}

/**
 * Builds the curated Singapore BCRS machine dataset with computed remaining bottle/can capacities
 * and applies any in-session deposit deltas from user demos.
 *
 * @returns Curated list of Singapore BCRS machines ready for immediate display.
 */
function buildCuratedSingaporeMachines(): BcrsMachine[] {
  logFunctionCall('buildCuratedSingaporeMachines', {
    seedCount: CURATED_SG_MACHINES.length,
  });

  const nowIso = new Date().toISOString();

  return CURATED_SG_MACHINES.map((seed) => {
    const delta = sessionDepositDelta.get(seed.id) ?? { plastic: 0, metal: 0 };
    const extraPlasticPct = (delta.plastic / seed.plasticMaxCapacity) * 100;
    const extraMetalPct = (delta.metal / seed.metalMaxCapacity) * 100;

    const plasticFillPct = clampFillPercentage(seed.plasticFillPct + extraPlasticPct);
    const metalFillPct = clampFillPercentage(seed.metalFillPct + extraMetalPct);

    const estimate = calculateRemainingCapacity(
      plasticFillPct,
      metalFillPct,
      seed.plasticMaxCapacity,
      seed.metalMaxCapacity,
      Boolean(seed.isUnderMaintenance),
    );

    return {
      id: seed.id,
      machineCode: seed.machineCode,
      name: seed.name,
      operator: seed.operator,
      address: seed.address,
      postalCode: seed.postalCode,
      region: seed.region,
      lat: seed.lat,
      lng: seed.lng,
      status: estimate.derivedStatus,
      plasticFillPct,
      metalFillPct,
      plasticMaxCapacity: seed.plasticMaxCapacity,
      metalMaxCapacity: seed.metalMaxCapacity,
      estimatedBottlesRemaining: estimate.estimatedBottlesRemaining,
      estimatedCansRemaining: estimate.estimatedCansRemaining,
      totalRemainingCapacity: estimate.totalRemainingCapacity,
      operatingHours: seed.operatingHours,
      acceptedPaymentMethods: ['ReturnRight QR Wallet', 'EZ-Link', 'DBS PayLah!'],
      lastUpdated: nowIso,
      dataSource: 'curated',
    };
  });
}

/**
 * Applies in-session user deposit deltas on top of any cached machine snapshot so direct returns
 * immediately reduce remaining bottle and can slots.
 *
 * @param machines - Current list of machines.
 * @returns Updated list reflecting in-session container deposits.
 */
function applySessionDepositDeltas(machines: BcrsMachine[]): BcrsMachine[] {
  logFunctionCall('applySessionDepositDeltas', {
    machineCount: machines.length,
    deltaMachineCount: sessionDepositDelta.size,
  });

  return machines.map((m) => {
    const delta = sessionDepositDelta.get(m.id);
    if (!delta || m.status === 'maintenance') return m;

    const adjustedBottles = Math.max(0, m.estimatedBottlesRemaining - delta.plastic);
    const adjustedCans = Math.max(0, m.estimatedCansRemaining - delta.metal);
    const plasticFillPct = clampFillPercentage(
      100 - (adjustedBottles / Math.max(1, m.plasticMaxCapacity)) * 100,
    );
    const metalFillPct = clampFillPercentage(
      100 - (adjustedCans / Math.max(1, m.metalMaxCapacity)) * 100,
    );

    const recomputed = calculateRemainingCapacity(
      plasticFillPct,
      metalFillPct,
      m.plasticMaxCapacity,
      m.metalMaxCapacity,
      false,
    );

    return {
      ...m,
      plasticFillPct,
      metalFillPct,
      status: recomputed.derivedStatus,
      estimatedBottlesRemaining: adjustedBottles,
      estimatedCansRemaining: adjustedCans,
      totalRemainingCapacity: adjustedBottles + adjustedCans,
      lastUpdated: new Date().toISOString(),
    };
  });
}

/**
 * Retrieves the island-wide Singapore BCRS machine feed, preferring fresh cached or live
 * upstream data (`bts.bcrs.sg`) with seamless curated Singapore fallback.
 *
 * @param forceRefresh - When true, bypasses the short-TTL cache and re-queries upstream.
 * @returns Normalized BCRS machine feed response with summary statistics.
 */
export async function getBcrsMachineFeed(forceRefresh = false): Promise<BcrsFeedResponse> {
  logFunctionCall('getBcrsMachineFeed', { forceRefresh });

  const now = Date.now();
  let activeCache: TelemetryCache;
  if (
    !forceRefresh &&
    telemetryCache !== null &&
    now - telemetryCache.fetchedAt < APP_CONFIG.bcrs.telemetryCacheTtlMs
  ) {
    activeCache = telemetryCache;
  } else {
    const upstreamResult = await attemptUpstreamBcrsFetch();
    if (upstreamResult.machines && upstreamResult.machines.length > 0) {
      activeCache = {
        machines: upstreamResult.machines,
        dataSource: 'live',
        upstreamStatus: upstreamResult.statusNote,
        fetchedAt: now,
      };
    } else {
      activeCache = {
        machines: buildCuratedSingaporeMachines(),
        dataSource: 'curated',
        upstreamStatus: upstreamResult.statusNote,
        fetchedAt: now,
      };
    }
    telemetryCache = activeCache;
  }

  const baseMachines =
    activeCache.dataSource === 'curated'
      ? buildCuratedSingaporeMachines()
      : applySessionDepositDeltas(activeCache.machines);

  const totalOperational = baseMachines.filter(
    (m) => m.status === 'operational' || m.status === 'filling_fast',
  ).length;
  const totalEstimatedBottleSlots = baseMachines.reduce(
    (sum, m) => sum + m.totalRemainingCapacity,
    0,
  );

  return {
    machines: baseMachines,
    dataSource: activeCache.dataSource,
    upstreamStatus: activeCache.upstreamStatus,
    fetchedAt: new Date(activeCache.fetchedAt).toISOString(),
    totalOperational,
    totalEstimatedBottleSlots,
  };
}

/**
 * Records a simulated direct bottle/can return at a specific BCRS machine so the live remaining
 * capacity updates immediately across subsequent reads.
 *
 * @param machineId - Target BCRS machine identifier.
 * @param plasticCount - Number of plastic bottles inserted.
 * @param metalCount - Number of metal cans inserted.
 * @returns Updated machine record or `null` if the machine ID is unknown.
 */
export async function recordMachineDeposit(
  machineId: string,
  plasticCount: number,
  metalCount: number,
): Promise<BcrsMachine | null> {
  logFunctionCall('recordMachineDeposit', { machineId, plasticCount, metalCount });

  const safePlastic = Math.max(0, Math.min(100, Math.floor(plasticCount)));
  const safeMetal = Math.max(0, Math.min(100, Math.floor(metalCount)));

  const existing = sessionDepositDelta.get(machineId) ?? { plastic: 0, metal: 0 };
  sessionDepositDelta.set(machineId, {
    plastic: existing.plastic + safePlastic,
    metal: existing.metal + safeMetal,
  });

  const feed = await getBcrsMachineFeed(false);
  return feed.machines.find((m) => m.id === machineId) ?? null;
}
