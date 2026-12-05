/**
 * @fileoverview Procedural 3D Singapore Landscape, Landmarks & Heartland Streetscape Builder.
 *
 * Transforms the ReturnRight SG 3D Walk-to-Recycle overworld into an unmistakable, sunlit
 * Singapore Garden City environment using 100% procedural Three.js composite `THREE.Group` models,
 * `CanvasTexture` signage/facades, and batched `InstancedMesh` tropical flora — with zero external
 * file dependencies (zero 404 risk) and clean disposal support.
 *
 * Included Singapore Architectural & Natural Elements:
 * 1. **Marina Bay Waterfront & Merlion Park**: Glistening turquoise bay water, stepped white
 *    seawall promenade, and a composite Merlion sculpture spouting an arched water stream.
 * 2. **Marina Bay Sands Skyline & ArtScience Lotus**: Three sculpted twin-leg curved glass towers
 *    crowned by the cantilevered SkyPark boat deck, infinity pool shimmer, rooftop palms, and the
 *    adjacent white lotus-petal museum dome.
 * 3. **Gardens by the Bay Supertree Grove**: Five flared vertical-garden Supertrees (`LatheGeometry`)
 *    with magenta-violet bionic canopies and a curving elevated OCBC Skyway arch (`TubeGeometry`).
 * 4. **Singapore Flyer (Animated)**: Giant structural observation wheel with A-frame supports,
 *    radial spokes, and 18 glass viewing capsules that smoothly revolve in the render loop.
 * 5. **Esplanade Twin Geodesic Domes**: Iconic spiky metallic waterfront theatre domes.
 * 6. **Elevated SMRT MRT Viaduct & Gliding Train (Animated)**: Raised concrete viaduct piers with
 *    a sleek white-and-emerald MRT train gliding across the horizon.
 * 7. **Singapore HDB Heartland Blocks**: Colourful pastel apartment blocks with open ground-floor
 *    void decks, procedural window facades, rooftop water tanks, and bold block numbers (`BLK 108`).
 * 8. **Heritage Peranakan Shophouses**: Pastel two-storey Chinatown / Joo Chiat terrace rows with
 *    terracotta roofs and five-foot-way colonnades.
 * 9. **Covered Linkways, Bus Stop Shelters & Garden City Flora**: Signature green-roofed sheltered
 *    walkways, orange/emerald Singapore bus stops, instanced umbrella rain trees, coastal palms,
 *    and vibrant magenta bougainvillea shrubs.
 *
 * Use Cases:
 * - Mounted inside `BcrsThirdPersonWorld.tsx` around projected live Singapore BCRS Eco-Towers so
 *   kids, seniors, and residents feel immersed in Singapore while walking to recycle.
 */

import * as THREE from 'three';
import { APP_CONFIG } from '../config/appConfig.ts';
import { logFunctionCall } from '../utils/logger.ts';

export interface SingaporeLandscapeRig {
  root: THREE.Group;
  flyerWheel: THREE.Group;
  mrtTrain: THREE.Group;
  merlionWaterArc: THREE.Mesh;
  waterMesh: THREE.Mesh;
}

/**
 * Generates a procedural sunlit architectural window-grid texture for Marina Bay glass towers
 * and Singapore HDB apartment facades.
 *
 * @param baseHex - Primary facade wall colour hex string.
 * @param accentHex - Secondary stripe or trim colour hex string.
 * @param windowHex - Glass pane colour hex string.
 * @param blockNumber - Optional bold HDB block number stamped near the roofline (e.g. `108`).
 * @returns Configured `THREE.CanvasTexture` in `SRGBColorSpace`.
 */
function createFacadeTexture(
  baseHex: string,
  accentHex: string,
  windowHex: string,
  blockNumber?: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 512);

    // Signature Singapore HDB colour accent stripe near top and side stairwell
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 0, 256, 52);
    ctx.fillRect(0, 440, 256, 22);
    ctx.fillRect(114, 52, 28, 390);

    // Crisp horizontal balcony ledges & recessed residential windows
    const rows = 10;
    const cols = 4;
    for (let r = 0; r < rows; r++) {
      const y = 70 + r * 36;
      // Balcony shadow ledge
      ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
      ctx.fillRect(10, y + 22, 236, 4);

      for (let c = 0; c < cols; c++) {
        const x = c < 2 ? 18 + c * 46 : 154 + (c - 2) * 46;
        ctx.fillStyle = windowHex;
        ctx.fillRect(x, y, 34, 20);
        // Subtle sunlit glass highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(x + 3, y + 3, 12, 6);
      }
    }

    // Iconic Singapore HDB Block Number plate near roof corner
    if (blockNumber) {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.roundRect(156, 8, 86, 36, 6);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(blockNumber, 199, 34);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a reflective blue-cyan curtain-wall texture for Marina Bay Sands & CBD skyscrapers.
 *
 * @returns Configured `THREE.CanvasTexture` in `SRGBColorSpace`.
 */
function createSkyscraperGlassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#BAE6FD');
    grad.addColorStop(0.5, '#38BDF8');
    grad.addColorStop(1, '#0369A1');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 512);

    // Structural horizontal floor spandrels & vertical mullions
    ctx.fillStyle = 'rgba(255, 255, 255, 0.38)';
    for (let y = 0; y < 512; y += 22) {
      ctx.fillRect(0, y, 256, 3);
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    for (let x = 0; x < 256; x += 28) {
      ctx.fillRect(x, 0, 2, 512);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle shimmering turquoise water surface texture for Marina Bay.
 *
 * @returns Configured repeating `THREE.CanvasTexture` in `SRGBColorSpace`.
 */
function createMarinaWaterTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0, '#0EA5E9');
    grad.addColorStop(0.5, '#22C7D6');
    grad.addColorStop(1, '#38BDF8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 42; i++) {
      const rx = (i * 97) % 480;
      const ry = (i * 53) % 490;
      const rw = 24 + (i % 5) * 10;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.quadraticCurveTo(rx + rw * 0.5, ry - 5, rx + rw, ry);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Builds the iconic Marina Bay Sands integrated resort (3 curved twin-leg towers, cantilevered
 * SkyPark boat deck, turquoise infinity pool, and adjacent white ArtScience lotus dome).
 *
 * @param glassTex - Reusable skyscraper glass `CanvasTexture`.
 * @returns Grounded composite `THREE.Group` pivoted at bottom-center (`y = 0`).
 */
function createMarinaBaySandsLandmark(glassTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MarinaBaySandsLandmark';

  const glassMat = new THREE.MeshStandardMaterial({
    map: glassTex,
    roughness: 0.22,
    metalness: 0.55,
  });
  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xf1f5f9,
    roughness: 0.62,
    metalness: 0.12,
  });
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.45,
  });
  const poolMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: 0x0891b2,
    emissiveIntensity: 0.28,
    roughness: 0.15,
    metalness: 0.25,
  });
  const gardenGreenMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    roughness: 0.78,
    metalness: 0.02,
  });

  // Grounded waterfront podium plinth
  const podium = new THREE.Mesh(new THREE.BoxGeometry(36, 3.2, 12), concreteMat);
  podium.position.y = 1.6;
  group.add(podium);

  // Three iconic twin-leg slanted MBS towers
  const towerXs = [-11.5, 0, 11.5];
  towerXs.forEach((tx) => {
    // North vertical leg
    const northLeg = new THREE.Mesh(new THREE.BoxGeometry(6.2, 34, 3.6), glassMat);
    northLeg.position.set(tx, 17, -1.5);
    group.add(northLeg);

    // South slanted curved-feel leg leaning inward toward top
    const southLeg = new THREE.Mesh(new THREE.BoxGeometry(6.0, 34.6, 3.2), glassMat);
    southLeg.position.set(tx, 17, 2.3);
    southLeg.rotation.x = -0.095;
    group.add(southLeg);

    // Architectural white vertical edge fins
    const finL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 34.4, 7.6), concreteMat);
    finL.position.set(tx - 3.2, 17.2, 0.3);
    group.add(finL);

    const finR = new THREE.Mesh(new THREE.BoxGeometry(0.45, 34.4, 7.6), concreteMat);
    finR.position.set(tx + 3.2, 17.2, 0.3);
    group.add(finR);
  });

  // Sculpted cantilevered SkyPark boat-shaped deck crowning all three towers
  const boatShape = new THREE.Shape();
  boatShape.moveTo(-22, -4.4);
  boatShape.lineTo(15, -4.6);
  boatShape.quadraticCurveTo(26.5, -3.5, 29.5, 0);
  boatShape.quadraticCurveTo(26.5, 3.5, 15, 4.6);
  boatShape.lineTo(-22, 4.4);
  boatShape.quadraticCurveTo(-24.5, 0, -22, -4.4);

  const deckGeo = new THREE.ExtrudeGeometry(boatShape, {
    depth: 2.3,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.35,
    bevelSegments: 2,
  });
  deckGeo.rotateX(Math.PI / 2);
  const skyParkDeck = new THREE.Mesh(deckGeo, hullMat);
  skyParkDeck.position.set(1.5, 36.2, 0.2);
  group.add(skyParkDeck);

  // Turquoise Infinity Pool strip atop the SkyPark
  const infinityPool = new THREE.Mesh(new THREE.BoxGeometry(27, 0.25, 2.2), poolMat);
  infinityPool.position.set(-2.5, 36.65, -1.6);
  group.add(infinityPool);

  // Rooftop sky-garden foliage puffs
  for (let i = 0; i < 6; i++) {
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), gardenGreenMat);
    shrub.position.set(-14 + i * 6.5, 37.1, 1.8);
    group.add(shrub);
  }

  // Adjacent ArtScience Museum white lotus flower petals
  const lotusGroup = new THREE.Group();
  lotusGroup.position.set(27, 0, 9.5);
  const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5.2, 2.4, 14), concreteMat);
  lotusBase.position.y = 1.2;
  lotusGroup.add(lotusBase);

  const petalCount = 8;
  for (let p = 0; p < petalCount; p++) {
    const angle = (p / petalCount) * Math.PI * 2;
    const petalH = p % 2 === 0 ? 7.8 : 6.2;
    const petal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 2.1, petalH, 6),
      concreteMat,
    );
    petal.position.set(Math.cos(angle) * 3.1, 4.6, Math.sin(angle) * 3.1);
    petal.rotation.z = -Math.cos(angle) * 0.42;
    petal.rotation.x = Math.sin(angle) * 0.42;
    lotusGroup.add(petal);
  }
  group.add(lotusGroup);

  return group;
}

/**
 * Builds the Gardens by the Bay Supertree Grove with flared bionic vertical-garden trunks,
 * magenta-violet canopies, and the elevated curved OCBC Skyway arch.
 *
 * @returns Grounded composite `THREE.Group` of 5 Supertrees and Skyway bridge.
 */
function createSupertreeGroveLandmark(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'SupertreeGroveLandmark';

  // Flared Supertree profile revolved via LatheGeometry
  const supertreePoints = [
    new THREE.Vector2(1.45, 0),
    new THREE.Vector2(1.05, 2.2),
    new THREE.Vector2(0.82, 5.5),
    new THREE.Vector2(0.95, 9.0),
    new THREE.Vector2(1.85, 11.4),
    new THREE.Vector2(4.4, 13.0),
    new THREE.Vector2(5.1, 13.6),
    new THREE.Vector2(3.6, 13.8),
    new THREE.Vector2(0.4, 12.6),
  ];
  const trunkGeo = new THREE.LatheGeometry(supertreePoints, 14);

  const trunkGardenMat = new THREE.MeshStandardMaterial({
    color: 0x15803d,
    roughness: 0.8,
    metalness: 0.05,
  });
  const canopyMagentaMat = new THREE.MeshStandardMaterial({
    color: 0xd946ef,
    emissive: 0xa21caf,
    emissiveIntensity: 0.22,
    roughness: 0.35,
    metalness: 0.3,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.3,
    metalness: 0.65,
  });

  const placements = [
    { x: 0, z: 0, scale: 1.48 },
    { x: -11.5, z: 4.5, scale: 1.15 },
    { x: 11.5, z: 3.5, scale: 1.2 },
    { x: -6.5, z: -8.5, scale: 0.96 },
    { x: 8.0, z: -7.5, scale: 1.02 },
  ];

  placements.forEach((p) => {
    const tree = new THREE.Group();
    tree.position.set(p.x, 0, p.z);
    tree.scale.setScalar(p.scale);

    const body = new THREE.Mesh(trunkGeo, trunkGardenMat);
    tree.add(body);

    const canopyRing = new THREE.Mesh(
      new THREE.TorusGeometry(4.65, 0.32, 8, 20),
      canopyMagentaMat,
    );
    canopyRing.rotation.x = Math.PI / 2;
    canopyRing.position.y = 13.55;
    tree.add(canopyRing);

    const solarCrown = new THREE.Mesh(
      new THREE.CylinderGeometry(3.9, 1.9, 0.45, 12),
      canopyMagentaMat,
    );
    solarCrown.position.y = 13.4;
    tree.add(solarCrown);

    group.add(tree);
  });

  // Curved OCBC Skyway aerial walkway linking central and left Supertrees
  const skywayCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-11.5, 10.5, 4.5),
    new THREE.Vector3(-5.8, 11.4, 3.6),
    new THREE.Vector3(0, 12.2, 0),
    new THREE.Vector3(6.2, 11.4, 2.4),
    new THREE.Vector3(11.5, 10.8, 3.5),
  ]);
  const skywayMesh = new THREE.Mesh(
    new THREE.TubeGeometry(skywayCurve, 24, 0.42, 8, false),
    steelMat,
  );
  group.add(skywayMesh);

  return group;
}

/**
 * Builds the animated Singapore Flyer giant observation wheel with A-frame steel legs, twin
 * structural rims, tension spokes, and 18 viewing capsules.
 *
 * @returns Object containing the grounded landmark group and rotating `wheelGroup`.
 */
function createSingaporeFlyerLandmark(): { group: THREE.Group; wheelGroup: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'SingaporeFlyerLandmark';

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.28,
    metalness: 0.62,
  });
  const terminalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.52,
    metalness: 0.16,
  });
  const capsuleMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.18,
    roughness: 0.18,
    metalness: 0.45,
  });

  // Ground terminal podium
  const terminal = new THREE.Mesh(new THREE.BoxGeometry(16, 3.5, 9), terminalMat);
  terminal.position.y = 1.75;
  group.add(terminal);

  // Twin A-frame support legs
  const hubY = 23;
  [-1, 1].forEach((sideZ) => {
    [-1, 1].forEach((sideX) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.72, 24.5, 10), steelMat);
      leg.position.set(sideX * 4.4, 12, sideZ * 2.3);
      leg.rotation.z = sideX * 0.34;
      group.add(leg);
    });
  });

  // Hub axle
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 6.2, 16), steelMat);
  axle.rotation.x = Math.PI / 2;
  axle.position.y = hubY;
  group.add(axle);

  // Rotating wheel assembly
  const wheelGroup = new THREE.Group();
  wheelGroup.position.y = hubY;

  const wheelRadius = 17.5;
  [-1.1, 1.1].forEach((zOff) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelRadius, 0.35, 10, 40), steelMat);
    rim.position.z = zOff;
    wheelGroup.add(rim);
  });

  // Radial spokes + 18 viewing capsules around outer rim
  const capsuleCount = 18;
  for (let i = 0; i < capsuleCount; i++) {
    const angle = (i / capsuleCount) * Math.PI * 2;
    const cx = Math.cos(angle) * wheelRadius;
    const cy = Math.sin(angle) * wheelRadius;

    if (i % 2 === 0) {
      const spoke = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.11, wheelRadius * 2, 6),
        steelMat,
      );
      spoke.rotation.z = angle;
      wheelGroup.add(spoke);
    }

    const capsule = new THREE.Mesh(new THREE.CapsuleGeometry(0.72, 1.45, 6, 10), capsuleMat);
    capsule.rotation.x = Math.PI / 2;
    capsule.position.set(cx, cy, 0);
    wheelGroup.add(capsule);
  }

  group.add(wheelGroup);
  return { group, wheelGroup };
}

/**
 * Builds Singapore's beloved Merlion statue overlooking Marina Bay with an arched spouting
 * water jet (`TubeGeometry`) splashing into the turquoise bay.
 *
 * @returns Object containing the grounded Merlion landmark group and animated water arc mesh.
 */
function createMerlionParkLandmark(): { group: THREE.Group; waterArc: THREE.Mesh } {
  const group = new THREE.Group();
  group.name = 'MerlionParkLandmark';

  const marbleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.08,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.72,
    metalness: 0.05,
  });
  const waterJetMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.82,
    roughness: 0.12,
    metalness: 0.1,
  });

  // Stepped waterfront promenade pier & waves plinth
  const pier = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 1.1, 18), plinthMat);
  pier.position.y = 0.55;
  group.add(pier);

  const waveBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 2.2, 14), marbleMat);
  waveBase.position.y = 2.1;
  group.add(waveBase);

  // Sculpted Merlion fish-tail body rising gracefully
  const tailBody = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 2.2, 5.2, 14), marbleMat);
  tailBody.position.set(0, 5.4, 0.2);
  tailBody.rotation.x = -0.14;
  group.add(tailBody);

  // Lion mane & head facing out over Marina Bay (-Z / +Z depending on orientation)
  const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15, 1), marbleMat);
  mane.position.set(0, 8.5, -0.35);
  mane.scale.set(1.05, 1.15, 0.92);
  group.add(mane);

  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.25, 1.75), marbleMat);
  snout.position.set(0, 8.35, -1.6);
  group.add(snout);

  // Spouting arched water stream curving cleanly into the bay
  const spoutCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 8.2, -2.35),
    new THREE.Vector3(0, 8.5, -6.2),
    new THREE.Vector3(0, 5.4, -10.8),
    new THREE.Vector3(0, 0.4, -13.8),
  ]);
  const waterArc = new THREE.Mesh(
    new THREE.TubeGeometry(spoutCurve, 24, 0.34, 8, false),
    waterJetMat,
  );
  group.add(waterArc);

  // Splash foam ring at impact point
  const splashRing = new THREE.Mesh(
    new THREE.RingGeometry(0.8, 2.3, 20),
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.set(0, 0.16, -13.8);
  group.add(splashRing);

  return { group, waterArc };
}

/**
 * Builds the Esplanade ("The Durian") twin faceted metallic waterfront theatre domes.
 *
 * @returns Grounded composite `THREE.Group`.
 */
function createEsplanadeDomesLandmark(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'EsplanadeDomesLandmark';

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.68,
    flatShading: true,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.65,
    metalness: 0.25,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(22, 1.8, 12), baseMat);
  plinth.position.y = 0.9;
  group.add(plinth);

  [-5.6, 5.6].forEach((dx) => {
    const dome = new THREE.Mesh(
      new THREE.IcosahedronGeometry(5.6, 1),
      shellMat,
    );
    dome.scale.set(1.05, 0.78, 1.25);
    dome.position.set(dx, 2.2, 0);
    group.add(dome);
  });

  return group;
}

/**
 * Builds Singapore's elevated SMRT MRT viaduct with concrete piers, twin guide rails, and an
 * animated white-and-emerald MRT train car set gliding smoothly along the skyline.
 *
 * @returns Object with grounded viaduct group and movable `trainGroup`.
 */
function createElevatedMrtViaduct(): { group: THREE.Group; trainGroup: THREE.Group } {
  const group = new THREE.Group();
  group.name = 'ElevatedMrtViaduct';

  const { mrtViaductHalfSpan } = APP_CONFIG.world3d.landscape;
  const spanLength = mrtViaductHalfSpan * 2;
  const deckY = 7.4;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.78,
    metalness: 0.06,
  });
  const railAccentMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.45,
    metalness: 0.15,
  });

  // Main elevated viaduct deck beam & emerald East-West Line stripe
  const deck = new THREE.Mesh(new THREE.BoxGeometry(spanLength, 1.2, 4.4), concreteMat);
  deck.position.y = deckY;
  group.add(deck);

  const lineStripe = new THREE.Mesh(new THREE.BoxGeometry(spanLength, 0.32, 4.55), railAccentMat);
  lineStripe.position.y = deckY + 0.15;
  group.add(lineStripe);

  // Support piers spaced cleanly along the viaduct
  const pierGeo = new THREE.CylinderGeometry(0.75, 0.95, deckY - 0.5, 10);
  const pierCount = 15;
  const pierInst = new THREE.InstancedMesh(pierGeo, concreteMat, pierCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < pierCount; i++) {
    const px = -mrtViaductHalfSpan + 10 + (i / (pierCount - 1)) * (spanLength - 20);
    dummy.position.set(px, (deckY - 0.5) / 2, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pierInst.setMatrixAt(i, dummy.matrix);
  }
  pierInst.instanceMatrix.needsUpdate = true;
  pierInst.computeBoundingSphere();
  group.add(pierInst);

  // 4-car Singapore MRT train (white body, emerald + red livery band, tinted windows)
  const trainGroup = new THREE.Group();
  trainGroup.position.set(-40, deckY + 1.55, 0);

  const trainWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.2,
  });
  const trainWindowMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.18,
    metalness: 0.5,
  });
  const trainRedStripeMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.35,
    metalness: 0.15,
  });

  for (let car = 0; car < 4; car++) {
    const cx = (car - 1.5) * 7.8;
    const carBody = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.0, 2.3), trainWhiteMat);
    carBody.position.x = cx;
    trainGroup.add(carBody);

    const winBand = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.72, 2.36), trainWindowMat);
    winBand.position.set(cx, 0.25, 0);
    trainGroup.add(winBand);

    const livery = new THREE.Mesh(new THREE.BoxGeometry(7.24, 0.26, 2.36), trainRedStripeMat);
    livery.position.set(cx, -0.42, 0);
    trainGroup.add(livery);
  }

  group.add(trainGroup);
  return { group, trainGroup };
}

/**
 * Builds a signature Singapore HDB heartland residential apartment block featuring an open
 * pillared void deck, pastel facade with block number, and rooftop water-tank structure.
 *
 * @param width - Building width in scene meters.
 * @param height - Residential tower height above void deck.
 * @param depth - Building depth in scene meters.
 * @param facadeMat - Pre-built HDB facade material.
 * @param trimMat - Accent paint material for roofline & void deck pillars.
 * @returns Grounded composite `THREE.Group`.
 */
function createHdbHeartlandBlock(
  width: number,
  height: number,
  depth: number,
  facadeMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const block = new THREE.Group();
  const voidDeckH = 2.2;

  const concreteMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.78,
    metalness: 0.04,
  });

  // Ground void-deck concrete slab + corner columns
  const slab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.24, depth + 0.4), concreteMat);
  slab.position.y = 0.12;
  block.add(slab);

  const colOffsets = [
    [-width * 0.42, -depth * 0.38],
    [0, -depth * 0.38],
    [width * 0.42, -depth * 0.38],
    [-width * 0.42, depth * 0.38],
    [0, depth * 0.38],
    [width * 0.42, depth * 0.38],
  ];
  const colGeo = new THREE.BoxGeometry(0.55, voidDeckH, 0.55);
  colOffsets.forEach(([cx, cz]) => {
    const col = new THREE.Mesh(colGeo, concreteMat);
    col.position.set(cx, voidDeckH / 2, cz);
    block.add(col);
  });

  // Main upper residential facade volume
  const upperTower = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), facadeMat);
  upperTower.position.y = voidDeckH + height / 2;
  block.add(upperTower);

  // Colourful HDB parapet crown & rooftop lift/water-tank penthouse
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.35, 0.65, depth + 0.35),
    trimMat,
  );
  crown.position.y = voidDeckH + height + 0.32;
  block.add(crown);

  const roofTank = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.36, 1.35, depth * 0.42),
    concreteMat,
  );
  roofTank.position.set(0, voidDeckH + height + 1.25, 0);
  block.add(roofTank);

  return block;
}

/**
 * Builds a colourful row of heritage Singapore Peranakan shophouses with pastel walls,
 * terracotta tiled pitched roofs, and shaded five-foot-way ground arches.
 *
 * @returns Grounded composite `THREE.Group` representing 3 connected shophouse units.
 */
function createPeranakanShophouseRow(): THREE.Group {
  const row = new THREE.Group();
  const palette = [0x67e8f9, 0xfde68a, 0xfda4af, 0x86efac];
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0xc2410c,
    roughness: 0.82,
    metalness: 0.04,
  });
  const shutterMat = new THREE.MeshStandardMaterial({
    color: 0x065f46,
    roughness: 0.68,
    metalness: 0.05,
  });
  const whiteTrimMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0.04,
  });

  for (let i = 0; i < 3; i++) {
    const unitW = 3.2;
    const ux = (i - 1) * unitW;
    const wallMat = new THREE.MeshStandardMaterial({
      color: palette[i % palette.length],
      roughness: 0.72,
      metalness: 0.02,
    });

    const body = new THREE.Mesh(new THREE.BoxGeometry(unitW - 0.08, 4.6, 4.4), wallMat);
    body.position.set(ux, 2.3, 0);
    row.add(body);

    // Pitched terracotta roof prism (3-sided cylinder)
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(2.6, 2.6, unitW, 3),
      roofMat,
    );
    roof.rotation.z = Math.PI / 2;
    roof.rotation.x = Math.PI / 6;
    roof.position.set(ux, 5.25, 0);
    row.add(roof);

    // Five-foot-way front cornice & twin upper wooden shutters
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(unitW, 0.28, 0.55), whiteTrimMat);
    cornice.position.set(ux, 2.4, 2.35);
    row.add(cornice);

    [-0.72, 0.72].forEach((wx) => {
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.15, 0.12), shutterMat);
      shutter.position.set(ux + wx, 3.45, 2.24);
      row.add(shutter);
    });
  }

  return row;
}

/**
 * Builds an authentic Singapore green-roofed covered pedestrian walkway & neighbourhood bus stop
 * shelter along the avenues.
 *
 * @returns Grounded composite `THREE.Group`.
 */
function createSingaporeBusStopShelter(): THREE.Group {
  const shelter = new THREE.Group();
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x059669,
    roughness: 0.42,
    metalness: 0.25,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    roughness: 0.35,
    metalness: 0.5,
  });
  const benchMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    roughness: 0.52,
    metalness: 0.12,
  });

  // Curved-feel sloped shelter canopy
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.24, 2.2), roofMat);
  roof.position.set(0, 2.95, 0);
  roof.rotation.x = 0.08;
  shelter.add(roof);

  // White steel support posts
  [-2.2, 2.2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.9, 8), poleMat);
    post.position.set(px, 1.45, -0.55);
    shelter.add(post);
  });

  // Bright orange/amber seating bench
  const bench = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.42, 0.62), benchMat);
  bench.position.set(0, 0.55, -0.35);
  shelter.add(bench);

  // Iconic Singapore Bus Stop sign totem
  const signPole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), poleMat);
  signPole.position.set(3.2, 1.7, 0.2);
  shelter.add(signPole);

  const signPlate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.85, 0.12), benchMat);
  signPlate.position.set(3.2, 3.0, 0.2);
  shelter.add(signPlate);

  return shelter;
}

/**
 * Constructs the complete procedural 3D Singapore Landscape surrounding the Explorer and BCRS
 * Reverse Vending Machine Eco-Towers:
 * - Iconic Marina Bay skyline (Marina Bay Sands + ArtScience Lotus, Supertree Grove, rotating
 *   Singapore Flyer, Merlion Park with spouting water jet, Esplanade domes, turquoise Marina Bay)
 * - Elevated SMRT MRT viaduct with smoothly gliding train
 * - Heartland HDB apartment blocks (`BLK 108`–`BLK 516`), heritage Peranakan shophouses,
 *   and Singapore bus stop shelters
 * - Batched `InstancedMesh` tropical rain trees, coastal palm trees, and bougainvillea shrubs
 *
 * @param avoidPositions - World `(x, z)` coordinates of live BCRS towers to keep clear.
 * @returns `SingaporeLandscapeRig` containing the root group and animated landmark references.
 */
export function createSingaporeLandscape(
  avoidPositions: Array<{ x: number; z: number }>,
): SingaporeLandscapeRig {
  logFunctionCall('singaporeLandscape.createSingaporeLandscape', {
    avoidCount: avoidPositions.length,
  });

  const root = new THREE.Group();
  root.name = 'SingaporeLandscapeRoot';

  const cfg = APP_CONFIG.world3d.landscape;

  // 1. Marina Bay Turquoise Waterfront & Seawall Promenade (Northern-Eastern scenic vista)
  const waterTex = createMarinaWaterTexture();
  const waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 92),
    new THREE.MeshStandardMaterial({
      map: waterTex,
      roughness: 0.22,
      metalness: 0.18,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.set(cfg.marinaWaterCenterX, 0.03, cfg.marinaWaterCenterZ);
  root.add(waterMesh);

  // White coastal seawall embankment bordering Marina Bay
  const seawall = new THREE.Mesh(
    new THREE.BoxGeometry(240, 0.75, 2.8),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65, metalness: 0.05 }),
  );
  seawall.position.set(cfg.marinaWaterCenterX, 0.32, cfg.marinaWaterCenterZ + 46);
  root.add(seawall);

  // 2. Iconic Marina Bay Skyline Landmarks positioned cleanly on the scenic horizon
  const glassTex = createSkyscraperGlassTexture();

  const mbs = createMarinaBaySandsLandmark(glassTex);
  mbs.position.set(52, 0, -142);
  mbs.rotation.y = -0.22;
  root.add(mbs);

  const supertrees = createSupertreeGroveLandmark();
  supertrees.position.set(104, 0, -118);
  supertrees.rotation.y = -0.45;
  root.add(supertrees);

  const { group: flyerGroup, wheelGroup: flyerWheel } = createSingaporeFlyerLandmark();
  flyerGroup.position.set(-14, 0, -138);
  flyerGroup.rotation.y = 0.28;
  root.add(flyerGroup);

  const esplanade = createEsplanadeDomesLandmark();
  esplanade.position.set(18, 0, -104);
  esplanade.rotation.y = -0.15;
  root.add(esplanade);

  const { group: merlionGroup, waterArc: merlionWaterArc } = createMerlionParkLandmark();
  merlionGroup.position.set(56, 0, -73);
  merlionGroup.rotation.y = 0.18;
  root.add(merlionGroup);

  // 3. Elevated SMRT MRT Viaduct & Gliding Train running across the distant northern corridor
  const { group: mrtGroup, trainGroup: mrtTrain } = createElevatedMrtViaduct();
  mrtGroup.position.set(-55, 0, cfg.mrtViaductZ);
  root.add(mrtGroup);

  // Helper to ensure streetscape props never collide with BCRS towers, player origin, or Marina water
  const isClearSpot = (x: number, z: number, minTowerDist: number): boolean => {
    if (Math.hypot(x, z) < 13) return false;
    if (z < cfg.marinaWaterCenterZ + 52 && x > -58) return false;
    if (Math.abs(z - cfg.mrtViaductZ) < 9 && x < 75) return false;
    for (const pt of avoidPositions) {
      if (Math.hypot(x - pt.x, z - pt.z) < minTowerDist) return false;
    }
    return true;
  };

  // 4. Colourful Singapore HDB Heartland Blocks (with void decks & iconic block numbers)
  const hdbPalettes = [
    { wall: '#F8FAFC', accent: '#10B981', win: '#0F172A', trimHex: 0x10b981, blk: 'BLK 108' },
    { wall: '#FFFBEB', accent: '#F59E0B', win: '#1E293B', trimHex: 0xf59e0b, blk: 'BLK 214' },
    { wall: '#F0F9FF', accent: '#0284C7', win: '#0F172A', trimHex: 0x0284c7, blk: 'BLK 312' },
    { wall: '#FFF1F2', accent: '#E11D48', win: '#1E293B', trimHex: 0xe11d48, blk: 'BLK 405' },
    { wall: '#ECFDF5', accent: '#0D9488', win: '#0F172A', trimHex: 0x0d9488, blk: 'BLK 516' },
  ];

  const hdbMaterials = hdbPalettes.map((p) => ({
    facade: new THREE.MeshStandardMaterial({
      map: createFacadeTexture(p.wall, p.accent, p.win, p.blk),
      roughness: 0.72,
      metalness: 0.05,
    }),
    trim: new THREE.MeshStandardMaterial({
      color: p.trimHex,
      roughness: 0.5,
      metalness: 0.1,
    }),
  }));

  const hdbSpots = [
    { x: -58, z: -48, w: 12, h: 17, d: 6.5, rot: 0.15 },
    { x: -76, z: -18, w: 14, h: 21, d: 6.8, rot: Math.PI / 2 },
    { x: -64, z: 32, w: 13, h: 19, d: 6.5, rot: 0.0 },
    { x: -34, z: 64, w: 15, h: 22, d: 6.8, rot: -0.2 },
    { x: 24, z: 68, w: 14, h: 18, d: 6.5, rot: 0.1 },
    { x: 68, z: 46, w: 13, h: 20, d: 6.6, rot: -Math.PI / 2 },
    { x: 78, z: -6, w: 14, h: 23, d: 6.8, rot: -Math.PI / 2 },
    { x: -92, z: -56, w: 14, h: 24, d: 7.0, rot: 0.25 },
    { x: 96, z: 18, w: 14, h: 21, d: 6.8, rot: -0.3 },
    { x: 4, z: 96, w: 16, h: 24, d: 7.0, rot: 0 },
  ];

  hdbSpots.forEach((spot, idx) => {
    if (!isClearSpot(spot.x, spot.z, 14)) return;
    const style = hdbMaterials[idx % hdbMaterials.length];
    const hdb = createHdbHeartlandBlock(spot.w, spot.h, spot.d, style.facade, style.trim);
    hdb.position.set(spot.x, 0, spot.z);
    hdb.rotation.y = spot.rot;
    root.add(hdb);
  });

  // 5. Heritage Peranakan Shophouse Rows (Chinatown / Joo Chiat charm)
  const shophouseSpots = [
    { x: -32, z: -26, rot: 0.45 },
    { x: 36, z: 24, rot: -0.6 },
    { x: -28, z: 38, rot: 0.12 },
    { x: 48, z: -24, rot: -1.1 },
  ];
  shophouseSpots.forEach((spot) => {
    if (!isClearSpot(spot.x, spot.z, 12)) return;
    const row = createPeranakanShophouseRow();
    row.position.set(spot.x, 0, spot.z);
    row.rotation.y = spot.rot;
    root.add(row);
  });

  // 6. Neighbourhood Singapore Bus Stop Shelters
  const busStopSpots = [
    { x: -16, z: 16, rot: Math.PI / 4 },
    { x: 20, z: -18, rot: -Math.PI / 3 },
    { x: -38, z: 6, rot: Math.PI / 2 },
  ];
  busStopSpots.forEach((spot) => {
    if (!isClearSpot(spot.x, spot.z, 9.5)) return;
    const shelter = createSingaporeBusStopShelter();
    shelter.position.set(spot.x, 0, spot.z);
    shelter.rotation.y = spot.rot;
    root.add(shelter);
  });

  // 7. Batched InstancedMesh Garden City Tropical Flora: Rain Trees, Coastal Palms & Bougainvillea
  let seed = 20265;
  const nextRand = (): number => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  // Umbrella Singapore Rain Trees (wide spreading crowns)
  const rainTrees: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 180 && rainTrees.length < 90; i++) {
    const angle = nextRand() * Math.PI * 2;
    const radius = 14 + nextRand() * 128;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isClearSpot(x, z, 8.5)) continue;
    rainTrees.push({
      x,
      z,
      scale: 0.85 + nextRand() * 0.65,
      rot: nextRand() * Math.PI * 2,
    });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.2, 0.34, 2.3, 7);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.9, metalness: 0.0 });
  const crownGeo = new THREE.DodecahedronGeometry(1.75, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78, metalness: 0.02 });

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, rainTrees.length);
  const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, rainTrees.length);

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();

  rainTrees.forEach((t, idx) => {
    dummy.position.set(t.x, 1.15 * t.scale, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(idx, dummy.matrix);

    // Wide umbrella silhouette characteristic of Singapore Rain Trees
    dummy.position.set(t.x, 2.85 * t.scale, t.z);
    dummy.scale.set(t.scale * 1.38, t.scale * 0.68, t.scale * 1.38);
    dummy.updateMatrix();
    crownInst.setMatrixAt(idx, dummy.matrix);

    tintColor.setHSL(0.37 + (idx % 5) * 0.015, 0.62, 0.38 + (idx % 3) * 0.05);
    crownInst.setColorAt(idx, tintColor);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  root.add(trunkInst, crownInst);

  // Coastal Tropical Palm Trees lining the Marina Promenade & avenues
  const palmCoords: Array<{ x: number; z: number; scale: number; rot: number }> = [];
  for (let i = 0; i < 24; i++) {
    const px = -42 + i * 7.8;
    const pz = cfg.marinaWaterCenterZ + 50 + (i % 2) * 3.5;
    if (isClearSpot(px, pz, 7)) {
      palmCoords.push({ x: px, z: pz, scale: 0.95 + (i % 3) * 0.14, rot: i * 0.9 });
    }
  }

  if (palmCoords.length > 0) {
    const palmTrunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 4.4, 7);
    const palmTrunkMat = new THREE.MeshStandardMaterial({ color: 0x855e42, roughness: 0.88 });
    const palmFrondGeo = new THREE.ConeGeometry(1.75, 1.05, 6);
    const palmFrondMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.72 });

    const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, palmTrunkMat, palmCoords.length);
    const palmCrownInst = new THREE.InstancedMesh(palmFrondGeo, palmFrondMat, palmCoords.length);

    palmCoords.forEach((p, idx) => {
      dummy.position.set(p.x, 2.2 * p.scale, p.z);
      dummy.rotation.set(0.06, p.rot, 0.04);
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      palmTrunkInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 4.45 * p.scale, p.z);
      dummy.rotation.set(0, p.rot, 0);
      dummy.scale.set(p.scale * 1.15, p.scale * 0.9, p.scale * 1.15);
      dummy.updateMatrix();
      palmCrownInst.setMatrixAt(idx, dummy.matrix);
    });
    palmTrunkInst.instanceMatrix.needsUpdate = true;
    palmCrownInst.instanceMatrix.needsUpdate = true;
    palmTrunkInst.computeBoundingSphere();
    palmCrownInst.computeBoundingSphere();
    root.add(palmTrunkInst, palmCrownInst);
  }

  // Vibrant Bougainvillea Flowering Planter Shrubs (iconic Singapore roadside colour)
  const bougCoords: Array<{ x: number; z: number; scale: number }> = [];
  for (let i = 0; i < 65 && bougCoords.length < 36; i++) {
    const angle = nextRand() * Math.PI * 2;
    const radius = 13 + nextRand() * 64;
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (!isClearSpot(x, z, 6.5)) continue;
    bougCoords.push({ x, z, scale: 0.65 + nextRand() * 0.45 });
  }

  if (bougCoords.length > 0) {
    const bougGeo = new THREE.DodecahedronGeometry(0.75, 0);
    const bougMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.72 });
    const bougInst = new THREE.InstancedMesh(bougGeo, bougMat, bougCoords.length);
    const bougColors = [0xec4899, 0xd946ef, 0xf43f5e, 0xf59e0b];

    bougCoords.forEach((b, idx) => {
      dummy.position.set(b.x, 0.45 * b.scale, b.z);
      dummy.rotation.set(0, idx * 0.7, 0);
      dummy.scale.set(b.scale * 1.3, b.scale * 0.85, b.scale * 1.3);
      dummy.updateMatrix();
      bougInst.setMatrixAt(idx, dummy.matrix);

      tintColor.setHex(bougColors[idx % bougColors.length]);
      bougInst.setColorAt(idx, tintColor);
    });
    bougInst.instanceMatrix.needsUpdate = true;
    if (bougInst.instanceColor) bougInst.instanceColor.needsUpdate = true;
    bougInst.computeBoundingSphere();
    root.add(bougInst);
  }

  return {
    root,
    flyerWheel,
    mrtTrain,
    merlionWaterArc,
    waterMesh,
  };
}
