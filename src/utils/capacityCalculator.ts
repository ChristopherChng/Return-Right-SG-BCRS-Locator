/**
 * @fileoverview Singapore BCRS Capacity Estimator & Geospatial Distance Calculator.
 *
 * This module implements the domain calculations that power ReturnRight SG's two primary machine
 * discovery features:
 *
 * 1. Estimating exactly how many more plastic bottles (PET) and metal beverage cans a Reverse
 *    Vending Machine (RVM) can accept right now based on its live bin fill percentages and
 *    compactor bin capacities.
 * 2. Computing accurate great-circle (Haversine) distances, estimated walking durations, and
 *    clear human-readable capacity status tiers (`operational`, `filling_fast`, `full`, `maintenance`)
 *    so residents, seniors, and tourists never walk to a full or out-of-service machine.
 *
 * Use Cases:
 * - Normalizing raw fill percentages from upstream `bts.bcrs.sg` or curated Singapore RVM records.
 * - Sorting island-wide BCRS machines nearest-first relative to GPS or a chosen MRT station.
 * - Updating local remaining bottle counts immediately when a user deposits bottles at a kiosk.
 */

import { APP_CONFIG } from '../config/appConfig.ts';
import type {
  BcrsMachine,
  BcrsMachineWithDistance,
  LatLng,
  MachineStatus,
} from '../types/bcrs.ts';
import { logFunctionCall } from './logger.ts';

export interface CapacityEstimate {
  estimatedBottlesRemaining: number;
  estimatedCansRemaining: number;
  totalRemainingCapacity: number;
  derivedStatus: MachineStatus;
}

/**
 * Clamps a numeric fill percentage into the valid `[0, 100]` range.
 *
 * @param pct - Raw bin fill percentage value.
 * @returns Clamped integer percentage between 0 and 100.
 */
export function clampFillPercentage(pct: number): number {
  logFunctionCall('clampFillPercentage', { pct });
  if (!Number.isFinite(pct)) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round(pct)));
}

/**
 * Calculates remaining plastic bottle and metal can capacity from RVM fill percentages
 * and derives the machine's operational availability tier.
 *
 * @param plasticFillPct - Current plastic (PET) compactor bin fill percentage (0–100).
 * @param metalFillPct - Current metal (aluminum/steel) compactor bin fill percentage (0–100).
 * @param plasticMaxCapacity - Maximum compacted PET bottles the bin holds.
 * @param metalMaxCapacity - Maximum compacted metal cans the bin holds.
 * @param isUnderMaintenance - True when upstream telemetry reports a fault or offline state.
 * @returns Computed remaining bottle/can counts and derived machine status.
 */
export function calculateRemainingCapacity(
  plasticFillPct: number,
  metalFillPct: number,
  plasticMaxCapacity: number = APP_CONFIG.bcrs.defaultPlasticBinCapacity,
  metalMaxCapacity: number = APP_CONFIG.bcrs.defaultMetalBinCapacity,
  isUnderMaintenance = false,
): CapacityEstimate {
  logFunctionCall('calculateRemainingCapacity', {
    plasticFillPct,
    metalFillPct,
    plasticMaxCapacity,
    metalMaxCapacity,
    isUnderMaintenance,
  });

  const safePlasticPct = clampFillPercentage(plasticFillPct);
  const safeMetalPct = clampFillPercentage(metalFillPct);

  if (isUnderMaintenance) {
    return {
      estimatedBottlesRemaining: 0,
      estimatedCansRemaining: 0,
      totalRemainingCapacity: 0,
      derivedStatus: 'maintenance',
    };
  }

  const estimatedBottlesRemaining = Math.max(
    0,
    Math.floor(((100 - safePlasticPct) / 100) * plasticMaxCapacity),
  );
  const estimatedCansRemaining = Math.max(
    0,
    Math.floor(((100 - safeMetalPct) / 100) * metalMaxCapacity),
  );
  const totalRemainingCapacity = estimatedBottlesRemaining + estimatedCansRemaining;

  const peakFill = Math.max(safePlasticPct, safeMetalPct);
  let derivedStatus: MachineStatus = 'operational';

  if (
    safePlasticPct >= APP_CONFIG.bcrs.fullFillPctThreshold &&
    safeMetalPct >= APP_CONFIG.bcrs.fullFillPctThreshold
  ) {
    derivedStatus = 'full';
  } else if (peakFill >= APP_CONFIG.bcrs.fillingFastFillPctThreshold) {
    derivedStatus = 'filling_fast';
  }

  return {
    estimatedBottlesRemaining,
    estimatedCansRemaining,
    totalRemainingCapacity,
    derivedStatus,
  };
}

/**
 * Computes the straight-line Haversine distance in meters between two WGS-84 coordinates.
 *
 * @param origin - Starting latitude and longitude.
 * @param destination - Target latitude and longitude.
 * @returns Distance between the two coordinates in meters, rounded to the nearest integer.
 */
export function calculateHaversineMeters(origin: LatLng, destination: LatLng): number {
  logFunctionCall('calculateHaversineMeters', { origin, destination });
  const earthRadiusMeters = 6_371_000;
  const toRadians = (deg: number): number => (deg * Math.PI) / 180;

  const dLat = toRadians(destination.lat - origin.lat);
  const dLng = toRadians(destination.lng - origin.lng);
  const lat1 = toRadians(origin.lat);
  const lat2 = toRadians(destination.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(earthRadiusMeters * c);
}

/**
 * Enriches an array of BCRS machines with walking distance and ETA from a given origin,
 * returning the machines sorted nearest-first.
 *
 * @param machines - List of BCRS machines across Singapore.
 * @param origin - User's current GPS coordinate or selected MRT neighbourhood anchor.
 * @returns Machines enriched with `distanceMeters` and `estimatedWalkMinutes`, sorted ascending.
 */
export function sortMachinesByDistance(
  machines: BcrsMachine[],
  origin: LatLng,
): BcrsMachineWithDistance[] {
  logFunctionCall('sortMachinesByDistance', {
    machineCount: machines.length,
    origin,
  });

  return machines
    .map((machine) => {
      const distanceMeters = calculateHaversineMeters(origin, {
        lat: machine.lat,
        lng: machine.lng,
      });
      // Apply a 1.25x pedestrian street-grid factor for realistic Singapore walking times
      const estimatedWalkMinutes = Math.max(
        1,
        Math.round((distanceMeters * 1.25) / APP_CONFIG.bcrs.walkingSpeedMetersPerMinute),
      );
      return {
        ...machine,
        distanceMeters,
        estimatedWalkMinutes,
      };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

/**
 * Formats a distance in meters into a crisp Singapore wayfinding string (`320 m` or `1.4 km`).
 *
 * @param meters - Distance in meters.
 * @returns Human-readable distance string.
 */
export function formatDistanceLabel(meters: number): string {
  logFunctionCall('formatDistanceLabel', { meters });
  if (meters < 1000) {
    return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

/**
 * Returns an explicit accessible status label (never color-only) for a machine status tier.
 *
 * @param status - Machine availability status.
 * @returns Concise civic-utility text label describing bin availability.
 */
export function getMachineStatusLabel(status: MachineStatus): string {
  logFunctionCall('getMachineStatusLabel', { status });
  switch (status) {
    case 'operational':
      return 'Available';
    case 'filling_fast':
      return 'Filling Fast';
    case 'full':
      return 'Bin Full';
    case 'maintenance':
      return 'Maintenance';
  }
}

export interface CombinedCapacitySummary {
  remainingContainers: number;
  totalMaxCapacity: number;
  remainingPct: number;
  friendlyHint: string;
  tone: 'emerald' | 'amber' | 'red' | 'slate';
}

/**
 * Computes a single user-friendly combined capacity summary across both PET plastic bottles
 * and metal cans: total remaining containers, percentage of space left (`0`–`100`), plain-English
 * drop-off guidance, and semantic color tone.
 *
 * @param machine - BCRS machine telemetry object.
 * @returns Combined remaining count, percentage left, friendly hint, and color tone.
 */
export function getCombinedCapacitySummary(machine: BcrsMachine): CombinedCapacitySummary {
  logFunctionCall('getCombinedCapacitySummary', {
    machineId: machine.id,
    status: machine.status,
  });

  const totalMaxCapacity = Math.max(1, machine.plasticMaxCapacity + machine.metalMaxCapacity);

  if (machine.status === 'maintenance') {
    return {
      remainingContainers: 0,
      totalMaxCapacity,
      remainingPct: 0,
      friendlyHint: 'Temporarily offline for servicing — try another nearby station.',
      tone: 'slate',
    };
  }

  const remainingContainers = Math.max(0, machine.totalRemainingCapacity);
  const remainingPct = Math.max(
    0,
    Math.min(100, Math.round((remainingContainers / totalMaxCapacity) * 100)),
  );

  if (machine.status === 'full' || remainingPct <= 8 || remainingContainers === 0) {
    return {
      remainingContainers,
      totalMaxCapacity,
      remainingPct,
      friendlyHint: 'Bin is almost full right now — pick a nearby green station instead.',
      tone: 'red',
    };
  }

  if (machine.status === 'filling_fast' || remainingPct <= 30) {
    return {
      remainingContainers,
      totalMaxCapacity,
      remainingPct,
      friendlyHint: 'Space is filling up — best for a quick small drop-off.',
      tone: 'amber',
    };
  }

  return {
    remainingContainers,
    totalMaxCapacity,
    remainingPct,
    friendlyHint: 'Plenty of room! Great for dropping off a full bag of bottles & cans.',
    tone: 'emerald',
  };
}
