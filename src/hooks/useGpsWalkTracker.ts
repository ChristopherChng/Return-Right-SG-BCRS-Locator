/**
 * @fileoverview Continuous Live GPS Walk Tracker Hook (`navigator.geolocation.watchPosition`).
 *
 * Powers GPS-only real-world walking in ReturnRight SG's 3D Walk-to-Recycle overworld and Walk
 * Quests so users genuinely walk to Singapore BCRS Reverse Vending Machines to promote an active,
 * healthy lifestyle—with zero artificial joystick, keyboard, or tap-to-teleport movement.
 *
 * Capabilities:
 * 1. Watches live device GPS coordinates with high accuracy (`enableHighAccuracy: true`) and
 *    verifies coordinates fall within Singapore's geographic bounds.
 * 2. Filters minor GPS drift (< 2 m) and unrealistic jump spikes (> 120 m per fix) while
 *    accumulating genuine walked distance in meters and estimated steps.
 * 3. Exposes clear, senior- and kid-friendly GPS status states (`idle`, `requesting`, `watching`,
 *    `outside_sg`, `denied`, `unsupported`) and clean `startGpsTracking` / `stopGpsTracking` controls.
 *
 * Use Cases:
 * - Driving the 3D Explorer Avatar's position and walking animation strictly from real GPS fixes.
 * - Computing live real-world distance remaining to the target BCRS station and unlocking Eco Coin
 *   check-in once the user physically walks within `APP_CONFIG.bcrs.physicalScanRadiusMeters`.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { APP_CONFIG } from '../config/appConfig.ts';
import type { LatLng } from '../types/bcrs.ts';
import { calculateHaversineMeters } from '../utils/capacityCalculator.ts';
import { logFunctionCall } from '../utils/logger.ts';

export type GpsTrackingStatus =
  | 'idle'
  | 'requesting'
  | 'watching'
  | 'outside_sg'
  | 'denied'
  | 'unsupported';

export interface GpsWalkTrackerApi {
  gpsStatus: GpsTrackingStatus;
  livePosition: LatLng | null;
  accuracyMeters: number | null;
  gpsError: string | null;
  walkedMetersSession: number;
  walkedStepsSession: number;
  startGpsTracking: () => void;
  stopGpsTracking: () => void;
}

/**
 * Checks whether a WGS-84 coordinate lies within Singapore's geographic bounding box.
 *
 * @param pos - Latitude and longitude coordinate pair.
 * @returns `true` if inside Singapore bounds.
 */
function isWithinSingaporeBounds(pos: LatLng): boolean {
  return pos.lat >= 1.15 && pos.lat <= 1.48 && pos.lng >= 103.58 && pos.lng <= 104.12;
}

/**
 * React hook managing continuous browser GPS tracking (`watchPosition`) for GPS-only walking
 * toward Singapore BCRS Reverse Vending Machines.
 *
 * @param onSingaporeGpsFix - Optional callback invoked on each valid Singapore GPS coordinate fix.
 * @returns Live GPS tracking status, position, accuracy, session steps, and start/stop handlers.
 */
export function useGpsWalkTracker(
  onSingaporeGpsFix?: (pos: LatLng) => void,
): GpsWalkTrackerApi {
  const [gpsStatus, setGpsStatus] = useState<GpsTrackingStatus>('idle');
  const [livePosition, setLivePosition] = useState<LatLng | null>(null);
  const [accuracyMeters, setAccuracyMeters] = useState<number | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [walkedMetersSession, setWalkedMetersSession] = useState<number>(0);

  const watchIdRef = useRef<number | null>(null);
  const prevFixRef = useRef<LatLng | null>(null);
  const onFixRef = useRef(onSingaporeGpsFix);
  onFixRef.current = onSingaporeGpsFix;

  /**
   * Stops any active browser GPS watcher cleanly.
   */
  const stopGpsTracking = useCallback(() => {
    logFunctionCall('useGpsWalkTracker.stopGpsTracking', {
      hadActiveWatch: watchIdRef.current !== null,
    });
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsStatus('idle');
  }, []);

  /**
   * Starts continuous high-accuracy browser GPS tracking (`watchPosition`) so the 3D Explorer
   * Avatar and active Walk Quest move strictly according to real physical walking.
   */
  const startGpsTracking = useCallback(() => {
    logFunctionCall('useGpsWalkTracker.startGpsTracking', {
      alreadyWatching: watchIdRef.current !== null,
    });

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsStatus('unsupported');
      setGpsError(
        'Live GPS is not supported in this browser. Open ReturnRight SG on a GPS-enabled phone to walk to BCRS machines.',
      );
      return;
    }

    if (watchIdRef.current !== null) {
      return;
    }

    setGpsError(null);
    setGpsStatus('requesting');

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const nextPos: LatLng = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        };
        const acc = Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : null;
        setAccuracyMeters(acc);

        if (!isWithinSingaporeBounds(nextPos)) {
          setGpsStatus('outside_sg');
          setGpsError(
            'Your live GPS is outside Singapore. Walk in Singapore with GPS enabled to move your 3D character to a BCRS machine.',
          );
          return;
        }

        setGpsStatus('watching');
        setGpsError(null);
        setLivePosition(nextPos);

        // Accumulate realistic pedestrian movement (ignore <2m jitter and >120m jumps)
        if (prevFixRef.current) {
          const deltaMeters = calculateHaversineMeters(prevFixRef.current, nextPos);
          if (deltaMeters >= 2 && deltaMeters <= 120) {
            setWalkedMetersSession((prev) => prev + deltaMeters);
            prevFixRef.current = nextPos;
          } else if (deltaMeters > 120) {
            prevFixRef.current = nextPos;
          }
        } else {
          prevFixRef.current = nextPos;
        }

        onFixRef.current?.(nextPos);
      },
      (err) => {
        logFunctionCall('useGpsWalkTracker.watchError', {
          code: err.code,
          message: err.message,
        });
        if (watchIdRef.current !== null && navigator.geolocation) {
          navigator.geolocation.clearWatch(watchIdRef.current);
          watchIdRef.current = null;
        }
        setGpsStatus('denied');
        setGpsError(
          err.code === 1
            ? 'GPS permission was declined. Please allow Location Access in your browser so you can walk to the BCRS machine.'
            : 'Unable to lock onto your GPS signal right now. Step near a window or outdoors and tap Enable GPS again.',
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 12000,
      },
    );
  }, []);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  const walkedStepsSession = Math.round(
    walkedMetersSession * APP_CONFIG.gamification.stepsPerMeter,
  );

  return {
    gpsStatus,
    livePosition,
    accuracyMeters,
    gpsError,
    walkedMetersSession,
    walkedStepsSession,
    startGpsTracking,
    stopGpsTracking,
  };
}
