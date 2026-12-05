/**
 * @fileoverview Interactive, User-Friendly Singapore BCRS Google Map & Walking Directions Canvas.
 *
 * Built strictly on modern Google Maps Platform React patterns (`@vis.gl/react-google-maps`):
 * - Uses `<Map mapId="DEMO_MAP_ID" internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}>`
 *   aliased as `GoogleMap` to avoid shadowing JavaScript's built-in `Map` constructor.
 * - Renders visually polished, capacity-coded `<AdvancedMarker>` teardrop pins (zero legacy
 *   `Marker` usage) showing each BCRS machine's combined remaining bottles & cans and percentage
 *   free at a glance, plus an active-station callout label above the selected pin.
 * - Computes live pedestrian walking routes via `useMapsLibrary('routes')` and
 *   `routesLib.Route.computeRoutes()` with primitive effect dependencies, `useRef` polyline
 *   lifecycle cleanup, and in-flight deduplication (zero legacy `DirectionsService` usage).
 * - Provides large, accessible floating controls (Zoom +/-, Recenter on Me, Fit Nearby Stations),
 *   a clear visual status legend, and a bottom quick-preview station card with one-tap walking
 *   directions right inside the map frame.
 *
 * Use Cases:
 * - Giving Singapore residents, seniors, and tourists an instantly readable, welcoming street map
 *   to locate the nearest available BCRS reverse vending machine and walk straight to it.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Crosshair,
  Footprints,
  Maximize2,
  Minus,
  Navigation,
  Plus,
  Recycle,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type {
  BcrsMachineWithDistance,
  LatLng,
  MachineStatus,
  WalkingRouteInfo,
  WalkingStep,
} from '../types/bcrs.ts';
import {
  formatDistanceLabel,
  getCombinedCapacitySummary,
  getMachineStatusLabel,
} from '../utils/capacityCalculator.ts';
import { calculateWalkQuestReward } from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';

interface BcrsMapCanvasProps {
  machines: BcrsMachineWithDistance[];
  userOrigin: LatLng;
  explorerPosition: LatLng;
  userOriginLabel: string;
  selectedMachine: BcrsMachineWithDistance | null;
  routeTargetMachine: BcrsMachineWithDistance | null;
  activeQuestMachineId: string | null;
  activeQuestProgressPct: number;
  coinBoosterMultiplier?: number;
  onSelectMachine: (machineId: string) => void;
  onRequestDirections: (machine: BcrsMachineWithDistance) => void;
  onClearDirections: () => void;
  onRouteComputed: (route: WalkingRouteInfo | null) => void;
  onRouteError: (message: string | null) => void;
  onRouteLoadingChange: (loading: boolean) => void;
  onSwitchTo3DWalk?: () => void;
}

/**
 * Returns crisp pin palette tokens (body, pointer tip, and ring highlight) for a BCRS map marker
 * based on machine status and selection state.
 *
 * @param status - Operational / bin-fill status of the machine.
 * @param isHighlighted - Whether this machine is currently selected or the active quest target.
 * @returns Background, tip color, and ring classes.
 */
function getMarkerPinPalette(
  status: MachineStatus,
  isHighlighted: boolean,
): { bodyClass: string; tipColor: string; haloClass: string } {
  logFunctionCall('getMarkerPinPalette', { status, isHighlighted });
  switch (status) {
    case 'operational':
      return {
        bodyClass: isHighlighted
          ? 'bg-emerald-600 text-white border-white ring-4 ring-emerald-500/35 scale-110'
          : 'bg-emerald-600 text-white border-white hover:scale-105',
        tipColor: '#059669',
        haloClass: 'bg-emerald-500/25',
      };
    case 'filling_fast':
      return {
        bodyClass: isHighlighted
          ? 'bg-amber-500 text-slate-950 border-white ring-4 ring-amber-400/40 scale-110'
          : 'bg-amber-500 text-slate-950 border-white hover:scale-105',
        tipColor: '#f59e0b',
        haloClass: 'bg-amber-400/25',
      };
    case 'full':
      return {
        bodyClass: isHighlighted
          ? 'bg-red-600 text-white border-white ring-4 ring-red-500/35 scale-110'
          : 'bg-red-600 text-white border-white hover:scale-105',
        tipColor: '#dc2626',
        haloClass: 'bg-red-500/25',
      };
    case 'maintenance':
    default:
      return {
        bodyClass: isHighlighted
          ? 'bg-slate-600 text-white border-white ring-4 ring-slate-400/35 scale-110'
          : 'bg-slate-500 text-white border-white hover:scale-105',
        tipColor: '#64748b',
        haloClass: 'bg-slate-400/25',
      };
  }
}

interface MapControlAction {
  type: 'zoom_in' | 'zoom_out' | 'recenter' | 'fit_nearby';
  nonce: number;
}

interface CameraControllerProps {
  centerLat: number;
  centerLng: number;
  zoomTarget: number;
  disableAutoPan: boolean;
  userOrigin: LatLng;
  nearbyMachines: BcrsMachineWithDistance[];
  controlAction: MapControlAction | null;
}

/**
 * Synchronizes the Google Map camera smoothly when the user chooses a new origin preset, clicks a
 * machine, or triggers floating Zoom / Recenter / Fit Nearby controls.
 *
 * @param props - Target coordinates, zoom target, nearby stations, and imperative control action.
 * @returns Null (imperative Google Map camera controller).
 */
function MapCameraController({
  centerLat,
  centerLng,
  zoomTarget,
  disableAutoPan,
  userOrigin,
  nearbyMachines,
  controlAction,
}: CameraControllerProps) {
  const map = useMap();
  const prevKeyRef = useRef<string>('');
  const lastActionNonceRef = useRef<number>(0);

  // Smooth pan when selected machine or origin preset changes
  useEffect(() => {
    if (!map || disableAutoPan) return;
    const nextKey = `${centerLat.toFixed(5)},${centerLng.toFixed(5)},${zoomTarget}`;
    if (prevKeyRef.current === nextKey) return;
    prevKeyRef.current = nextKey;
    logFunctionCall('MapCameraController.panTo', { centerLat, centerLng, zoomTarget });
    map.panTo({ lat: centerLat, lng: centerLng });
    if (typeof map.getZoom === 'function' && (map.getZoom() ?? 0) < zoomTarget) {
      map.setZoom(zoomTarget);
    }
  }, [map, centerLat, centerLng, zoomTarget, disableAutoPan]);

  // Execute explicit user-friendly toolbar controls (Zoom +/-, Recenter, Fit Nearby)
  useEffect(() => {
    if (!map || !controlAction || controlAction.nonce === lastActionNonceRef.current) return;
    lastActionNonceRef.current = controlAction.nonce;

    logFunctionCall('MapCameraController.executeControlAction', {
      action: controlAction.type,
    });

    if (controlAction.type === 'zoom_in') {
      const current = map.getZoom() ?? APP_CONFIG.maps.defaultZoom;
      map.setZoom(Math.min(19, current + 1));
    } else if (controlAction.type === 'zoom_out') {
      const current = map.getZoom() ?? APP_CONFIG.maps.defaultZoom;
      map.setZoom(Math.max(11, current - 1));
    } else if (controlAction.type === 'recenter') {
      map.panTo({ lat: userOrigin.lat, lng: userOrigin.lng });
      map.setZoom(15);
    } else if (controlAction.type === 'fit_nearby') {
      const points: LatLng[] = [
        userOrigin,
        ...nearbyMachines.slice(0, 5).map((m) => ({ lat: m.lat, lng: m.lng })),
      ];
      const lats = points.map((p) => p.lat);
      const lngs = points.map((p) => p.lng);
      const boundsLiteral = {
        north: Math.max(...lats),
        south: Math.min(...lats),
        east: Math.max(...lngs),
        west: Math.min(...lngs),
      };
      if (typeof map.fitBounds === 'function') {
        map.fitBounds(boundsLiteral, { top: 72, right: 64, bottom: 130, left: 48 });
      }
    }
  }, [map, controlAction, userOrigin, nearbyMachines]);

  return null;
}

interface WalkingRouteOverlayProps {
  originLat: number;
  originLng: number;
  destLat: number | null;
  destLng: number | null;
  destMachineId: string | null;
  onRouteComputed: (route: WalkingRouteInfo | null) => void;
  onRouteError: (message: string | null) => void;
  onRouteLoadingChange: (loading: boolean) => void;
}

interface MapPolylineLike {
  setMap: (map: unknown | null) => void;
  getMap: () => unknown | null;
  setOptions: (options: { strokeColor?: string; strokeOpacity?: number; strokeWeight?: number }) => void;
}

interface RouteLegStepLike {
  instructions?: string;
  maneuver?: string;
  distanceMeters?: number;
  localizedValues?: {
    distance?: string;
    staticDuration?: string;
  };
}

interface ComputedRouteLike {
  distanceMeters?: number;
  durationMillis?: number;
  viewport?: unknown;
  legs?: Array<{ steps?: RouteLegStepLike[] }>;
  createPolylines: () => MapPolylineLike[];
}

interface ComputeRoutesResponseLike {
  routes?: ComputedRouteLike[];
}

interface RoutesLibraryLike {
  Route: {
    computeRoutes: (request: {
      origin: LatLng;
      destination: LatLng;
      travelMode: 'WALKING';
      fields: string[];
    }) => Promise<ComputeRoutesResponseLike>;
  };
}

type ComputeRoutesPromise = Promise<ComputeRoutesResponseLike>;

/**
 * Extracts readable turn-by-turn walking instructions from a modern `Route` result's legs.
 *
 * @param route - Primary route returned by `Route.computeRoutes()`.
 * @returns Array of normalized walking steps.
 */
function extractWalkingSteps(route: ComputedRouteLike): WalkingStep[] {
  logFunctionCall('extractWalkingSteps', { legCount: route.legs?.length ?? 0 });
  const steps: WalkingStep[] = [];
  const legs = route.legs ?? [];
  for (const leg of legs) {
    const legSteps = leg.steps ?? [];
    for (const step of legSteps) {
      const instruction = (step.instructions || step.maneuver || 'Continue straight').trim();
      const distanceText =
        step.localizedValues?.distance ||
        (typeof step.distanceMeters === 'number'
          ? formatDistanceLabel(step.distanceMeters)
          : '');
      const durationText = step.localizedValues?.staticDuration || '';
      steps.push({
        instruction,
        distanceText,
        durationText,
        maneuver: step.maneuver ? String(step.maneuver) : undefined,
      });
    }
  }
  return steps;
}

/**
 * Computes and renders a crisp high-contrast emerald walking route polyline using the modern
 * `useMapsLibrary('routes')` `Route.computeRoutes()` SDK wrapper, strictly adhering to primitive
 * effect dependencies and imperative `useRef` polyline cleanup.
 *
 * @param props - Primitive origin/destination coordinates and route state callbacks.
 * @returns Null (renders polylines directly onto the active Google Map instance).
 */
function WalkingRouteOverlay({
  originLat,
  originLng,
  destLat,
  destLng,
  destMachineId,
  onRouteComputed,
  onRouteError,
  onRouteLoadingChange,
}: WalkingRouteOverlayProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes') as RoutesLibraryLike | null;

  const polylinesRef = useRef<MapPolylineLike[]>([]);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const inFlightRef = useRef<{ key: string; promise: ComputeRoutesPromise } | null>(null);

  const onRouteComputedRef = useRef(onRouteComputed);
  const onRouteErrorRef = useRef(onRouteError);
  const onRouteLoadingRef = useRef(onRouteLoadingChange);

  useEffect(() => {
    onRouteComputedRef.current = onRouteComputed;
    onRouteErrorRef.current = onRouteError;
    onRouteLoadingRef.current = onRouteLoadingChange;
  });

  const originKey = `${originLat.toFixed(6)},${originLng.toFixed(6)}`;
  const destinationKey =
    destLat !== null && destLng !== null && destMachineId
      ? `${destLat.toFixed(6)},${destLng.toFixed(6)}`
      : '';

  useEffect(() => {
    if (!destinationKey || !destMachineId) {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;
      inFlightRef.current = null;
      onRouteComputedRef.current(null);
      onRouteErrorRef.current(null);
      onRouteLoadingRef.current(false);
      return;
    }

    if (!routesLib || !map) {
      return;
    }

    const requestKey = `${originKey}->${destinationKey}:WALKING`;
    if (lastFetchedKeyRef.current === requestKey) {
      polylinesRef.current.forEach((p) => {
        if (p.getMap() !== map) p.setMap(map);
      });
      onRouteLoadingRef.current(false);
      return;
    }

    let cancelled = false;
    let activePromise: ComputeRoutesPromise;

    if (inFlightRef.current?.key === requestKey) {
      activePromise = inFlightRef.current.promise;
    } else {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
      lastFetchedKeyRef.current = null;

      logFunctionCall('Route.computeRoutes', {
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat, lng: destLng },
        travelMode: 'WALKING',
      });

      activePromise = routesLib.Route.computeRoutes({
        origin: { lat: originLat, lng: originLng },
        destination: { lat: destLat as number, lng: destLng as number },
        travelMode: 'WALKING',
        fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
      });
      inFlightRef.current = { key: requestKey, promise: activePromise };
    }

    onRouteErrorRef.current(null);
    onRouteLoadingRef.current(true);

    activePromise
      .then(({ routes }) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);

        if (!routes || routes.length === 0) {
          onRouteComputedRef.current(null);
          onRouteErrorRef.current('No walking path could be found to this BCRS machine.');
          return;
        }

        const primaryRoute = routes[0];
        const newPolylines = primaryRoute.createPolylines();
        newPolylines.forEach((polyline: MapPolylineLike) => {
          polyline.setOptions({
            strokeColor: '#059669',
            strokeOpacity: 0.96,
            strokeWeight: 7,
          });
          polyline.setMap(map);
        });
        polylinesRef.current = newPolylines;

        if (primaryRoute.viewport && typeof map.fitBounds === 'function') {
          (map.fitBounds as (bounds: unknown, padding?: unknown) => void)(
            primaryRoute.viewport,
            { top: 74, right: 68, bottom: 138, left: 48 },
          );
        }

        const distanceMeters = primaryRoute.distanceMeters ?? 0;
        const durationMillis = primaryRoute.durationMillis ?? 0;
        const mins = Math.max(1, Math.round(durationMillis / 60000));

        onRouteComputedRef.current({
          machineId: destMachineId,
          distanceMeters,
          durationMillis,
          distanceText: formatDistanceLabel(distanceMeters),
          durationText: `${mins} min walk`,
          steps: extractWalkingSteps(primaryRoute),
        });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (inFlightRef.current?.key === requestKey) {
          inFlightRef.current = null;
        }
        lastFetchedKeyRef.current = requestKey;
        onRouteLoadingRef.current(false);
        onRouteComputedRef.current(null);
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to load walking route. Please check your network or Maps API setup.';
        onRouteErrorRef.current(message);
      });

    return () => {
      cancelled = true;
    };
  }, [
    routesLib,
    map,
    originKey,
    destinationKey,
    destMachineId,
    originLat,
    originLng,
    destLat,
    destLng,
  ]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

/**
 * Interactive, visually refined Singapore Google Map rendering capacity-coded BCRS reverse vending
 * machine teardrop pins, live Explorer location beacon, friendly floating zoom/recenter controls,
 * and a quick-action station preview card.
 *
 * @param props - Machines list, active origin, selected machine, route target, and event callbacks.
 * @returns Interactive map container or accessible fallback notice when API key is missing.
 */
export function BcrsMapCanvas({
  machines,
  userOrigin,
  explorerPosition,
  userOriginLabel,
  selectedMachine,
  routeTargetMachine,
  activeQuestMachineId,
  activeQuestProgressPct,
  coinBoosterMultiplier = 1,
  onSelectMachine,
  onRequestDirections,
  onClearDirections,
  onRouteComputed,
  onRouteError,
  onRouteLoadingChange,
  onSwitchTo3DWalk,
}: BcrsMapCanvasProps) {
  const { t } = useLanguage();
  const [mapLoadError, setMapLoadError] = useState<string | null>(null);
  const [controlAction, setControlAction] = useState<MapControlAction | null>(null);
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const focusLat = selectedMachine ? selectedMachine.lat : userOrigin.lat;
  const focusLng = selectedMachine ? selectedMachine.lng : userOrigin.lng;
  const focusZoom = selectedMachine ? APP_CONFIG.maps.selectedZoom : APP_CONFIG.maps.defaultZoom;

  const selectedCapacity = useMemo(
    () => (selectedMachine ? getCombinedCapacitySummary(selectedMachine) : null),
    [selectedMachine],
  );

  const isRouteActiveForSelected =
    Boolean(selectedMachine) && routeTargetMachine?.id === selectedMachine?.id;

  /**
   * Triggers a floating map toolbar camera action (zoom in/out, recenter on user, or fit nearby).
   *
   * @param type - Action identifier dispatched to `MapCameraController`.
   */
  const dispatchMapControl = (type: MapControlAction['type']) => {
    logFunctionCall('BcrsMapCanvas.dispatchMapControl', { type });
    setControlAction({ type, nonce: Date.now() });
  };

  if (!apiKey) {
    return (
      <div className="flex h-[420px] w-full flex-col items-center justify-center bg-slate-100 px-6 text-center sm:h-[510px]">
        <p className="font-display text-base font-semibold text-slate-900">
          Interactive Singapore Map Ready
        </p>
        <p className="mt-1 max-w-md text-sm text-slate-600">
          Configure <code className="font-mono text-xs">VITE_GOOGLE_MAPS_API_KEY</code> to display
          live street tiles and walking polylines.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-[420px] w-full overflow-hidden bg-slate-100 sm:h-[510px] lg:h-[550px]">
      {mapLoadError && (
        <div className="absolute inset-x-4 top-16 z-20 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 shadow-sm">
          {mapLoadError}
        </div>
      )}

      {/* Top-Left: View Switcher + Clean Color Legend */}
      <div className="pointer-events-auto absolute left-2.5 top-2.5 z-10 flex flex-wrap items-center gap-2 sm:left-3 sm:top-3">
        {onSwitchTo3DWalk && (
          <div className="flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md backdrop-blur-sm">
            <button
              type="button"
              onClick={() => {
                logFunctionCall('BcrsMapCanvas.onSwitchTo3DWalk', {});
                onSwitchTo3DWalk();
              }}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-emerald-700 sm:px-3"
            >
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.world3d.walk3d}</span>
            </button>
            <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white sm:px-3">
              <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.world3d.map2d}</span>
            </span>
          </div>
        )}

        <div className="hidden items-center gap-2.5 rounded-xl border border-slate-200/90 bg-white/95 px-3 py-2 text-[11px] font-medium text-slate-700 shadow-md backdrop-blur-sm sm:flex">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
            <span>Ready</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
            <span>Filling</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-red-600" />
            <span>Full</span>
          </span>
        </div>
      </div>

      {/* Right-Side User-Friendly Floating Map Controls (44x44px touch targets) */}
      <div className="pointer-events-auto absolute right-3 top-3 z-10 flex flex-col gap-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-md backdrop-blur-sm">
          <button
            type="button"
            onClick={() => dispatchMapControl('zoom_in')}
            aria-label="Zoom in map"
            title="Zoom in"
            className="flex h-11 w-11 items-center justify-center border-b border-slate-100 text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => dispatchMapControl('zoom_out')}
            aria-label="Zoom out map"
            title="Zoom out"
            className="flex h-11 w-11 items-center justify-center text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-950"
          >
            <Minus className="h-4 w-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => dispatchMapControl('recenter')}
          aria-label="Recenter on my location"
          title="Center on my location"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur-sm transition-colors hover:bg-emerald-50 hover:text-emerald-700"
        >
          <Crosshair className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={() => dispatchMapControl('fit_nearby')}
          aria-label="Show nearby BCRS stations"
          title="Fit nearby stations in view"
          className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-md backdrop-blur-sm transition-colors hover:bg-emerald-50 hover:text-emerald-700"
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      </div>

      <APIProvider
        apiKey={apiKey}
        libraries={['marker', 'routes']}
        language={APP_CONFIG.maps.language}
        region={APP_CONFIG.maps.region}
        onError={() =>
          setMapLoadError(
            'Unable to load Google Maps tiles. Verify your network or project API key restrictions.',
          )
        }
      >
        <GoogleMap
          mapId={APP_CONFIG.maps.mapId}
          defaultCenter={APP_CONFIG.maps.defaultCenter}
          defaultZoom={APP_CONFIG.maps.defaultZoom}
          gestureHandling="greedy"
          disableDefaultUI={true}
          clickableIcons={false}
          internalUsageAttributionIds={[APP_CONFIG.maps.internalUsageAttributionId]}
          className="h-full w-full"
        >
          <MapCameraController
            centerLat={focusLat}
            centerLng={focusLng}
            zoomTarget={focusZoom}
            disableAutoPan={Boolean(routeTargetMachine)}
            userOrigin={userOrigin}
            nearbyMachines={machines}
            controlAction={controlAction}
          />

          <WalkingRouteOverlay
            originLat={userOrigin.lat}
            originLng={userOrigin.lng}
            destLat={routeTargetMachine ? routeTargetMachine.lat : null}
            destLng={routeTargetMachine ? routeTargetMachine.lng : null}
            destMachineId={routeTargetMachine ? routeTargetMachine.id : null}
            onRouteComputed={onRouteComputed}
            onRouteError={onRouteError}
            onRouteLoadingChange={onRouteLoadingChange}
          />

          {/* Friendly User / Explorer Origin Beacon */}
          <AdvancedMarker
            position={{ lat: explorerPosition.lat, lng: explorerPosition.lng }}
            title={`Your Location: ${userOriginLabel}`}
            zIndex={65}
          >
            <div className="relative flex flex-col items-center">
              <div className="mb-1 rounded-full border border-white/90 bg-slate-900 px-2 py-0.5 text-[10px] font-bold tracking-tight text-white shadow-md whitespace-nowrap">
                {activeQuestMachineId ? `Walking · ${activeQuestProgressPct}%` : 'You are here'}
              </div>
              <div className="relative flex items-center justify-center">
                <div className="h-12 w-12 rounded-full border-2 border-sky-500/45 bg-sky-500/18" />
                <div className="absolute flex h-5 w-5 items-center justify-center rounded-full border-[3px] border-white bg-sky-600 shadow-lg" />
              </div>
            </div>
          </AdvancedMarker>

          {/* Polished BCRS RVM Teardrop Pins with Combined Remaining Capacity & % Left */}
          {machines.map((machine) => {
            const isSelected = selectedMachine?.id === machine.id;
            const isQuestTarget = activeQuestMachineId === machine.id;
            const isHighlighted = isSelected || isQuestTarget;
            const summary = getCombinedCapacitySummary(machine);
            const palette = getMarkerPinPalette(machine.status, isHighlighted);
            const walkReward = calculateWalkQuestReward(
              machine.distanceMeters,
              coinBoosterMultiplier,
            );

            const countLabel =
              machine.status === 'maintenance'
                ? 'Off'
                : machine.status === 'full'
                  ? 'Full'
                  : `${summary.remainingContainers}`;

            return (
              <AdvancedMarker
                key={machine.id}
                position={{ lat: machine.lat, lng: machine.lng }}
                title={`${machine.name} — ${getMachineStatusLabel(machine.status)} (${summary.remainingContainers} bottles & cans left, ${summary.remainingPct}% free)`}
                zIndex={isQuestTarget ? 60 : isSelected ? 55 : 20}
                onClick={() => {
                  logFunctionCall('BcrsMapCanvas.markerClick', { machineId: machine.id });
                  onSelectMachine(machine.id);
                }}
              >
                <div className="flex flex-col items-center">
                  {/* Clean Floating Station Name Callout above Selected / Quest Pin */}
                  {isHighlighted && (
                    <div className="mb-1.5 max-w-[190px] truncate rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow-lg">
                      {machine.name}
                      {isQuestTarget && (
                        <span className="ml-1.5 font-mono text-[10px] text-emerald-700">
                          +{walkReward.rewardCoins} coins
                        </span>
                      )}
                    </div>
                  )}

                  {/* Elevated Pin Pill with Recycle Icon + Combined Count + % Free */}
                  <div className="relative flex flex-col items-center">
                    {isHighlighted && (
                      <span
                        className={`pointer-events-none absolute -inset-1.5 rounded-2xl ${palette.haloClass}`}
                        aria-hidden="true"
                      />
                    )}
                    <div
                      className={`relative flex cursor-pointer items-center gap-1.5 rounded-2xl border-2 px-2.5 py-1.5 shadow-lg transition-transform ${palette.bodyClass}`}
                    >
                      <Recycle className="h-3.5 w-3.5 shrink-0 opacity-95" aria-hidden="true" />
                      <div className="flex flex-col leading-none">
                        <span className="font-mono text-xs font-extrabold tabular-nums">
                          {countLabel}
                        </span>
                        {machine.status !== 'maintenance' && machine.status !== 'full' && (
                          <span className="mt-0.5 font-mono text-[9px] font-semibold tabular-nums opacity-90">
                            {summary.remainingPct}% left
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Crisp Downward Pin Pointer */}
                    <div
                      className="-mt-0.5 h-0 w-0 border-l-[6px] border-r-[6px] border-t-[7px] border-l-transparent border-r-transparent"
                      style={{ borderTopColor: palette.tipColor }}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </AdvancedMarker>
            );
          })}
        </GoogleMap>
      </APIProvider>

      {/* Bottom Floating Selected Station Quick Card (User-Friendly One-Tap Routing) */}
      {selectedMachine && selectedCapacity && (
        <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-10">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white/95 p-3 shadow-lg backdrop-blur-sm">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                    selectedCapacity.tone === 'emerald'
                      ? 'bg-emerald-500'
                      : selectedCapacity.tone === 'amber'
                        ? 'bg-amber-500'
                        : selectedCapacity.tone === 'red'
                          ? 'bg-red-500'
                          : 'bg-slate-400'
                  }`}
                />
                <p className="truncate text-sm font-bold text-slate-900">
                  {selectedMachine.name}
                </p>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-600">
                <span className="font-mono font-semibold tabular-nums text-slate-900">
                  {selectedMachine.status === 'maintenance'
                    ? 'Offline'
                    : `${selectedCapacity.remainingContainers.toLocaleString()} left (${selectedCapacity.remainingPct}%)`}
                </span>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono tabular-nums">
                  {formatDistanceLabel(selectedMachine.distanceMeters)} (~
                  {selectedMachine.estimatedWalkMinutes} min walk)
                </span>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {isRouteActiveForSelected ? (
                <button
                  type="button"
                  onClick={() => {
                    logFunctionCall('BcrsMapCanvas.clearRouteFromCard', {
                      machineId: selectedMachine.id,
                    });
                    onClearDirections();
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Hide Route</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    logFunctionCall('BcrsMapCanvas.requestRouteFromCard', {
                      machineId: selectedMachine.id,
                    });
                    onRequestDirections(selectedMachine);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-emerald-700"
                >
                  <Navigation className="h-3.5 w-3.5" />
                  <span>Walking Route</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
