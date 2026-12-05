/**
 * @fileoverview Procedural 3D Models for the ReturnRight SG Third-Person Overworld.
 *
 * Constructs original, non-copyrighted composite `THREE.Group` models for Singapore's Walk-to-Recycle
 * third-person experience:
 * 1. **3D Explorer Avatar (`createExplorerAvatar`)**: Articulated pedestrian viewed from behind,
 *    complete with activewear jacket, cap, eco-backpack with recyclable bottle pocket, swinging
 *    arms & legs, contact shadow, and ground circular discovery radar ring.
 * 2. **3D Singapore BCRS Reverse Vending Machine Eco-Towers (`createBcrsMachineTower`)**: Original
 *    civic recycling kiosks & tall beacon towers replacing copyrighted game gyms — featuring a
 *    grounded plaza pad, metallic/emerald RVM cabinet with bottle/can intake slot, live translucent
 *    bin-capacity column, segmented eco-tower mast, hexagonal canopy, rotating geometric recycle
 *    ring, and invisible raycast hit proxy.
 * 3. **Singapore Tropical Scenery (`createSingaporeSceneryGroup`)**: Batched `InstancedMesh` rain
 *    trees and subtle heartland building silhouettes that frame the sunlit avenues cleanly.
 *
 * Use Cases:
 * - Rendering a playful, instantly readable third-person walking world where BCRS machines stand
 *   tall on the skyline and communicate live bin availability at a glance via emerald/amber/red
 *   lighting and fill gauges.
 */

import * as THREE from 'three';
import { APP_CONFIG } from '../config/appConfig.ts';
import type { BcrsMachineWithDistance, MachineStatus } from '../types/bcrs.ts';
import { logFunctionCall } from '../utils/logger.ts';

export interface ExplorerAvatarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  radarRing: THREE.Mesh;
  radarPulseRing: THREE.Mesh;
}

export interface BcrsTowerRig {
  machineId: string;
  root: THREE.Group;
  beaconRotor: THREE.Group;
  selectionHalo: THREE.Mesh;
  hitProxy: THREE.Mesh;
  beaconBeam: THREE.Mesh;
  baseHeight: number;
}

/**
 * Resolves the primary accent color hex for a BCRS machine's operational and capacity status.
 *
 * @param status - Current machine status (`operational`, `filling_fast`, `full`, `maintenance`).
 * @returns Hex color number for PBR accents and emissive indicators.
 */
export function getTowerStatusColorHex(status: MachineStatus): number {
  switch (status) {
    case 'operational':
      return 0x059669; // Civic emerald
    case 'filling_fast':
      return 0xf59e0b; // Amber warning
    case 'full':
      return 0xef4444; // Red full bin
    case 'maintenance':
    default:
      return 0x64748b; // Slate offline
  }
}

/**
 * Builds a composite, articulated 3D Explorer Avatar standing at `y = 0` with bottom-center ground
 * alignment, dressed in Singapore activewear with an eco-backpack and standing inside a ground
 * radar ring.
 *
 * @param enableShadows - Whether meshes should cast shadows (disabled on software WebGL).
 * @returns Rig references for walking limb animation and radar pulse effects.
 */
export function createExplorerAvatar(enableShadows: boolean): ExplorerAvatarRig {
  logFunctionCall('bcrsModels.createExplorerAvatar', { enableShadows });

  const root = new THREE.Group();
  root.name = 'ExplorerAvatarRoot';

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf4c29f, roughness: 0.72, metalness: 0.0 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.58, metalness: 0.06 });
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, metalness: 0.02 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78, metalness: 0.04 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.08 });
  const shoeSoleMat = new THREE.MeshStandardMaterial({ color: 0x34d399, roughness: 0.5, metalness: 0.05 });
  const packMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.12 });
  const packAccentMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x065f46,
    emissiveIntensity: 0.25,
    roughness: 0.35,
    metalness: 0.15,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.82, metalness: 0.0 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.55, metalness: 0.05 });

  // Ground contact shadow disc (always crisp even when real shadow maps are disabled)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.68, 24),
    new THREE.MeshBasicMaterial({
      color: 0x0f3d2e,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.025;
  root.add(shadowDisc);

  // Outer static radar ring on the ground
  const radarRadius = APP_CONFIG.world3d.radarRadiusMeters;
  const radarRing = new THREE.Mesh(
    new THREE.RingGeometry(radarRadius - 0.14, radarRadius, 48),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  radarRing.rotation.x = -Math.PI / 2;
  radarRing.position.y = 0.04;
  root.add(radarRing);

  // Expanding eco-discovery pulse ring
  const radarPulseRing = new THREE.Mesh(
    new THREE.RingGeometry(radarRadius * 0.42, radarRadius * 0.48, 40),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  radarPulseRing.rotation.x = -Math.PI / 2;
  radarPulseRing.position.y = 0.035;
  root.add(radarPulseRing);

  // Helper to build articulated leg with sneaker
  const buildLeg = (offsetX: number): THREE.Group => {
    const legGroup = new THREE.Group();
    legGroup.position.set(offsetX, 0.92, 0);

    const upperLeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.135, 0.52, 6, 12), pantsMat);
    upperLeg.position.y = -0.36;
    upperLeg.castShadow = enableShadows;
    legGroup.add(upperLeg);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.42), shoeMat);
    shoe.position.set(0, -0.81, -0.06);
    shoe.castShadow = enableShadows;
    legGroup.add(shoe);

    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.44), shoeSoleMat);
    sole.position.set(0, -0.89, -0.06);
    legGroup.add(sole);

    return legGroup;
  };

  const leftLeg = buildLeg(-0.2);
  const rightLeg = buildLeg(0.2);
  bodyGroup.add(leftLeg, rightLeg);

  // Torso (emerald activewear vest over crisp white tee)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.56, 8, 14), jacketMat);
  torso.position.y = 1.46;
  torso.scale.set(1.05, 1, 0.78);
  torso.castShadow = enableShadows;
  bodyGroup.add(torso);

  // Collar trim
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.12, 14), sleeveMat);
  collar.position.y = 1.92;
  bodyGroup.add(collar);

  // Articulated arms
  const buildArm = (offsetX: number): THREE.Group => {
    const armGroup = new THREE.Group();
    armGroup.position.set(offsetX, 1.78, 0);

    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.28, 6, 10), sleeveMat);
    sleeve.position.y = -0.18;
    sleeve.castShadow = enableShadows;
    armGroup.add(sleeve);

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.28, 6, 10), skinMat);
    forearm.position.y = -0.48;
    forearm.castShadow = enableShadows;
    armGroup.add(forearm);

    return armGroup;
  };

  const leftArm = buildArm(-0.44);
  const rightArm = buildArm(0.44);
  bodyGroup.add(leftArm, rightArm);

  // Eco-Backpack on the character's back (+Z faces behind the avatar when looking toward -Z)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.28), packMat);
  backpack.position.set(0, 1.5, 0.34);
  backpack.castShadow = enableShadows;
  bodyGroup.add(backpack);

  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.3), packAccentMat);
  packStripe.position.set(0, 1.62, 0.35);
  bodyGroup.add(packStripe);

  // Side transparent recyclable bottle tucked in backpack mesh pocket
  const bottleMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.26, 10),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.18,
      metalness: 0.05,
      transmission: 0.35,
      transparent: true,
      opacity: 0.85,
    }),
  );
  bottleMesh.position.set(0.32, 1.38, 0.34);
  bodyGroup.add(bottleMesh);

  // Head + Hair + Sun Cap
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 18, 16), skinMat);
  head.position.y = 2.24;
  head.castShadow = enableShadows;
  bodyGroup.add(head);

  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.315, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68), hairMat);
  hairBack.position.set(0, 2.27, 0.03);
  hairBack.castShadow = enableShadows;
  bodyGroup.add(hairBack);

  const capDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.325, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.45),
    capMat,
  );
  capDome.position.set(0, 2.31, 0);
  bodyGroup.add(capDome);

  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.26), capMat);
  capBrim.position.set(0, 2.32, -0.26);
  capBrim.rotation.x = 0.08;
  bodyGroup.add(capBrim);

  return {
    root,
    bodyGroup,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    radarRing,
    radarPulseRing,
  };
}

/**
 * Creates a crisp 2D canvas signage texture for the BCRS Reverse Vending Machine front panel,
 * displaying the ReturnRight SG identity, bottle/can intake graphic, and live slot count.
 *
 * @param machine - BCRS station telemetry for the panel readout.
 * @returns `THREE.CanvasTexture` applied to the kiosk cabinet screen.
 */
function createRvmScreenTexture(machine: BcrsMachineWithDistance): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep civic slate header + emerald readout
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, 0, 256, 256);

    const accent =
      machine.status === 'operational'
        ? '#10B981'
        : machine.status === 'filling_fast'
          ? '#F59E0B'
          : machine.status === 'full'
            ? '#EF4444'
            : '#64748B';

    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, 256, 56);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('BCRS MACHINE', 128, 36);

    // Circular bottle/can intake aperture graphic
    ctx.fillStyle = '#020617';
    ctx.beginPath();
    ctx.arc(128, 128, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.stroke();

    // Live remaining bottle count readout
    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 28px monospace';
    ctx.fillText(`${machine.estimatedBottlesRemaining} PET`, 128, 212);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '18px monospace';
    ctx.fillText('S$0.10 / RETURN', 128, 240);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds an original, non-copyrighted 3D Singapore BCRS Reverse Vending Machine Eco-Tower.
 * Flagship/high-capacity stations rise as tall civic Eco-Towers (analogous in skyline landmark
 * readability to the tall tower in the user's reference screenshot, but 100% original Singapore
 * recycling architecture: grounded RVM cabinet + translucent capacity cylinder + tiered eco-decks +
 * hexagonal return canopy + spinning recycle emblem).
 *
 * @param machine - Live Singapore BCRS station data.
 * @param isFlagshipTower - Whether to render the tall landmark Eco-Tower silhouette or compact kiosk.
 * @param enableShadows - Whether meshes should cast shadows.
 * @returns Tower rig with animated rotor, selection halo, beacon beam, and raycast hit proxy.
 */
export function createBcrsMachineTower(
  machine: BcrsMachineWithDistance,
  isFlagshipTower: boolean,
  enableShadows: boolean,
): BcrsTowerRig {
  const root = new THREE.Group();
  root.name = `BcrsTower_${machine.id}`;

  const accentHex = getTowerStatusColorHex(machine.status);
  const avgFillPct = (machine.plasticFillPct + machine.metalFillPct) / 2;
  const availRatio = Math.max(0.08, Math.min(1, 1 - avgFillPct / 100));

  const bodyWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.34,
    metalness: 0.18,
  });
  const chassisSlateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.42,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.22,
  });
  const brushedMetalMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.72,
  });

  // 1. Grounded Circular Civic Plaza Pad (y = 0 base)
  const padRadius = isFlagshipTower ? 2.55 : 1.75;
  const plazaPad = new THREE.Mesh(
    new THREE.CylinderGeometry(padRadius, padRadius + 0.25, 0.24, 24),
    bodyWhiteMat,
  );
  plazaPad.position.y = 0.12;
  plazaPad.receiveShadow = true;
  root.add(plazaPad);

  const plazaTrim = new THREE.Mesh(
    new THREE.RingGeometry(padRadius - 0.26, padRadius - 0.04, 24),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      side: THREE.DoubleSide,
    }),
  );
  plazaTrim.rotation.x = -Math.PI / 2;
  plazaTrim.position.y = 0.25;
  root.add(plazaTrim);

  // Selection highlight halo on ground (visible when machine is selected)
  const selectionHalo = new THREE.Mesh(
    new THREE.RingGeometry(padRadius + 0.35, padRadius + 0.85, 36),
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  selectionHalo.rotation.x = -Math.PI / 2;
  selectionHalo.position.y = 0.06;
  selectionHalo.visible = false;
  root.add(selectionHalo);

  // 2. Authentic BCRS Reverse Vending Machine Kiosk Cabinet at street level
  const cabinetW = isFlagshipTower ? 2.1 : 1.55;
  const cabinetH = isFlagshipTower ? 2.85 : 2.35;
  const cabinetD = isFlagshipTower ? 1.45 : 1.15;

  const rvmCabinet = new THREE.Mesh(
    new THREE.BoxGeometry(cabinetW, cabinetH, cabinetD),
    bodyWhiteMat,
  );
  rvmCabinet.position.y = 0.24 + cabinetH / 2;
  rvmCabinet.castShadow = enableShadows;
  rvmCabinet.receiveShadow = true;
  root.add(rvmCabinet);

  // Side accent trim frame on the RVM
  const rvmCrown = new THREE.Mesh(
    new THREE.BoxGeometry(cabinetW + 0.14, 0.28, cabinetD + 0.14),
    accentMat,
  );
  rvmCrown.position.y = 0.24 + cabinetH + 0.1;
  rvmCrown.castShadow = enableShadows;
  root.add(rvmCrown);

  // Front & back RVM interactive screen + bottle intake graphic so readable from any angle
  const screenTex = createRvmScreenTexture(machine);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    roughness: 0.25,
    metalness: 0.1,
  });
  const screenW = cabinetW * 0.72;
  const screenH = cabinetH * 0.66;
  const frontScreen = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), screenMat);
  frontScreen.position.set(0, 0.24 + cabinetH * 0.54, cabinetD / 2 + 0.02);
  root.add(frontScreen);

  const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(screenW, screenH), screenMat);
  backScreen.rotation.y = Math.PI;
  backScreen.position.set(0, 0.24 + cabinetH * 0.54, -cabinetD / 2 - 0.02);
  root.add(backScreen);

  // 3. Live Translucent Bin Capacity Gauge Pillar (mounted alongside RVM)
  const gaugeHeight = cabinetH * 0.82;
  const gaugeOuter = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.26, gaugeHeight, 14),
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.36,
      roughness: 0.15,
      metalness: 0.1,
    }),
  );
  gaugeOuter.position.set(cabinetW / 2 + 0.34, 0.24 + gaugeHeight / 2 + 0.12, 0);
  root.add(gaugeOuter);

  const gaugeFillH = Math.max(0.2, gaugeHeight * availRatio);
  const gaugeFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.2, gaugeFillH, 12),
    accentMat,
  );
  gaugeFill.position.set(cabinetW / 2 + 0.34, 0.24 + gaugeFillH / 2 + 0.12, 0);
  root.add(gaugeFill);

  // 4. Elevated BCRS Eco-Tower Mast & Canopy (Replaces copyrighted game Gym with civic eco-landmark)
  const mastHeight = isFlagshipTower ? 8.6 : 4.2;
  const mastBaseY = 0.24 + cabinetH + 0.24;

  const centralMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, mastHeight, 12),
    brushedMetalMat,
  );
  centralMast.position.y = mastBaseY + mastHeight / 2;
  centralMast.castShadow = enableShadows;
  root.add(centralMast);

  if (isFlagshipTower) {
    // Segmented Eco-Deck tiers along the tall mast (clean original hexagonal rings)
    const tierCount = 4;
    for (let i = 0; i < tierCount; i++) {
      const y = mastBaseY + 1.35 + i * 1.55;
      const deckPlate = new THREE.Mesh(
        new THREE.CylinderGeometry(1.18 - i * 0.08, 1.02 - i * 0.08, 0.22, 6),
        bodyWhiteMat,
      );
      deckPlate.position.y = y;
      deckPlate.castShadow = enableShadows;
      root.add(deckPlate);

      const deckBand = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22 - i * 0.08, 1.22 - i * 0.08, 0.07, 6),
        accentMat,
      );
      deckBand.position.y = y + 0.03;
      root.add(deckBand);
    }

    // Crown Hexagonal Eco-Canopy Roof (original Singapore emerald & white architectural terrace)
    const canopyY = mastBaseY + mastHeight;
    const canopyBase = new THREE.Mesh(
      new THREE.CylinderGeometry(2.05, 2.65, 0.72, 6),
      bodyWhiteMat,
    );
    canopyBase.position.y = canopyY;
    canopyBase.castShadow = enableShadows;
    root.add(canopyBase);

    const canopyStripe = new THREE.Mesh(
      new THREE.CylinderGeometry(2.38, 2.72, 0.22, 6),
      accentMat,
    );
    canopyStripe.position.y = canopyY - 0.18;
    root.add(canopyStripe);

    const pedestalTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.2, 0.42, 16),
      chassisSlateMat,
    );
    pedestalTop.position.y = canopyY + 0.56;
    root.add(pedestalTop);
  }

  // 5. Spinning Top Eco-Recycle Beacon Sculpture (100% original geometric bottle + eco-halo)
  const beaconRotor = new THREE.Group();
  const rotorY = isFlagshipTower ? mastBaseY + mastHeight + 1.95 : mastBaseY + mastHeight + 0.95;
  beaconRotor.position.y = rotorY;

  const haloRadius = isFlagshipTower ? 1.55 : 0.92;
  const outerHalo = new THREE.Mesh(
    new THREE.TorusGeometry(haloRadius, isFlagshipTower ? 0.14 : 0.1, 12, 32),
    accentMat,
  );
  beaconRotor.add(outerHalo);

  // Stylized floating recyclable PET bottle silhouette inside the eco-ring
  const bottleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isFlagshipTower ? 0.36 : 0.22,
      isFlagshipTower ? 0.38 : 0.24,
      isFlagshipTower ? 1.15 : 0.72,
      14,
    ),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.35,
      roughness: 0.2,
      metalness: 0.15,
    }),
  );
  beaconRotor.add(bottleBody);

  const bottleShoulder = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isFlagshipTower ? 0.16 : 0.1,
      isFlagshipTower ? 0.36 : 0.22,
      isFlagshipTower ? 0.35 : 0.22,
      14,
    ),
    bodyWhiteMat,
  );
  bottleShoulder.position.y = isFlagshipTower ? 0.74 : 0.46;
  beaconRotor.add(bottleShoulder);

  const bottleCap = new THREE.Mesh(
    new THREE.CylinderGeometry(
      isFlagshipTower ? 0.18 : 0.11,
      isFlagshipTower ? 0.18 : 0.11,
      isFlagshipTower ? 0.18 : 0.12,
      12,
    ),
    accentMat,
  );
  bottleCap.position.y = isFlagshipTower ? 0.98 : 0.61;
  beaconRotor.add(bottleCap);

  root.add(beaconRotor);

  // Subtle vertical sky-beam shown only when this tower is selected or an active walk target
  const totalHeight = rotorY + (isFlagshipTower ? 2.2 : 1.4);
  const beaconBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 1.35, 22, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconBeam.position.y = 11.2;
  beaconBeam.visible = false;
  root.add(beaconBeam);

  // 6. Invisible generous raycast hitbox so mobile taps easily select any tower
  const hitProxy = new THREE.Mesh(
    new THREE.CylinderGeometry(padRadius + 1.1, padRadius + 1.1, totalHeight + 1.5, 10),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.y = (totalHeight + 1.5) / 2;
  hitProxy.userData.machineId = machine.id;
  root.add(hitProxy);

  return {
    machineId: machine.id,
    root,
    beaconRotor,
    selectionHalo,
    hitProxy,
    beaconBeam,
    baseHeight: totalHeight,
  };
}

/**
 * Generates batched `InstancedMesh` tropical Singapore rain trees and subtle heartland building
 * footprint blocks across the neighbourhood, keeping draw calls minimal while creating lush
 * spatial depth down the avenues.
 *
 * @param avoidPositions - World `(x, z)` coordinates of BCRS towers and player origin to keep clear.
 * @returns `THREE.Group` containing instanced tree trunks, canopies, and low-poly HDB blocks.
 */
export function createSingaporeSceneryGroup(
  avoidPositions: Array<{ x: number; z: number }>,
): THREE.Group {
  logFunctionCall('bcrsModels.createSingaporeSceneryGroup', {
    avoidCount: avoidPositions.length,
  });

  const group = new THREE.Group();
  group.name = 'SingaporeSceneryGroup';

  // Deterministic pseudo-random generator for reproducible Singapore park layout
  let seed = 13521;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const isNearAvoid = (x: number, z: number, minDist: number): boolean => {
    if (Math.hypot(x, z) < 9.5) return true;
    for (const pt of avoidPositions) {
      if (Math.hypot(x - pt.x, z - pt.z) < minDist) return true;
    }
    return false;
  };

  // 1. Instanced Tropical Rain Trees (trunks + layered crowns)
  const treeCoords: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 160 && treeCoords.length < 95; i++) {
    const angle = nextRand() * Math.PI * 2;
    const radius = 12 + nextRand() * 135;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (isNearAvoid(x, z, 7.5)) continue;
    treeCoords.push({
      x,
      z,
      scale: 0.8 + nextRand() * 0.75,
      rot: nextRand() * Math.PI * 2,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.3, 1.9, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78553a, roughness: 0.9, metalness: 0.0 });
  const crownGeo = new THREE.DodecahedronGeometry(1.45, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.78, metalness: 0.02 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeCoords.length);

  const dummy = new THREE.Object3D();
  const colorVar = new THREE.Color();

  treeCoords.forEach((t, idx) => {
    dummy.position.set(t.x, 0.95 * t.scale, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(t.x, 2.55 * t.scale, t.z);
    dummy.scale.set(t.scale * 1.12, t.scale * 0.82, t.scale * 1.12);
    dummy.updateMatrix();
    crownInst.setMatrixAt(idx, dummy.matrix);

    // Subtle foliage hue variation (sunny emerald to tropical lime)
    colorVar.setHSL(0.37 + (idx % 5) * 0.014, 0.62, 0.42 + (idx % 3) * 0.04);
    crownInst.setColorAt(idx, colorVar);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;

  group.add(trunkInst, crownInst);

  // 2. Subtle Low-Profile Singapore Neighbourhood Building Pads (soft translucent civic blocks)
  const blockCoords: Array<{ x: number; z: number; w: number; h: number; d: number; rot: number }> = [];
  for (let i = 0; i < 70 && blockCoords.length < 36; i++) {
    const angle = nextRand() * Math.PI * 2;
    const radius = 26 + nextRand() * 115;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (isNearAvoid(x, z, 11)) continue;
    blockCoords.push({
      x,
      z,
      w: 4.5 + nextRand() * 5.5,
      h: 1.4 + nextRand() * 2.4,
      d: 3.8 + nextRand() * 4.8,
      rot: Math.floor(nextRand() * 4) * (Math.PI / 2),
    });
  }

  const blockGeo = new THREE.BoxGeometry(1, 1, 1);
  const blockMat = new THREE.MeshStandardMaterial({
    color: 0xd1fae5,
    roughness: 0.72,
    metalness: 0.04,
  });
  const blockInst = new THREE.InstancedMesh(blockGeo, blockMat, blockCoords.length);

  blockCoords.forEach((b, idx) => {
    dummy.position.set(b.x, b.h / 2, b.z);
    dummy.rotation.set(0, b.rot, 0);
    dummy.scale.set(b.w, b.h, b.d);
    dummy.updateMatrix();
    blockInst.setMatrixAt(idx, dummy.matrix);
  });
  blockInst.instanceMatrix.needsUpdate = true;

  group.add(blockInst);

  return group;
}
