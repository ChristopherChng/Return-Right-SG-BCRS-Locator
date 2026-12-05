/**
 * @fileoverview 3D Pokémon Go–Style Third-Person Overworld Explorer for Singapore BCRS Machines.
 *
 * Renders an interactive, sunlit third-person 3D walking world built with Three.js where users
 * stand behind their animated 3D Explorer Avatar and look down sunlit Singapore avenues toward
 * towering original **BCRS Reverse Vending Machine Eco-Towers** (replacing copyrighted game gyms
 * with authentic Singapore civic recycling architecture).
 *
 * Key Capabilities & Use Cases:
 * - **Third-Person Over-the-Shoulder Camera**: Smoothly damped chase camera behind the Explorer
 *   Avatar with horizontal swipe/drag orbit and interactive top-right Compass reset.
 * - **Real Singapore BCRS Positioning**: Projects live Singapore BCRS stations at real compass
 *   bearings relative to the user's origin, rendering flagship high-capacity stations as tall
 *   Eco-Towers with live bin-capacity columns and spinning bottle/recycle beacons.
 * - **Interactive Walking & Quest Stride**: Tap any 3D BCRS Tower to inspect & face it, tap the
 *   ground or use WASD/Arrow keys to walk freely, or tap the bottom-center ReturnRight Eco Action
 *   button to start and stride through a Walk-to-Recycle Quest toward the selected machine.
 * - **Adaptive WebGL Performance**: Detects software WebGL (`SwiftShader`/`llvmpipe`) and applies
 *   hardware-appropriate pixel ratio, shadow toggle, `RoomEnvironment` IBL, and `fenceSync`
 *   frame pacing so the 3D scene stays crisp and responsive on every mobile and desktop device.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CheckCircle2,
  Clock,
  Footprints,
  Info,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Recycle,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig.ts';
import { useLanguage } from '../context/LanguageContext.tsx';
import type { GpsTrackingStatus } from '../hooks/useGpsWalkTracker.ts';
import type {
  ActiveWalkQuest,
  BcrsMachineWithDistance,
  LatLng,
  QuestState,
  UserProfile,
} from '../types/bcrs.ts';
import {
  createBcrsMachineTower,
  createExplorerAvatar,
  type BcrsTowerRig,
  type ExplorerAvatarRig,
} from '../three/bcrsModels.ts';
import {
  createSingaporeLandscape,
  type SingaporeLandscapeRig,
} from '../three/singaporeLandscape.ts';
import {
  createDaylightSkyTexture,
  createSingaporeGroundTexture,
  projectLatLngToWorld,
} from '../three/worldProjection.ts';
import {
  formatDistanceLabel,
  getCombinedCapacitySummary,
} from '../utils/capacityCalculator.ts';
import {
  calculateWalkQuestReward,
  resolveRecyclerRank,
} from '../utils/gamificationEngine.ts';
import { logFunctionCall } from '../utils/logger.ts';
import { EcoAvatar } from './EcoAvatar.tsx';

interface BcrsThirdPersonWorldProps {
  machines: BcrsMachineWithDistance[];
  userOrigin: LatLng;
  originLabel: string;
  selectedMachine: BcrsMachineWithDistance | null;
  activeQuest: ActiveWalkQuest | null;
  questState: QuestState;
  profile: UserProfile;
  gpsStatus: GpsTrackingStatus;
  liveGpsPosition: LatLng | null;
  gpsAccuracyMeters: number | null;
  gpsDistanceToTargetMeters: number | null;
  gpsWalkedSteps: number;
  onSelectMachine: (machineId: string) => void;
  onStartWalkQuest: (machine: BcrsMachineWithDistance) => void;
  onEnableGpsTracking: () => void;
  onCompleteWalkQuest: () => void;
  onOpenRewardsModal: () => void;
  onSwitchTo2DMap: () => void;
}

/**
 * Detects whether the current browser WebGL2 context is backed by a software rasterizer
 * (such as SwiftShader or llvmpipe) so renderer quality and loop pacing can adapt automatically.
 *
 * @returns `true` if software WebGL is detected, `false` for hardware GPUs.
 */
function detectSoftwareWebGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    return /swiftshader|llvmpipe|softpipe|mesa offscreen|microsoft basic render/i.test(rendererStr);
  } catch {
    return false;
  }
}

/**
 * Recursively disposes all geometries, materials, and attached textures inside a Three.js object.
 *
 * @param root - Object3D hierarchy to release from GPU memory.
 */
function disposeObjectHierarchy(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of materials) {
        if (!mat) continue;
        const std = mat as THREE.MeshStandardMaterial;
        if (std.map) std.map.dispose();
        mat.dispose();
      }
    }
  });
}

/**
 * Computes the shortest angular delta between two angles in radians within `[-PI, PI]`.
 *
 * @param current - Current angle in radians.
 * @param target - Desired target angle in radians.
 * @returns Shortest signed angular delta in radians.
 */
function shortestAngleDelta(current: number, target: number): number {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

/**
 * Interactive 3D Third-Person Overworld Explorer for finding and walking to Singapore BCRS
 * Reverse Vending Machines.
 *
 * @param props - Live BCRS machine feed, Explorer state, active quest, and interaction callbacks.
 * @returns Full interactive WebGL 3D game viewport with original ReturnRight SG HUD controls.
 */
export function BcrsThirdPersonWorld({
  machines,
  userOrigin,
  originLabel,
  selectedMachine,
  activeQuest,
  questState,
  profile,
  gpsStatus,
  liveGpsPosition,
  gpsAccuracyMeters,
  gpsDistanceToTargetMeters,
  gpsWalkedSteps,
  onSelectMachine,
  onStartWalkQuest,
  onEnableGpsTracking,
  onCompleteWalkQuest,
  onOpenRewardsModal,
  onSwitchTo2DMap,
}: BcrsThirdPersonWorldProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [compassDeg, setCompassDeg] = useState<number>(0);
  const [infoPanelMode, setInfoPanelMode] = useState<'closed' | 'machine' | 'guide'>('closed');

  // Mirror latest React props & callbacks into refs so the WebGL scene stays mounted cleanly
  const machinesRef = useRef(machines);
  const userOriginRef = useRef(userOrigin);
  const liveGpsPositionRef = useRef<LatLng | null>(liveGpsPosition);
  const selectedMachineIdRef = useRef<string | null>(selectedMachine?.id ?? null);
  const activeQuestRef = useRef<ActiveWalkQuest | null>(activeQuest);
  const onSelectMachineRef = useRef(onSelectMachine);

  machinesRef.current = machines;
  userOriginRef.current = userOrigin;
  liveGpsPositionRef.current = liveGpsPosition;
  selectedMachineIdRef.current = selectedMachine?.id ?? null;
  activeQuestRef.current = activeQuest;
  onSelectMachineRef.current = onSelectMachine;

  // Imperative bridge to let HUD & GPS fixes update camera/avatar cleanly without recreating WebGL
  const sceneControlRef = useRef<{
    rebuildTowers: () => void;
    focusMachine: (machineId: string) => void;
    resetCompassNorth: () => void;
    syncGpsAvatarTarget: () => void;
  } | null>(null);

  const rankProgress = useMemo(
    () => resolveRecyclerRank(questState.lifetimeEcoCoins),
    [questState.lifetimeEcoCoins],
  );

  const nearbySightings = useMemo(() => machines.slice(0, 3), [machines]);

  const selectedWalkReward = useMemo(
    () =>
      selectedMachine
        ? calculateWalkQuestReward(
            selectedMachine.distanceMeters,
            rankProgress.currentRank.coinBoosterMultiplier,
          )
        : null,
    [selectedMachine, rankProgress.currentRank.coinBoosterMultiplier],
  );

  const selectedCapacitySummary = useMemo(
    () => (selectedMachine ? getCombinedCapacitySummary(selectedMachine) : null),
    [selectedMachine],
  );

  // Initialize Three.js WebGL scene once on mount
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    logFunctionCall('BcrsThirdPersonWorld.initThreeScene', {
      machineCount: machinesRef.current.length,
    });

    const isSoftwareGl = detectSoftwareWebGl();
    const cfg = APP_CONFIG.world3d;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError('3D Explorer requires WebGL. Switch to Google Map view above to explore stations.');
      return;
    }

    const initialW = Math.max(320, container.clientWidth);
    const initialH = Math.max(360, container.clientHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(initialW, initialH);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    // Scene, Fog, and RoomEnvironment IBL
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(cfg.skyMidHex);
    scene.fog = new THREE.Fog(cfg.fogHex, cfg.fogNear, cfg.fogFar);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    // Camera (Third-person over-the-shoulder perspective)
    const camera = new THREE.PerspectiveCamera(
      cfg.cameraFov,
      initialW / initialH,
      cfg.cameraNear,
      cfg.cameraFar,
    );

    // Sunlit Daytime Outdoor Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0xbbeeff, 0x56c271, 1.15);
    hemiLight.position.set(0, 60, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff7e6, 1.75);
    sunLight.position.set(42, 68, 36);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 1024;
      sunLight.shadow.mapSize.height = 1024;
      sunLight.shadow.camera.near = 10;
      sunLight.shadow.camera.far = 160;
      const d = 48;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0004;
      sunLight.shadow.normalBias = 0.03;
    }
    scene.add(sunLight);

    // Sky Dome with Procedural Clouds (wide enough to frame Marina Bay skyline cleanly)
    const skyTex = createDaylightSkyTexture();
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(320, 28, 18),
      new THREE.MeshBasicMaterial({
        map: skyTex,
        side: THREE.BackSide,
        fog: false,
      }),
    );
    skyDome.position.y = -14;
    scene.add(skyDome);

    // Sunlit Singapore Neighbourhood Ground Plane
    const groundTex = createSingaporeGroundTexture(renderer.capabilities.getMaxAnisotropy());
    const groundMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cfg.groundSizeMeters, cfg.groundSizeMeters),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.92,
        metalness: 0.0,
      }),
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);

    // Explorer 3D Avatar at local origin
    const avatar: ExplorerAvatarRig = createExplorerAvatar(!isSoftwareGl);
    scene.add(avatar.root);

    // Dynamic groups for BCRS Towers, Tropical Scenery, and Glowing Quest Path
    const towersGroup = new THREE.Group();
    const sceneryHost = new THREE.Group();
    const pathGroup = new THREE.Group();
    scene.add(towersGroup, sceneryHost, pathGroup);

    // Mutable runtime simulation state (pre-allocated vectors — zero allocations in tick)
    const towerRigs = new Map<string, BcrsTowerRig>();
    const towerPositions = new Map<string, THREE.Vector3>();
    let clickableProxies: THREE.Object3D[] = [];
    let landscapeRig: SingaporeLandscapeRig | null = null;
    let mrtTrainDirection = 1;

    const avatarPos = new THREE.Vector3(0, 0, 0);
    let avatarFacingYaw = 0; // 0 faces -Z (North)
    let targetCameraYaw = 0;
    let currentCameraYaw = 0;
    let gpsWalkDestination: THREE.Vector3 | null = null;
    let walkCycleTime = 0;
    let lastCompassRounded = 0;
    let isContextLost = false;
    let destroyed = false;

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const _camDesired = new THREE.Vector3();
    const _lookTarget = new THREE.Vector3();
    const _moveVec = new THREE.Vector3();

    /**
     * Updates the glowing emerald breadcrumb path on the ground connecting the Explorer to the
     * currently selected or active Walk Quest BCRS Tower.
     */
    const rebuildWalkingBreadcrumbs = () => {
      while (pathGroup.children.length > 0) {
        const child = pathGroup.children[0];
        disposeObjectHierarchy(child);
        pathGroup.remove(child);
      }

      const targetId = activeQuestRef.current?.machineId ?? selectedMachineIdRef.current;
      if (!targetId) return;
      const targetPos = towerPositions.get(targetId);
      if (!targetPos) return;

      const totalDist = Math.hypot(targetPos.x - avatarPos.x, targetPos.z - avatarPos.z);
      if (totalDist < 3) return;

      const dotCount = Math.min(26, Math.max(4, Math.floor(totalDist / 2.6)));
      const isActiveQuest = Boolean(activeQuestRef.current);
      const dotGeo = new THREE.CircleGeometry(isActiveQuest ? 0.42 : 0.28, 12);
      const dotMat = new THREE.MeshBasicMaterial({
        color: isActiveQuest ? 0x10b981 : 0x34d399,
        transparent: true,
        opacity: isActiveQuest ? 0.85 : 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      });

      for (let i = 1; i < dotCount; i++) {
        const t = i / dotCount;
        const dot = new THREE.Mesh(dotGeo, dotMat);
        dot.rotation.x = -Math.PI / 2;
        dot.position.set(
          THREE.MathUtils.lerp(avatarPos.x, targetPos.x, t),
          0.055,
          THREE.MathUtils.lerp(avatarPos.z, targetPos.z, t),
        );
        pathGroup.add(dot);
      }
    };

    /**
     * Rebuilds all 3D BCRS Machine Eco-Towers and surrounding Singapore park trees whenever the
     * user changes origin neighbourhood or machine telemetry refreshes.
     */
    const rebuildTowers = () => {
      while (towersGroup.children.length > 0) {
        const child = towersGroup.children[0];
        disposeObjectHierarchy(child);
        towersGroup.remove(child);
      }
      while (sceneryHost.children.length > 0) {
        const child = sceneryHost.children[0];
        disposeObjectHierarchy(child);
        sceneryHost.remove(child);
      }
      towerRigs.clear();
      towerPositions.clear();
      clickableProxies = [];

      const origin = userOriginRef.current;
      const visibleMachines = machinesRef.current.slice(0, cfg.maxVisibleMachines);
      const avoidPoints: Array<{ x: number; z: number }> = [];

      visibleMachines.forEach((machine, index) => {
        const projected = projectLatLngToWorld(origin, { lat: machine.lat, lng: machine.lng });
        // Ensure closest tower stands clearly at least 14m ahead so the user sees it in full majesty
        let px = projected.x;
        let pz = projected.z;
        const dist = Math.hypot(px, pz);
        if (dist < 13.5) {
          const fallbackAngle = index * 1.15 - 0.35;
          px = Math.sin(fallbackAngle) * 16;
          pz = -Math.cos(fallbackAngle) * 16;
        }

        const isFlagshipTower =
          index < 3 ||
          machine.estimatedBottlesRemaining >= 220 ||
          machine.id === selectedMachineIdRef.current;

        const rig = createBcrsMachineTower(machine, isFlagshipTower, !isSoftwareGl);
        rig.root.position.set(px, 0, pz);
        // Orient RVM front cabinet smoothly toward the Explorer origin
        rig.root.rotation.y = Math.atan2(-px, -pz);

        towersGroup.add(rig.root);
        towerRigs.set(machine.id, rig);
        towerPositions.set(machine.id, new THREE.Vector3(px, 0, pz));
        clickableProxies.push(rig.hitProxy);
        avoidPoints.push({ x: px, z: pz });
      });

      landscapeRig = createSingaporeLandscape(avoidPoints);
      sceneryHost.add(landscapeRig.root);

      // Reset Explorer to origin when neighbourhood changes
      if (!activeQuestRef.current) {
        avatarPos.set(0, 0, 0);
        avatar.root.position.set(0, 0, 0);
        gpsWalkDestination = null;
      }

      // Face camera toward the selected or nearest BCRS Tower on initial setup
      const initialTargetId = selectedMachineIdRef.current ?? visibleMachines[0]?.id ?? null;
      if (initialTargetId) {
        const tp = towerPositions.get(initialTargetId);
        if (tp) {
          const desiredYaw = Math.atan2(-(tp.x - avatarPos.x), -(tp.z - avatarPos.z));
          targetCameraYaw = desiredYaw;
          currentCameraYaw = desiredYaw;
          avatarFacingYaw = desiredYaw;
        }
      }

      rebuildWalkingBreadcrumbs();
    };

    /**
     * Smoothly swivels the third-person camera to face a specific BCRS Tower and highlights its
     * plaza ring and vertical sky-beam.
     */
    const focusMachine = (machineId: string) => {
      const targetPos = towerPositions.get(machineId);
      if (targetPos) {
        targetCameraYaw = Math.atan2(
          -(targetPos.x - avatarPos.x),
          -(targetPos.z - avatarPos.z),
        );
      }
      rebuildWalkingBreadcrumbs();
    };

    /**
     * Updates the 3D Explorer Avatar's walking target strictly from live device GPS fixes
     * (never from manual buttons, clicks, or keyboard keys).
     */
    const syncGpsAvatarTarget = () => {
      const quest = activeQuestRef.current;
      const liveGps = liveGpsPositionRef.current;

      if (quest) {
        const targetPos = towerPositions.get(quest.machineId);
        if (targetPos) {
          const dist = Math.hypot(targetPos.x, targetPos.z);
          const stopDist = Math.max(0, dist - 4.2);
          const ratio = (stopDist / Math.max(dist, 0.01)) * (quest.progressPct / 100);
          gpsWalkDestination = new THREE.Vector3(targetPos.x * ratio, 0, targetPos.z * ratio);
          targetCameraYaw = Math.atan2(-(targetPos.x - avatarPos.x), -(targetPos.z - avatarPos.z));
          rebuildWalkingBreadcrumbs();
          return;
        }
      }

      if (liveGps) {
        const projected = projectLatLngToWorld(userOriginRef.current, liveGps);
        const clamped = Math.min(115, Math.hypot(projected.x, projected.z));
        const angle = Math.atan2(projected.z, projected.x);
        gpsWalkDestination =
          clamped > 0.4
            ? new THREE.Vector3(Math.cos(angle) * clamped, 0, Math.sin(angle) * clamped)
            : new THREE.Vector3(0, 0, 0);
      }
      rebuildWalkingBreadcrumbs();
    };

    sceneControlRef.current = {
      rebuildTowers,
      focusMachine,
      resetCompassNorth: () => {
        logFunctionCall('BcrsThirdPersonWorld.resetCompassNorth', {});
        targetCameraYaw = 0;
      },
      syncGpsAvatarTarget,
    };

    // Build initial towers & scenery
    rebuildTowers();

    // Pointer Interaction: Horizontal drag = orbit camera; Tap BCRS Tower = view station info
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let lastPointerX = 0;
    let pointerTravel = 0;

    const onPointerDown = (ev: PointerEvent) => {
      isDragging = true;
      dragStartX = ev.clientX;
      dragStartY = ev.clientY;
      lastPointerX = ev.clientX;
      pointerTravel = 0;
      renderer.domElement.setPointerCapture(ev.pointerId);
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!isDragging) return;
      const dx = ev.clientX - lastPointerX;
      lastPointerX = ev.clientX;
      pointerTravel += Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY);
      targetCameraYaw -= dx * 0.0065;
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!isDragging) return;
      isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(ev.pointerId);
      } catch {
        // Ignore if pointer capture already ended
      }

      // Distinguish crisp tap/click (< 10px drag travel) from camera orbit swipe
      const totalMove = Math.hypot(ev.clientX - dragStartX, ev.clientY - dragStartY);
      if (totalMove < 10 && pointerTravel < 18) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(pointerNdc, camera);
        const towerHits = raycaster.intersectObjects(clickableProxies, false);

        if (towerHits.length > 0) {
          const hitId = towerHits[0].object.userData.machineId as string | undefined;
          if (hitId) {
            logFunctionCall('BcrsThirdPersonWorld.tapBcrsTower', { machineId: hitId });
            onSelectMachineRef.current(hitId);
            focusMachine(hitId);
            setInfoPanelMode('machine');
            return;
          }
        }

        // Tapping empty space simply closes any open info card (walking is GPS-only)
        setInfoPanelMode('closed');
      }
    };

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      isContextLost = true;
    };

    const onContextRestored = () => {
      isContextLost = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    // Responsive ResizeObserver
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(340, Math.floor(entry.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Software-WebGL fenceSync frame pacer vs native requestAnimationFrame
    let rafId = 0;
    const rawGl = renderer.getContext();
    const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && rawGl instanceof WebGL2RenderingContext;

    const scheduleNextFrame = (tickFn: () => void) => {
      if (destroyed) return;
      if (isSoftwareGl && isWebGL2) {
        const gl2 = rawGl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          rafId = window.setTimeout(() => {
            rafId = requestAnimationFrame(tickFn);
          }, 32);
          return;
        }
        gl2.flush();
        const pollSync = () => {
          if (destroyed) {
            gl2.deleteSync(sync);
            return;
          }
          const status = gl2.clientWaitSync(sync, 0, 0);
          if (status === gl2.TIMEOUT_EXPIRED) {
            rafId = requestAnimationFrame(pollSync);
          } else {
            gl2.deleteSync(sync);
            rafId = requestAnimationFrame(tickFn);
          }
        };
        rafId = requestAnimationFrame(pollSync);
      } else {
        rafId = requestAnimationFrame(tickFn);
      }
    };

    // Main Third-Person Game Loop
    let lastTimeMs = performance.now();
    let elapsedSec = 0;

    const tick = () => {
      if (destroyed) return;

      const nowMs = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTimeMs) / 1000));
      lastTimeMs = nowMs;
      elapsedSec += dt;

      if (!isContextLost) {
        // 1. Smoothly damp camera yaw
        const yawDiff = shortestAngleDelta(currentCameraYaw, targetCameraYaw);
        currentCameraYaw += yawDiff * (1 - Math.exp(-cfg.cameraDampLambda * dt));

        // Update compass indicator only when rounded degree shifts
        const compassVal = Math.round(((currentCameraYaw * 180) / Math.PI) % 360);
        if (Math.abs(compassVal - lastCompassRounded) >= 2) {
          lastCompassRounded = compassVal;
          setCompassDeg(compassVal);
        }

        // 2. Move Explorer Avatar smoothly toward the latest verified live GPS target only
        let isMoving = false;
        if (gpsWalkDestination) {
          _moveVec.subVectors(gpsWalkDestination, avatarPos);
          _moveVec.y = 0;
          const distRemaining = _moveVec.length();
          if (distRemaining > 0.25) {
            _moveVec.divideScalar(distRemaining);
            const step = Math.min(distRemaining, cfg.walkSpeedMetersPerSec * dt);
            avatarPos.addScaledVector(_moveVec, step);
            avatarFacingYaw = Math.atan2(-_moveVec.x, -_moveVec.z);
            isMoving = true;
          } else {
            gpsWalkDestination = null;
          }
        }

        // Keep Explorer inside playable island radius
        const radialDist = Math.hypot(avatarPos.x, avatarPos.z);
        if (radialDist > 120) {
          avatarPos.x = (avatarPos.x / radialDist) * 120;
          avatarPos.z = (avatarPos.z / radialDist) * 120;
        }

        // 3. Animate Explorer Avatar position, smooth facing rotation, and walking limbs
        avatar.root.position.set(avatarPos.x, 0, avatarPos.z);
        const facingDelta = shortestAngleDelta(avatar.bodyGroup.rotation.y, avatarFacingYaw);
        avatar.bodyGroup.rotation.y += facingDelta * (1 - Math.exp(-12 * dt));

        if (isMoving) {
          walkCycleTime += dt * 10.5;
          const swing = Math.sin(walkCycleTime) * 0.62;
          avatar.leftLeg.rotation.x = swing;
          avatar.rightLeg.rotation.x = -swing;
          avatar.leftArm.rotation.x = -swing * 0.72;
          avatar.rightArm.rotation.x = swing * 0.72;
          avatar.bodyGroup.position.y = Math.abs(Math.sin(walkCycleTime)) * 0.14;
        } else {
          const relax = 1 - Math.exp(-10 * dt);
          avatar.leftLeg.rotation.x *= 1 - relax;
          avatar.rightLeg.rotation.x *= 1 - relax;
          avatar.leftArm.rotation.x *= 1 - relax;
          avatar.rightArm.rotation.x *= 1 - relax;
          avatar.bodyGroup.position.y = Math.sin(elapsedSec * 2.2) * 0.03;
        }

        // Ground radar pulse expansion
        const pulseCycle = (elapsedSec * 0.45) % 1;
        const pulseScale = 0.35 + pulseCycle * 1.7;
        avatar.radarPulseRing.scale.set(pulseScale, pulseScale, 1);
        const pulseMat = avatar.radarPulseRing.material as THREE.MeshBasicMaterial;
        pulseMat.opacity = (1 - pulseCycle) * 0.5;

        // 4. Animate BCRS Eco-Tower rotating bottle/recycle beacons & selection halos
        const selectedId = selectedMachineIdRef.current;
        const activeQuestId = activeQuestRef.current?.machineId ?? null;
        towerRigs.forEach((rig, id) => {
          const isHighlighted = id === selectedId || id === activeQuestId;
          rig.beaconRotor.rotation.y = elapsedSec * (isHighlighted ? 2.1 : 1.05);
          rig.beaconRotor.position.y += Math.sin(elapsedSec * 2.6 + rig.root.position.x) * 0.0025;
          rig.selectionHalo.visible = isHighlighted;
          rig.beaconBeam.visible = isHighlighted;
          if (isHighlighted) {
            const haloScale = 1 + Math.sin(elapsedSec * 3.8) * 0.08;
            rig.selectionHalo.scale.set(haloScale, haloScale, 1);
          }
        });

        // 5. Animate Iconic Singapore Landscape (Singapore Flyer, SMRT MRT Train & Marina Bay water)
        if (landscapeRig) {
          landscapeRig.flyerWheel.rotation.z -= dt * cfg.landscape.flyerAngularSpeedRad;

          const maxSpan = cfg.landscape.mrtViaductHalfSpan - 18;
          landscapeRig.mrtTrain.position.x +=
            mrtTrainDirection * cfg.landscape.mrtTrainSpeedMetersPerSec * dt;
          if (landscapeRig.mrtTrain.position.x > maxSpan) {
            landscapeRig.mrtTrain.position.x = maxSpan;
            mrtTrainDirection = -1;
          } else if (landscapeRig.mrtTrain.position.x < -maxSpan) {
            landscapeRig.mrtTrain.position.x = -maxSpan;
            mrtTrainDirection = 1;
          }

          const waterMat = landscapeRig.waterMesh.material as THREE.MeshStandardMaterial;
          if (waterMat.map) {
            waterMat.map.offset.x = (elapsedSec * 0.018) % 1;
          }
          const merlionMat = landscapeRig.merlionWaterArc.material as THREE.MeshStandardMaterial;
          merlionMat.emissiveIntensity = 0.36 + Math.sin(elapsedSec * 4.5) * 0.14;
        }

        // Subtle sky drift
        skyDome.rotation.y = elapsedSec * 0.008;

        // 5. Update Third-Person Over-the-Shoulder Chase Camera
        const camSin = Math.sin(currentCameraYaw);
        const camCos = Math.cos(currentCameraYaw);
        _camDesired.set(
          avatarPos.x + camSin * cfg.cameraDistance,
          cfg.cameraHeight,
          avatarPos.z + camCos * cfg.cameraDistance,
        );
        camera.position.lerp(_camDesired, 1 - Math.exp(-cfg.cameraDampLambda * dt));

        _lookTarget.set(
          avatarPos.x - camSin * cfg.cameraLookAhead,
          2.6,
          avatarPos.z - camCos * cfg.cameraLookAhead,
        );
        camera.lookAt(_lookTarget);

        renderer.render(scene, camera);
      }

      scheduleNextFrame(tick);
    };

    scheduleNextFrame(tick);

    return () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      sceneControlRef.current = null;

      disposeObjectHierarchy(scene);
      skyTex.dispose();
      groundTex.dispose();
      envRT.dispose();
      renderer.dispose();
    };
  }, []);

  // Rebuild 3D BCRS Towers when user changes neighbourhood or machine feed updates
  useEffect(() => {
    sceneControlRef.current?.rebuildTowers();
  }, [machines, userOrigin]);

  // Swivel camera & breadcrumb path when user selects another BCRS station from the list
  useEffect(() => {
    if (selectedMachine?.id) {
      sceneControlRef.current?.focusMachine(selectedMachine.id);
    }
  }, [selectedMachine?.id]);

  // Animate 3D Explorer Avatar strictly when real GPS coordinates or GPS quest progress updates
  useEffect(() => {
    sceneControlRef.current?.syncGpsAvatarTarget();
  }, [activeQuest?.machineId, activeQuest?.progressPct, liveGpsPosition]);

  /**
   * Handles the bottom-center original ReturnRight Eco Action button (GPS-only walking):
   * - Starts a GPS Walk-to-Recycle Quest & activates live GPS if none is active.
   * - While walking via GPS (< 100%), enables GPS if needed or aims camera at the target tower.
   * - Completes check-in and awards Eco Coins once live GPS arrives within 80 m (100%).
   */
  const handleCenterEcoAction = () => {
    logFunctionCall('BcrsThirdPersonWorld.handleCenterEcoAction', {
      hasActiveQuest: Boolean(activeQuest),
      progressPct: activeQuest?.progressPct ?? 0,
      gpsStatus,
      selectedMachineId: selectedMachine?.id ?? null,
    });
    setInfoPanelMode('closed');

    if (activeQuest) {
      if (activeQuest.progressPct >= 100) {
        onCompleteWalkQuest();
      } else if (gpsStatus !== 'watching') {
        onEnableGpsTracking();
      } else {
        sceneControlRef.current?.focusMachine(activeQuest.machineId);
      }
      return;
    }

    if (selectedMachine) {
      onStartWalkQuest(selectedMachine);
    } else {
      onOpenRewardsModal();
    }
  };

  /**
   * Toggles the interactive 3D Walk info popover between closed, selected BCRS station info,
   * and the friendly How-to-Walk guide.
   *
   * @param mode - Target info panel mode (`machine`, `guide`, or `closed`).
   */
  const handleToggleInfoPanel = (mode: 'closed' | 'machine' | 'guide') => {
    logFunctionCall('BcrsThirdPersonWorld.handleToggleInfoPanel', {
      requestedMode: mode,
      currentMode: infoPanelMode,
    });
    setInfoPanelMode((prev) => (prev === mode ? 'closed' : mode));
  };

  const { t } = useLanguage();

  if (webglError) {
    return (
      <div className="flex h-[440px] flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <p className="text-sm font-semibold text-slate-900">{webglError}</p>
        <button
          type="button"
          onClick={onSwitchTo2DMap}
          className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
        >
          <MapIcon className="h-4 w-4" />
          <span>{t.world3d.map2d}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-[420px] w-full overflow-hidden bg-sky-200 sm:h-[510px] lg:h-[550px]">
      {/* Dedicated WebGL Mount Container */}
      <div
        ref={mountRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="3D Third-Person Singapore BCRS Walk-to-Recycle World"
      />

      {/* Top-Left: View Mode Switcher */}
      <div className="pointer-events-auto absolute left-2.5 top-2.5 z-10 flex items-center gap-1 rounded-xl border border-slate-200/90 bg-white/95 p-1 shadow-md sm:left-3 sm:top-3">
        <span className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-600 px-2.5 text-xs font-bold text-white sm:px-3">
          <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.world3d.walk3d}</span>
        </span>
        <button
          type="button"
          onClick={() => {
            logFunctionCall('BcrsThirdPersonWorld.onSwitchTo2DMap', {});
            onSwitchTo2DMap();
          }}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:px-3"
        >
          <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.world3d.map2d}</span>
        </button>
      </div>

      {/* Selected BCRS Station Callout (Zero overlap with right-side Compass & Info controls) */}
      {selectedMachine && (
        <div className="pointer-events-auto absolute left-2.5 top-16 z-10 max-w-[calc(100%-108px)] sm:left-1/2 sm:max-w-none sm:-translate-x-1/2">
          <button
            type="button"
            onClick={() => handleToggleInfoPanel('machine')}
            aria-label={`View info for ${selectedMachine.name}`}
            className={`flex max-w-full items-center gap-2 rounded-2xl border-2 bg-white px-3 py-1.5 text-left shadow-md transition-transform hover:scale-[1.02] active:scale-95 sm:px-3.5 sm:py-2 ${
              infoPanelMode === 'machine'
                ? 'border-emerald-600 ring-2 ring-emerald-200'
                : 'border-emerald-200 hover:border-emerald-400'
            }`}
          >
            <div className="min-w-0">
              <p className="truncate text-xs font-extrabold text-slate-900 sm:max-w-[240px]">
                {selectedMachine.name}
              </p>
              <p className="font-mono text-[11px] font-semibold tabular-nums text-emerald-700">
                {formatDistanceLabel(selectedMachine.distanceMeters)}
                {selectedCapacitySummary
                  ? ` · ${selectedCapacitySummary.remainingContainers} ${t.locator.leftSuffix}`
                  : ''}
              </p>
            </div>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-800">
              <Info className="h-4 w-4" aria-hidden="true" />
            </span>
          </button>
        </div>
      )}

      {/* Top-Right: Interactive Compass & Info Button (GPS lives in unified Map Header bar) */}
      <div className="pointer-events-auto absolute right-2.5 top-2.5 z-10 flex flex-col items-end gap-2 sm:right-3 sm:top-3">
        <button
          type="button"
          onClick={() => sceneControlRef.current?.resetCompassNorth()}
          title="Reset compass North (drag screen to rotate 3D view)"
          aria-label="Reset 3D compass North"
          className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-white bg-white shadow-md transition-transform hover:scale-105 active:scale-95 sm:h-12 sm:w-12"
        >
          <svg
            viewBox="0 0 36 36"
            className="h-6 w-6 transition-transform duration-150 sm:h-7 sm:w-7"
            style={{ transform: `rotate(${compassDeg}deg)` }}
            aria-hidden="true"
          >
            <polygon points="18,4 23,18 13,18" fill="#059669" />
            <polygon points="18,32 23,18 13,18" fill="#94A3B8" />
            <circle cx="18" cy="18" r="2.6" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" />
          </svg>
        </button>

        {/* Click-for-Info Button (Opens Station Info / 3D Walk Guide) */}
        <button
          type="button"
          onClick={() => handleToggleInfoPanel('guide')}
          aria-label="Open 3D Walk info and station details"
          className={`flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-bold shadow-md transition-colors sm:px-3 ${
            infoPanelMode !== 'closed'
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
          }`}
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.world3d.info}</span>
        </button>
      </div>

      {/* Interactive Click-for-Info Popover Overlay (Solid crisp white card — zero backdrop-blur) */}
      {infoPanelMode !== 'closed' && (
        <div
          role="dialog"
          aria-label={infoPanelMode === 'machine' ? t.world3d.stationInfo : t.world3d.howToTitle}
          className="pointer-events-auto absolute inset-x-3 top-1/2 z-30 mx-auto max-h-[84%] max-w-md -translate-y-1/2 overflow-y-auto rounded-3xl border-2 border-emerald-200 bg-white p-4 shadow-2xl sm:p-5"
        >
          {/* Popover Tab Header + Close Button */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="inline-flex rounded-xl bg-slate-100 p-1">
              {selectedMachine && (
                <button
                  type="button"
                  onClick={() => setInfoPanelMode('machine')}
                  className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                    infoPanelMode === 'machine'
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t.world3d.stationInfo}
                </button>
              )}
              <button
                type="button"
                onClick={() => setInfoPanelMode('guide')}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-bold transition-colors ${
                  infoPanelMode === 'guide'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.world3d.howToWalk}
              </button>
            </div>

            <button
              type="button"
              onClick={() => setInfoPanelMode('closed')}
              aria-label="Close info panel"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {infoPanelMode === 'machine' && selectedMachine && selectedCapacitySummary ? (
            <div className="mt-3.5 space-y-3">
              {/* Station Status & Name */}
              <div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span
                    className={`rounded-lg px-2 py-0.5 font-bold ${
                      selectedMachine.status === 'operational'
                        ? 'bg-emerald-100 text-emerald-800'
                        : selectedMachine.status === 'filling_fast'
                          ? 'bg-amber-100 text-amber-800'
                          : selectedMachine.status === 'full'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {t.machine.status[selectedMachine.status]}
                  </span>
                  <span className="font-mono text-slate-500">{selectedMachine.machineCode}</span>
                  <span className="text-slate-300">·</span>
                  <span className="font-semibold text-slate-600">{selectedMachine.region}</span>
                </div>
                <h3 className="mt-1.5 font-display text-base font-extrabold text-slate-900">
                  {selectedMachine.name}
                </h3>
              </div>

              {/* Address & Operating Hours */}
              <div className="space-y-1.5 rounded-2xl bg-slate-50 p-3 text-xs text-slate-700">
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>
                    {selectedMachine.address} · Singapore {selectedMachine.postalCode}
                  </span>
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>
                    {selectedMachine.operatingHours} · {selectedMachine.operator}
                  </span>
                </p>
              </div>

              {/* Combined Remaining Bottles & Cans Capacity Bar */}
              <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/60 p-3">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="text-sm font-extrabold text-slate-900">
                    <span className="font-mono text-lg tabular-nums">
                      {selectedCapacitySummary.remainingContainers.toLocaleString()}
                    </span>{' '}
                    {t.locator.bottlesCansLeft}
                  </p>
                  <span className="font-mono text-sm font-extrabold tabular-nums text-emerald-700">
                    {selectedMachine.status === 'maintenance'
                      ? t.locator.offline
                      : `${selectedCapacitySummary.remainingPct}% ${t.locator.leftSuffix}`}
                  </span>
                </div>
                <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white ring-1 ring-inset ring-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      selectedCapacitySummary.tone === 'emerald'
                        ? 'bg-emerald-500'
                        : selectedCapacitySummary.tone === 'amber'
                          ? 'bg-amber-500'
                          : selectedCapacitySummary.tone === 'red'
                            ? 'bg-red-500'
                            : 'bg-slate-400'
                    }`}
                    style={{ width: `${selectedCapacitySummary.remainingPct}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] font-medium text-slate-600">
                  {t.machine.plastic}: {selectedMachine.estimatedBottlesRemaining} ·{' '}
                  {t.machine.cans}: {selectedMachine.estimatedCansRemaining}
                </p>
              </div>

              {/* Distance & Eco Coins Reward + Friendly Action Buttons */}
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={
                    selectedMachine.status === 'maintenance' ||
                    selectedMachine.status === 'full'
                  }
                  onClick={() => {
                    if (activeQuest?.machineId === selectedMachine.id) {
                      handleCenterEcoAction();
                    } else {
                      setInfoPanelMode('closed');
                      onStartWalkQuest(selectedMachine);
                    }
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                >
                  <Footprints className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {activeQuest?.machineId === selectedMachine.id
                      ? activeQuest.progressPct >= 100
                        ? `${t.hud.claimCoins} +${activeQuest.rewardCoins}`
                        : gpsStatus !== 'watching'
                          ? t.hud.enableGps
                          : gpsDistanceToTargetMeters !== null
                            ? `${formatDistanceLabel(gpsDistanceToTargetMeters)} · GPS`
                            : `GPS ${activeQuest.progressPct}%`
                      : `${t.world3d.gpsWalk} (+${selectedWalkReward?.rewardCoins ?? 15})`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setInfoPanelMode('closed');
                    onSwitchTo2DMap();
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <MapIcon className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  <span>{t.world3d.map2d}</span>
                </button>
              </div>
            </div>
          ) : (
            /* Concise How-to-Walk Guide */
            <div className="mt-3 space-y-2.5">
              <h3 className="font-display text-base font-extrabold text-slate-900">
                {t.world3d.howToTitle}
              </h3>

              <ol className="space-y-1.5 text-xs text-slate-700">
                <li className="flex items-center gap-2.5 rounded-xl bg-emerald-50/70 p-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 font-mono text-xs font-extrabold text-white">
                    1
                  </span>
                  <span>
                    <strong className="text-slate-900">{t.world3d.step1Bold}</strong>{' '}
                    {t.world3d.step1Text}
                  </span>
                </li>
                <li className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-xs font-extrabold text-white">
                    2
                  </span>
                  <span>
                    <strong className="text-slate-900">{t.world3d.step2Bold}</strong>{' '}
                    {t.world3d.step2Text}
                  </span>
                </li>
                <li className="flex items-center gap-2.5 rounded-xl bg-slate-50 p-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-800 font-mono text-xs font-extrabold text-white">
                    3
                  </span>
                  <span>
                    <strong className="text-slate-900">{t.world3d.step3Bold}</strong>{' '}
                    {t.world3d.step3Text}
                  </span>
                </li>
                <li className="flex items-center gap-2.5 rounded-xl bg-amber-50/80 p-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 font-mono text-xs font-extrabold text-slate-950">
                    4
                  </span>
                  <span>
                    <strong className="text-slate-900">{t.world3d.step4Bold}</strong>{' '}
                    {t.world3d.step4Text}
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setInfoPanelMode('closed')}
                className="min-h-[44px] w-full rounded-2xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow-xs transition-colors hover:bg-emerald-700"
              >
                {t.world3d.gotIt}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left: Compact Explorer Portrait (Tight on mobile so it never clips center orb) */}
      <button
        type="button"
        onClick={() => {
          logFunctionCall('BcrsThirdPersonWorld.openRewardsFromPortrait', {});
          onOpenRewardsModal();
        }}
        className="pointer-events-auto absolute bottom-2.5 left-2.5 z-10 flex items-center gap-2 rounded-2xl border border-white/90 bg-white/95 p-1.5 pr-2.5 text-left shadow-lg transition-transform hover:scale-[1.02] active:scale-95 sm:bottom-3 sm:left-3 sm:gap-2.5 sm:p-2 sm:pr-3.5"
      >
        <div className="relative shrink-0">
          <EcoAvatar
            avatarId={profile.avatarId}
            avatarBg={profile.avatarBg}
            avatarAccessory={profile.avatarAccessory}
            size="sm"
          />
          <span className="absolute -bottom-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border border-white bg-slate-900 px-1 font-mono text-[10px] font-bold text-amber-300">
            {rankProgress.currentRank.tierLevel}
          </span>
        </div>

        <div className="min-w-0">
          <p className="max-w-[78px] truncate text-xs font-extrabold text-slate-900 sm:max-w-[130px]">
            {profile.displayName}
          </p>
          <p className="hidden max-w-[130px] truncate text-[10px] font-bold text-emerald-700 sm:block">
            {rankProgress.currentRank.name}
          </p>
          <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-slate-200 sm:w-24">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${rankProgress.progressPct}%` }}
            />
          </div>
          <p className="mt-0.5 font-mono text-[10px] font-semibold tabular-nums text-slate-600">
            {questState.ecoCoins} {t.world3d.coins}
            <span className="hidden sm:inline">
              {' '}
              · {(questState.totalStepsWalked + gpsWalkedSteps).toLocaleString()} {t.machine.steps}
            </span>
          </p>
        </div>
      </button>

      {/* Bottom-Center: Original ReturnRight SG Eco Action Orb (GPS-Only Walking) */}
      <div className="pointer-events-auto absolute bottom-3 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center">
        <button
          type="button"
          onClick={handleCenterEcoAction}
          aria-label={
            activeQuest
              ? activeQuest.progressPct >= 100
                ? 'Check in at BCRS Machine and claim Eco Coins'
                : gpsStatus !== 'watching'
                  ? 'Enable live GPS to walk to BCRS Machine'
                  : 'Walk physically via GPS toward BCRS Machine'
              : 'Start GPS Walk-to-Recycle Quest to selected BCRS Machine'
          }
          className={`group flex h-16 w-16 flex-col items-center justify-center rounded-full border-4 border-white shadow-xl transition-transform hover:scale-105 active:scale-95 ${
            activeQuest
              ? activeQuest.progressPct >= 100
                ? 'bg-amber-500 text-slate-950'
                : gpsStatus === 'watching'
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-800 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          {activeQuest ? (
            activeQuest.progressPct >= 100 ? (
              <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
            ) : gpsStatus !== 'watching' ? (
              <LocateFixed className="h-7 w-7" aria-hidden="true" />
            ) : (
              <Footprints className="h-7 w-7" aria-hidden="true" />
            )
          ) : (
            <Recycle className="h-7 w-7" aria-hidden="true" />
          )}
        </button>
        <span className="mt-1 rounded-md bg-slate-900/90 px-2 py-0.5 text-[10px] font-bold tracking-tight text-white shadow-xs">
          {activeQuest
            ? activeQuest.progressPct >= 100
              ? `${t.hud.claimCoins} +${activeQuest.rewardCoins}`
              : gpsStatus !== 'watching'
                ? t.hud.enableGps
                : gpsDistanceToTargetMeters !== null
                  ? `${formatDistanceLabel(gpsDistanceToTargetMeters)} · GPS`
                  : `GPS ${activeQuest.progressPct}%`
            : t.world3d.gpsWalk}
        </span>
      </div>

      {/* Bottom-Right: Compact Nearby BCRS Sightings Quick-Focus Bar (Opens Station Info) */}
      <div className="pointer-events-auto absolute bottom-3 right-3 z-10 hidden items-center gap-1.5 rounded-2xl border border-white/90 bg-white/95 p-1.5 shadow-lg sm:flex">
        {nearbySightings.map((station) => {
          const isSelected = selectedMachine?.id === station.id;
          const stationCap = getCombinedCapacitySummary(station);
          const dotColor =
            station.status === 'operational'
              ? 'bg-emerald-500'
              : station.status === 'filling_fast'
                ? 'bg-amber-500'
                : station.status === 'full'
                  ? 'bg-red-500'
                  : 'bg-slate-400';

          return (
            <button
              key={station.id}
              type="button"
              onClick={() => {
                logFunctionCall('BcrsThirdPersonWorld.selectNearbySighting', {
                  machineId: station.id,
                });
                onSelectMachine(station.id);
                sceneControlRef.current?.focusMachine(station.id);
                setInfoPanelMode('machine');
              }}
              title={`${station.name} — ${stationCap.remainingContainers} bottles & cans left (${stationCap.remainingPct}%)`}
              className={`flex min-h-[44px] min-w-[54px] flex-col items-center justify-center rounded-xl px-2 py-1 transition-colors ${
                isSelected
                  ? 'bg-emerald-50 ring-2 ring-emerald-500'
                  : 'bg-slate-50 hover:bg-slate-100'
              }`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${dotColor}`} />
              <span className="mt-0.5 font-mono text-[11px] font-bold tabular-nums text-slate-900">
                {stationCap.remainingContainers}
              </span>
              <span className="font-mono text-[9px] tabular-nums text-slate-500">
                {formatDistanceLabel(station.distanceMeters)}
              </span>
            </button>
          );
        })}
      </div>

    </div>
  );
}
