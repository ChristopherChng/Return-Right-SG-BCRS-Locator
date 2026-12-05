/**
 * @fileoverview Singapore 3D Overworld Projection & Procedural Terrain Texture Generators.
 *
 * Translates real Singapore WGS-84 latitude/longitude coordinates of BCRS Reverse Vending Machines
 * into local right-handed Three.js world coordinates `(x = East, z = -North)` relative to the
 * Explorer's origin, and synthesizes crisp sunlit daylight map textures (park blocks, bordered
 * avenues, Singapore Marina waterfront, and soft sky clouds) without relying on external image
 * CDNs.
 *
 * Use Cases:
 * - Positioning real Singapore BCRS machines at accurate compass bearings in the 3D third-person
 *   overworld while compressing far island-wide stations so nearby towers stay prominently visible
 *   within the street-level vista.
 * - Generating high-contrast, bright sunlit daytime ground and sky textures inspired by mobile
 *   augmented-walking games while maintaining clean original ReturnRight SG civic styling.
 */

import * as THREE from 'three';
import { APP_CONFIG } from '../config/appConfig.ts';
import type { LatLng } from '../types/bcrs.ts';
import { logFunctionCall } from '../utils/logger.ts';

export interface ProjectedWorldPoint {
  /** East-West world position in scene meters (+X is East). */
  x: number;
  /** North-South world position in scene meters (-Z is North). */
  z: number;
  /** Compass bearing in radians (0 = North, +PI/2 = East). */
  bearingRad: number;
  /** Real-world geodesic distance in meters from the origin. */
  realDistanceMeters: number;
  /** Compressed 3D scene distance in meters for crisp skyline visibility. */
  sceneDistanceMeters: number;
}

const METERS_PER_DEG_LAT = 111_132;

/**
 * Projects a Singapore latitude/longitude pair into local Three.js `(x, z)` scene meters relative
 * to an origin anchor, preserving exact compass bearing while smoothly compressing large real-world
 * distances so nearby BCRS machines appear as approachable 3D towers along the neighbourhood vista.
 *
 * @param origin - Reference Singapore anchor coordinate mapped to `(0, 0)`.
 * @param target - Target BCRS machine or waypoint coordinate.
 * @returns Projected `(x, z)` coordinates, compass bearing, and real vs. scene distances.
 */
export function projectLatLngToWorld(origin: LatLng, target: LatLng): ProjectedWorldPoint {
  const cosLat = Math.cos((origin.lat * Math.PI) / 180);
  const metersPerDegLng = 111_320 * cosLat;

  const eastMeters = (target.lng - origin.lng) * metersPerDegLng;
  const northMeters = (target.lat - origin.lat) * METERS_PER_DEG_LAT;
  const realDistanceMeters = Math.hypot(eastMeters, northMeters);

  if (realDistanceMeters < 0.01) {
    return {
      x: 0,
      z: 0,
      bearingRad: 0,
      realDistanceMeters: 0,
      sceneDistanceMeters: 0,
    };
  }

  // Smooth logarithmic-style compression:
  // 100m real -> ~16m scene, 500m -> ~36m scene, 2km -> ~68m scene, 10km -> ~118m scene
  const { nearCompressScaleMeters, maxProjectedRadiusMeters } = APP_CONFIG.world3d;
  const sceneDistanceMeters = Math.min(
    maxProjectedRadiusMeters,
    11 + nearCompressScaleMeters * Math.log1p(realDistanceMeters / 160),
  );

  const ux = eastMeters / realDistanceMeters;
  const un = northMeters / realDistanceMeters;
  const bearingRad = Math.atan2(eastMeters, northMeters);

  return {
    x: ux * sceneDistanceMeters,
    z: -un * sceneDistanceMeters,
    bearingRad,
    realDistanceMeters,
    sceneDistanceMeters,
  };
}

/**
 * Generates a bright sunlit Singapore civic neighbourhood ground texture using an offscreen HTML5
 * canvas: lush mint-emerald park zones, subtle block parcels, crisp cream-yellow avenues bordered
 * in dark emerald-teal, and an azure waterfront band along the northern horizon.
 *
 * @param maxAnisotropy - Renderer capability anisotropy cap for sharp oblique ground viewing.
 * @returns Configured `THREE.CanvasTexture` in `SRGBColorSpace`.
 */
export function createSingaporeGroundTexture(maxAnisotropy: number): THREE.CanvasTexture {
  logFunctionCall('worldProjection.createSingaporeGroundTexture', { maxAnisotropy });

  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cfg = APP_CONFIG.world3d;

    // Base lush daylight park grass
    ctx.fillStyle = cfg.grassBaseHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle sunlit green meadow parcels / Singapore heartland park patches
    ctx.fillStyle = cfg.grassLightHex;
    const patches = [
      [40, 60, 220, 180],
      [340, 120, 260, 190],
      [690, 90, 250, 210],
      [90, 390, 250, 230],
      [410, 410, 210, 190],
      [720, 380, 230, 240],
      [70, 720, 260, 220],
      [400, 710, 240, 210],
      [710, 720, 240, 220],
    ];
    for (const [px, py, pw, ph] of patches) {
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 18);
      ctx.fill();
    }

    // Subtle civic building footprints / HDB courtyard outlines (mint-teal soft tint)
    ctx.fillStyle = '#6AE39C';
    ctx.strokeStyle = '#53CE8A';
    ctx.lineWidth = 2;
    const pads = [
      [120, 110, 88, 56],
      [430, 165, 110, 64],
      [760, 150, 96, 68],
      [145, 455, 120, 70],
      [460, 460, 104, 60],
      [770, 445, 110, 72],
      [130, 780, 108, 66],
      [455, 765, 118, 68],
      [775, 780, 96, 60],
    ];
    for (const [bx, by, bw, bh] of pads) {
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 8);
      ctx.fill();
      ctx.stroke();
    }

    // Main horizontal Singapore avenues
    const drawRoad = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      outerWidth: number,
      innerWidth: number,
      fillColor: string = cfg.roadFillHex,
    ) => {
      ctx.lineCap = 'round';
      ctx.strokeStyle = cfg.roadBorderHex;
      ctx.lineWidth = outerWidth;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.strokeStyle = fillColor;
      ctx.lineWidth = innerWidth;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    };

    // Main horizontal Singapore avenues
    drawRoad(0, 320, size, 320, 26, 13);
    drawRoad(0, 650, size, 650, 24, 12);
    drawRoad(0, 960, size, 960, 22, 11);

    // Main vertical avenues
    drawRoad(320, 0, 320, size, 26, 13);
    drawRoad(660, 0, 660, size, 24, 12);
    drawRoad(980, 0, 980, size, 20, 10);

    // Singapore Park Connector Network (PCN) warm terracotta-peach walking & cycling paths
    drawRoad(160, 320, 512, 650, 16, 8, cfg.pcnPathHex);
    drawRoad(512, 650, 840, 320, 16, 8, cfg.pcnPathHex);

    // Crisp Singapore pedestrian zebra crossings near major avenue junctions
    const intersections: Array<[number, number]> = [
      [320, 320],
      [660, 320],
      [320, 650],
      [660, 650],
    ];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const [ix, iy] of intersections) {
      for (let s = -1; s <= 1; s++) {
        ctx.fillRect(ix + 18, iy + s * 5 - 1.5, 10, 3);
        ctx.fillRect(ix - 28, iy + s * 5 - 1.5, 10, 3);
      }
    }

    // Subtle sunlit speckle micro-grain so large grass expanses feel tactile, never flat
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    for (let i = 0; i < 240; i++) {
      const gx = (i * 197) % size;
      const gy = (i * 313) % size;
      ctx.fillRect(gx, gy, 3, 3);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  texture.needsUpdate = true;

  return texture;
}

/**
 * Generates a bright sunlit sky dome texture with an azure zenith, soft cyan horizon, and fluffy
 * tropical Singapore cumulus clouds along the skyline band.
 *
 * @returns Configured `THREE.CanvasTexture` in `SRGBColorSpace` for an interior sky sphere.
 */
export function createDaylightSkyTexture(): THREE.CanvasTexture {
  logFunctionCall('worldProjection.createDaylightSkyTexture', {});

  const width = 1024;
  const height = 512;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cfg = APP_CONFIG.world3d;
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0.0, cfg.skyTopHex);
    grad.addColorStop(0.36, cfg.skyMidHex);
    grad.addColorStop(0.52, '#E0F7FA');
    grad.addColorStop(0.62, cfg.skyHorizonHex);
    grad.addColorStop(1.0, cfg.grassBaseHex);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Painted fluffy white clouds around the upper-horizon band
    const drawCloudCluster = (cx: number, cy: number, scale: number, alpha: number) => {
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
      const puffs = [
        [-38, 6, 26],
        [-16, -6, 32],
        [14, -10, 34],
        [42, 4, 24],
        [0, 10, 28],
      ];
      for (const [dx, dy, r] of puffs) {
        ctx.beginPath();
        ctx.arc(cx + dx * scale, cy + dy * scale, r * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const clouds = [
      [110, 210, 1.05, 0.92],
      [280, 188, 1.3, 0.88],
      [460, 216, 0.95, 0.9],
      [645, 192, 1.35, 0.92],
      [830, 212, 1.1, 0.86],
      [965, 198, 0.9, 0.84],
      [195, 160, 0.72, 0.65],
      [540, 158, 0.8, 0.68],
      [760, 162, 0.75, 0.62],
    ];
    for (const [cx, cy, s, a] of clouds) {
      drawCloudCluster(cx, cy, s, a);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
