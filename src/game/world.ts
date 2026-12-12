import * as THREE from 'three';
import { CollisionWorld } from './collision';
import { createSignTexture, MaterialLibrary } from './materials';

export const FLOOR_H = 3.6;
export const DECK_Y = {
  92: 18.0,
  91: 14.4,
  90: 10.8,
  89: 7.2,
  88: 3.6,
  87: 0.0,
} as const;

interface FallingDebrisChunk {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  rotVel: THREE.Vector3;
  settled: boolean;
}

export interface WorldHandles {
  group: THREE.Group;
  collision: CollisionWorld;
  batteryGroup: THREE.Group;
  batteryPos: THREE.Vector3;
  exitAPos: THREE.Vector3;
  exitBPos: THREE.Vector3;
  shaftTopPos: THREE.Vector3;
  shaftBottomPos: THREE.Vector3;
  exitABarricade: THREE.Group;
  exitASignMat: THREE.MeshStandardMaterial;
  deck89CrackGroup: THREE.Group;
  deck87ImpactCracks: THREE.Group;
  cinemaProjectorLight: THREE.SpotLight;
  emergencyLampLights: THREE.PointLight[];
  lampPositions: { pos: THREE.Vector3; color: number; baseIntensity: number }[];
  triggerHatchCrack: () => void;
  triggerShaftShatter: () => void;
  triggerExitABlockImpact: () => void;
  resetEvents: () => void;
  updateDynamic: (dt: number, elapsed: number, playerPos: THREE.Vector3, batteryPicked: boolean, exitABlocked: boolean) => void;
  dispose: () => void;
}

export function buildShipWorld(
  renderer: THREE.WebGLRenderer,
  mats: MaterialLibrary
): WorldHandles {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const group = new THREE.Group();
  const collision = new CollisionWorld();
  const extraGeos: THREE.BufferGeometry[] = [];
  const extraMats: THREE.Material[] = [];
  const extraTexs: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    extraGeos.push(g);
    return g;
  };

  const addBoxMesh = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    castShadow = false,
    receiveShadow = true
  ) => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    group.add(mesh);
    return mesh;
  };

  const addWallCollider = (
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    active = true,
    losOnly = false
  ) => {
    collision.addSolid({ id, minX, maxX, minY, maxY, minZ, maxZ, active, losOnly });
  };

  const addSign = (
    title: string,
    subtitle: string,
    accent: 'amber' | 'red' | 'green' | 'steel',
    x: number,
    y: number,
    z: number,
    rotY: number,
    w = 2.2,
    h = 0.82
  ) => {
    const tex = createSignTexture(title, subtitle, accent, maxAniso);
    extraTexs.push(tex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.75,
      roughness: 0.35,
    });
    extraMats.push(mat);
    const sign = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(w, h)), mat);
    sign.position.set(x, y, z);
    sign.rotation.y = rotY;
    group.add(sign);
    return mat;
  };

  const lampPositions: { pos: THREE.Vector3; color: number; baseIntensity: number }[] = [];
  const addLampFixture = (x: number, y: number, z: number, kind: 'red' | 'amber' | 'green') => {
    const mat =
      kind === 'red'
        ? mats.emergencyRedGlow
        : kind === 'green'
        ? mats.exitGreenGlow
        : mats.emergencyAmberGlow;
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.14, 0.18)), mats.bulkheadRib);
    housing.position.set(x, y, z);
    group.add(housing);

    const lens = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.08, 0.12)), mat);
    lens.position.set(x, y - 0.06, z);
    group.add(lens);

    const color = kind === 'red' ? 0xff3b30 : kind === 'green' ? 0x10b981 : 0xf59e0b;
    lampPositions.push({ pos: new THREE.Vector3(x, y - 0.25, z), color, baseIntensity: kind === 'green' ? 3.2 : 2.3 });
  };

  const addPorthole = (x: number, y: number, z: number, rotY: number) => {
    const ring = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.55, 0.08, 12, 24)), mats.brassRail);
    ring.position.set(x, y, z);
    ring.rotation.y = rotY;
    group.add(ring);

    const glass = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.52, 20)), mats.portholeGlass);
    glass.position.set(x, y, z);
    glass.rotation.y = rotY;
    group.add(glass);
  };

  // ============================================================================
  // 1. DECK 92 — LOBBY & CINEMA ENTRANCE (Y = 18.0, ceiling = 23.2)
  // ============================================================================
  const Y92 = DECK_Y[92];
  addBoxMesh(21.6, 0.3, 16.0, 0, Y92 - 0.15, 2.0, mats.lobbyFloor, false, true);
  addWallCollider('92-lobby-slab', -10.8, 10.8, Y92 - 0.32, Y92 - 0.04, -6.0, 10.0, true, true);
  addBoxMesh(22.0, 0.3, 16.4, 0, Y92 + 5.35, 2.0, mats.ceilingDark);

  // Structural ship hull ribs + 4 interior Lobby structural pillars (real colliders!)
  for (const rx of [-9.5, -5.0, 5.0, 9.5]) {
    addBoxMesh(0.45, 5.2, 0.55, rx, Y92 + 2.6, 9.6, mats.bulkheadRib, true);
    addBoxMesh(0.45, 5.2, 0.55, rx, Y92 + 2.6, -5.7, mats.bulkheadRib, true);
  }
  for (const [px, pz] of [
    [-5.6, -2.0],
    [5.6, -2.0],
    [-5.6, 3.8],
    [5.6, 3.8],
  ] as const) {
    addBoxMesh(0.75, 5.2, 0.75, px, Y92 + 2.6, pz, mats.bulkheadRib, true, true);
    addWallCollider(`92-pillar-${px}-${pz}`, px - 0.42, px + 0.42, Y92, Y92 + 5.2, pz - 0.42, pz + 0.42);
  }

  for (const bz of [-4, 0, 4, 8]) {
    addBoxMesh(21.4, 0.35, 0.4, 0, Y92 + 5.05, bz, mats.bulkheadRib);
  }

  // Lobby South Wall (Z = 10.0)
  addBoxMesh(22.0, 5.4, 0.3, 0, Y92 + 2.7, 10.15, mats.bulkheadWall);
  addWallCollider('92-south', -11.2, 11.2, Y92, Y92 + 5.2, 9.95, 10.4);
  addPorthole(-4.2, Y92 + 2.1, 9.95, Math.PI);
  addPorthole(4.2, Y92 + 2.1, 9.95, Math.PI);

  // Lobby North Wall around Cinema Entrance (open archway X: -7.6..7.6, Y: 18.0..22.3)
  addBoxMesh(3.4, 5.4, 0.3, -9.2, Y92 + 2.7, -6.15, mats.bulkheadWall);
  addBoxMesh(3.4, 5.4, 0.3, 9.2, Y92 + 2.7, -6.15, mats.bulkheadWall);
  addBoxMesh(15.4, 1.0, 0.3, 0, Y92 + 4.85, -6.15, mats.bulkheadRib);
  addWallCollider('92-north-l', -11.0, -7.6, Y92, Y92 + 5.2, -6.3, -5.95);
  addWallCollider('92-north-r', 7.6, 11.0, Y92, Y92 + 5.2, -6.3, -5.95);
  addWallCollider('92-north-lintel', -7.6, 7.6, Y92 + 4.3, Y92 + 5.3, -6.3, -5.95);

  // Lobby West & East Walls (open doorways at Z: 5..9 for Stair A and Stair B)
  addBoxMesh(0.3, 5.4, 11.2, -10.8, Y92 + 2.7, -0.6, mats.bulkheadWall);
  addBoxMesh(0.3, 5.4, 1.3, -10.8, Y92 + 2.7, 9.65, mats.bulkheadWall);
  addBoxMesh(0.3, 1.2, 4.2, -10.8, Y92 + 4.75, 7.0, mats.bulkheadRib);
  addWallCollider('92-west-1', -11.0, -10.6, Y92, Y92 + 5.2, -6.2, 5.05);
  addWallCollider('92-west-2', -11.0, -10.6, Y92, Y92 + 5.2, 8.95, 10.2);
  addWallCollider('92-west-lintel', -11.0, -10.6, Y92 + 4.15, Y92 + 5.3, 5.0, 9.0);

  addBoxMesh(0.3, 5.4, 11.2, 10.8, Y92 + 2.7, -0.6, mats.bulkheadWall);
  addBoxMesh(0.3, 5.4, 1.3, 10.8, Y92 + 2.7, 9.65, mats.bulkheadWall);
  addBoxMesh(0.3, 1.2, 4.2, 10.8, Y92 + 4.75, 7.0, mats.bulkheadRib);
  addWallCollider('92-east-1', 10.6, 11.0, Y92, Y92 + 5.2, -6.2, 5.05);
  addWallCollider('92-east-2', 10.6, 11.0, Y92, Y92 + 5.2, 8.95, 10.2);
  addWallCollider('92-east-lintel', 10.6, 11.0, Y92 + 4.15, Y92 + 5.3, 5.0, 9.0);

  // Reception Desk in Lobby (real wall/obstacle)
  addBoxMesh(5.2, 1.08, 1.2, 0, Y92 + 0.54, 0.4, mats.darkWood, true, true);
  addBoxMesh(5.35, 0.08, 1.35, 0, Y92 + 1.1, 0.4, mats.brassRail, true, true);
  addWallCollider('92-desk', -2.65, 2.65, Y92, Y92 + 2.2, -0.25, 1.05);

  // Battery stand & procedural Battery pickup
  const batteryPos = new THREE.Vector3(3.6, Y92 + 1.05, 1.6);
  addBoxMesh(0.85, 0.9, 0.85, batteryPos.x, Y92 + 0.45, batteryPos.z, mats.bulkheadRib, true);
  addWallCollider('92-bat-stand', batteryPos.x - 0.45, batteryPos.x + 0.45, Y92, Y92 + 1.5, batteryPos.z - 0.45, batteryPos.z + 0.45);

  const batteryGroup = new THREE.Group();
  batteryGroup.position.set(batteryPos.x, Y92 + 1.12, batteryPos.z);
  const batCasing = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.34, 16)), mats.batteryBody);
  const batCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.12, 16)), mats.batteryGlow);
  const batCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 12)), mats.brassRail);
  batCap.position.y = 0.19;
  batteryGroup.add(batCasing, batCore, batCap);
  group.add(batteryGroup);

  collision.addSurface({
    id: '92-lobby',
    minX: -10.8,
    maxX: 10.8,
    minZ: -6.0,
    maxZ: 10.0,
    yAt: () => Y92,
    deckNum: 92,
    deckLabel: '92층 중앙 로비',
    wingLabel: '중앙 로비',
  });

  // Cinema Hall (Deck 92 North: X: -7.6..7.6, Z: -27..-6)
  addBoxMesh(15.2, 0.3, 21.0, 0, Y92 - 0.15, -16.5, mats.lobbyFloor, false, true);
  addWallCollider('92-cin-slab', -7.6, 7.6, Y92 - 0.32, Y92 - 0.04, -27.0, -6.0, true, true);
  addBoxMesh(15.6, 0.3, 21.4, 0, Y92 + 5.35, -16.5, mats.ceilingDark);
  addBoxMesh(0.3, 5.4, 21.2, -7.6, Y92 + 2.7, -16.5, mats.bulkheadWall);
  addBoxMesh(0.3, 5.4, 21.2, 7.6, Y92 + 2.7, -16.5, mats.bulkheadWall);
  addBoxMesh(15.6, 5.4, 0.3, 0, Y92 + 2.7, -27.0, mats.bulkheadWall);
  addWallCollider('92-cin-w', -7.8, -7.45, Y92, Y92 + 5.2, -27.2, -6.0);
  addWallCollider('92-cin-e', 7.45, 7.8, Y92, Y92 + 5.2, -27.2, -6.0);
  addWallCollider('92-cin-n', -7.8, 7.8, Y92, Y92 + 5.2, -27.2, -26.8);

  addBoxMesh(10.0, 3.6, 0.15, 0, Y92 + 2.2, -26.5, mats.tableCloth);
  addBoxMesh(1.4, 4.4, 0.4, -5.8, Y92 + 2.2, -26.3, mats.velvetSeat);
  addBoxMesh(1.4, 4.4, 0.4, 5.8, Y92 + 2.2, -26.3, mats.velvetSeat);
  for (const rz of [-10, -14, -18, -22]) {
    addBoxMesh(15.0, 0.32, 0.35, 0, Y92 + 5.05, rz, mats.bulkheadRib);
  }

  // Instanced Cinema Velvet Seats
  const seatGeo = trackGeo(new THREE.BoxGeometry(0.7, 0.82, 0.65));
  const seatInst = new THREE.InstancedMesh(seatGeo, mats.velvetSeat, 40);
  seatInst.castShadow = true;
  seatInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let seatIdx = 0;
  for (let row = 0; row < 4; row++) {
    const sz = -11.5 - row * 2.8;
    for (let side = 0; side < 2; side++) {
      for (let col = 0; col < 5; col++) {
        const sx = side === 0 ? -6.2 + col * 1.05 : 2.0 + col * 1.05;
        dummy.position.set(sx, Y92 + 0.41, sz);
        dummy.rotation.y = 0;
        dummy.updateMatrix();
        seatInst.setMatrixAt(seatIdx++, dummy.matrix);
      }
    }
  }
  seatInst.instanceMatrix.needsUpdate = true;
  seatInst.computeBoundingSphere();
  group.add(seatInst);
  addWallCollider('92-cin-seats-l', -6.8, -1.5, Y92, Y92 + 2.0, -21.0, -10.8);
  addWallCollider('92-cin-seats-r', 1.5, 6.8, Y92, Y92 + 2.0, -21.0, -10.8);

  collision.addSurface({
    id: '92-cinema',
    minX: -7.5,
    maxX: 7.5,
    minZ: -26.8,
    maxZ: -6.0,
    yAt: () => Y92,
    deckNum: 92,
    deckLabel: '92층 선상 상영관',
    wingLabel: '상영관',
  });

  const cinemaProjectorLight = new THREE.SpotLight(0xdbeafe, 16, 32, Math.PI / 5, 0.7, 1.4);
  cinemaProjectorLight.position.set(0, Y92 + 4.7, -7.2);
  cinemaProjectorLight.target.position.set(0, Y92 + 1.8, -24.0);
  group.add(cinemaProjectorLight, cinemaProjectorLight.target);

  addSign('DECK 92 · 로비', '선상 상영관 (북쪽) · 계단 A / B (좌·우)', 'amber', 0, Y92 + 3.4, -5.95, 0, 3.6, 0.95);
  addSign('계단 A (WEST)', '91~87층 하강 · 비상 계단', 'red', -10.6, Y92 + 3.0, 7.0, Math.PI / 2, 2.4, 0.85);
  addSign('계단 B (EAST)', '91~87층 하강 · 비상 계단', 'red', 10.6, Y92 + 3.0, 7.0, -Math.PI / 2, 2.4, 0.85);
  addLampFixture(-9.8, Y92 + 4.5, 7.0, 'red');
  addLampFixture(9.8, Y92 + 4.5, 7.0, 'red');
  addLampFixture(0, Y92 + 4.8, 2.0, 'amber');
  addLampFixture(0, Y92 + 4.8, -14.0, 'red');

  // ============================================================================
  // 2. SYMMETRIC STAIRWELLS — WING A (WEST) & WING B (EAST)
  // ============================================================================
  const deck89CrackGroup = new THREE.Group();
  group.add(deck89CrackGroup);

  const shaftTopPos = new THREE.Vector3(-12.3, DECK_Y[89], -19.2);
  const shaftBottomPos = new THREE.Vector3(-12.3, DECK_Y[87], -19.2);

  // Breakable Hatch Mesh Group at 89A Shaft Top (Y=7.2, Z=-19.2)
  const hatchPanelGroup = new THREE.Group();
  hatchPanelGroup.position.set(shaftTopPos.x, DECK_Y[89], shaftTopPos.z);
  const hatchLeft = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.16, 2.8)), mats.shaftGrate);
  hatchLeft.position.set(-0.78, -0.08, 0);
  const hatchRight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.55, 0.16, 2.8)), mats.shaftGrate);
  hatchRight.position.set(0.78, -0.08, 0);
  hatchPanelGroup.add(hatchLeft, hatchRight);
  group.add(hatchPanelGroup);

  const buildStairWing = (wing: 'A' | 'B') => {
    const sign = wing === 'A' ? -1 : 1;
    const innerMinX = wing === 'A' ? -13.8 : 10.8;
    const innerMaxX = wing === 'A' ? -10.8 : 13.8;
    const outerMinX = wing === 'A' ? -17.2 : 14.2;
    const outerMaxX = wing === 'A' ? -14.2 : 17.2;
    const shaftMinX = wing === 'A' ? -17.2 : 10.8;
    const shaftMaxX = wing === 'A' ? -10.8 : 17.2;
    const innerCenterX = 12.3 * sign;
    const outerCenterX = 15.7 * sign;
    const dividerX = 14.0 * sign;
    const outerWallX = 17.35 * sign;
    const innerWallX = 10.65 * sign;

    // Outer hull shaft wall
    addBoxMesh(0.3, 23.4, 19.4, outerWallX, 11.7, -0.4, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-outer`, wing === 'A' ? -17.6 : 17.2, wing === 'A' ? -17.2 : 17.6, 0, 23.4, -10.4, 9.4);

    // North shaft wall (Z = -10.15):
    // For Wing A, leave an open service corridor portal at Y = 7.2..10.6, X = -14.0..-10.6 leading to the visible vertical shaft!
    if (wing === 'A') {
      // Upper above Y = 10.6
      addBoxMesh(6.8, 12.8, 0.3, -14.0, 17.0, -10.15, mats.bulkheadWall);
      addWallCollider('stair-A-north-top', -17.4, -10.6, 10.6, 23.4, -10.4, -9.95);
      // Outer side of North wall at Y = 3.4..10.6
      addBoxMesh(3.2, 7.2, 0.3, -15.7, 7.0, -10.15, mats.bulkheadWall);
      addWallCollider('stair-A-north-outer', -17.4, -14.0, 3.4, 10.6, -10.4, -9.95);
      // Inner side below Deck 89 (Y = 3.4..7.1)
      addBoxMesh(3.4, 3.7, 0.3, -12.3, 5.25, -10.15, mats.bulkheadWall);
      addWallCollider('stair-A-north-low', -14.0, -10.6, 3.4, 7.1, -10.4, -9.95);
    } else {
      addBoxMesh(6.8, 20.0, 0.3, 14.0 * sign, 13.4, -10.15, mats.bulkheadWall);
      addWallCollider(`stair-${wing}-north-hi`, shaftMinX - 0.2, shaftMaxX + 0.2, 3.4, 23.4, -10.4, -9.95);
    }

    // South shaft wall
    addBoxMesh(6.8, 23.4, 0.3, 14.0 * sign, 11.7, 9.15, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-south`, shaftMinX - 0.2, shaftMaxX + 0.2, 0, 23.4, 8.95, 9.4);

    // Inner shaft wall
    addBoxMesh(0.3, 20.0, 15.0, innerWallX, 13.4, -2.5, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-inner-mid`, wing === 'A' ? -10.85 : 10.55, wing === 'A' ? -10.55 : 10.85, 3.4, 23.4, -10.2, 5.05);
    addBoxMesh(0.3, 10.9, 4.2, innerWallX, 12.45, 7.0, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-inner-doorblock-hi`, wing === 'A' ? -10.85 : 10.55, wing === 'A' ? -10.55 : 10.85, 7.0, 17.9, 5.0, 9.2);
    addBoxMesh(0.3, 3.5, 4.2, innerWallX, 1.75, 7.0, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-inner-doorblock-lo`, wing === 'A' ? -10.85 : 10.55, wing === 'A' ? -10.55 : 10.85, 0, 3.5, 5.0, 9.2);

    // Central divider wall between Inner & Outer lanes
    addBoxMesh(0.36, 22.0, 11.0, dividerX, 11.0, -0.5, mats.bulkheadRib);
    addWallCollider(`stair-${wing}-divider`, dividerX - 0.22, dividerX + 0.22, 0, 22.5, -6.0, 5.0);

    // Block Outer Lane at Deck 92 and Deck 87 under Flight 4
    addBoxMesh(3.2, 4.9, 4.2, outerCenterX, 20.2, 7.0, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-92-outer-block`, outerMinX - 0.2, outerMaxX + 0.2, 17.8, 22.8, 4.9, 9.2);
    addBoxMesh(3.2, 3.5, 15.2, outerCenterX, 1.75, 1.6, mats.bulkheadWall);
    addWallCollider(`stair-${wing}-87-under4`, outerMinX - 0.2, outerMaxX + 0.2, 0, 3.5, -6.1, 9.2);

    // Deck 92 Entry Landing
    addBoxMesh(3.2, 0.25, 4.2, innerCenterX, Y92 - 0.125, 7.0, mats.corridorFloor);
    addWallCollider(`stair-${wing}-92-entry-slab`, innerMinX, innerMaxX, Y92 - 0.3, Y92 - 0.04, 5.0, 9.0, true, true);
    addBoxMesh(3.4, 0.25, 4.2, innerCenterX, Y92 + 5.2, 7.0, mats.ceilingDark);
    collision.addSurface({
      id: `stair-${wing}-92-entry`,
      minX: innerMinX,
      maxX: innerMaxX,
      minZ: 5.0,
      maxZ: 9.0,
      yAt: () => Y92,
      deckNum: 92,
      deckLabel: `92층 ${wing}구역 계단 입구`,
      wingLabel: `${wing}구역`,
    });

    const addLanding = (deckNum: number, y: number, zMin: number, zMax: number) => {
      const zMid = (zMin + zMax) * 0.5;
      addBoxMesh(6.6, 0.28, zMax - zMin, 14.0 * sign, y - 0.14, zMid, mats.corridorFloor);
      addWallCollider(`stair-${wing}-${deckNum}-slab`, shaftMinX, shaftMaxX, y - 0.3, y - 0.04, zMin, zMax, true, true);
      addPorthole(17.15 * sign, y + 1.85, zMid, wing === 'A' ? Math.PI / 2 : -Math.PI / 2);
      addLampFixture(14.0 * sign, y + 3.25, zMid, deckNum === 89 ? 'red' : 'amber');

      const signZ = zMin < 0 ? zMin + 0.16 : zMax - 0.16;
      const signRot = zMin < 0 ? 0 : Math.PI;
      const sub =
        deckNum === 88
          ? wing === 'A'
            ? '88층 횡단 연결로 (동쪽 ▶ B구역) / 87층 하강'
            : '88층 횡단 연결로 (서쪽 ◀ A구역) / 87층 하강'
          : `${wing}구역 계단참 · 아래로 계속 하강`;
      if (!(wing === 'A' && deckNum === 89)) {
        addSign(`DECK ${deckNum} · ${wing}구역`, sub, deckNum === 88 ? 'amber' : 'steel', 14.0 * sign, y + 2.25, signZ, signRot, 2.8, 0.9);
      } else {
        addSign('DECK 89 · 수직 샤프트 경고', '바닥 균열 주의 · 아래층으로 계속 하강', 'red', -15.7, y + 2.25, signZ, signRot, 2.6, 0.85);
      }

      collision.addSurface({
        id: `stair-${wing}-${deckNum}-landing`,
        minX: shaftMinX,
        maxX: shaftMaxX,
        minZ: zMin,
        maxZ: zMax,
        yAt: () => y,
        deckNum,
        deckLabel: `${deckNum}층 ${wing}구역 계단참`,
        wingLabel: `${wing}구역`,
      });
    };

    addLanding(91, DECK_Y[91], -10.0, -6.0);
    addLanding(90, DECK_Y[90], 5.0, 9.0);
    addLanding(89, DECK_Y[89], -10.0, -6.0);
    addLanding(88, DECK_Y[88], 5.0, 9.0);

    // 89A Upper Service Bay & Visible Vertical Shaft (X: -14.0..-10.6, Z: -10.0..-20.8)
    if (wing === 'A') {
      const Y89 = DECK_Y[89];
      // Catwalk floor from Z = -10.0 to -17.8 (solid), leaving -17.8..-20.6 for breakable hatch!
      addBoxMesh(3.4, 0.24, 7.8, -12.3, Y89 - 0.12, -13.9, mats.shaftGrate);
      addWallCollider('89A-catwalk-slab', -14.0, -10.6, Y89 - 0.3, Y89 - 0.04, -17.8, -10.0, true, true);
      // Catwalk side walls & ceiling (Y = 7.2..10.6)
      addBoxMesh(0.24, 3.6, 11.0, -14.05, Y89 + 1.8, -15.4, mats.bulkheadWall);
      addBoxMesh(0.24, 3.6, 11.0, -10.55, Y89 + 1.8, -15.4, mats.bulkheadWall);
      addBoxMesh(3.7, 0.24, 11.0, -12.3, Y89 + 3.55, -15.4, mats.ceilingDark);
      addBoxMesh(3.7, 3.6, 0.24, -12.3, Y89 + 1.8, -20.85, mats.bulkheadWall);
      addWallCollider('89A-bay-w', -14.3, -13.95, Y89, Y89 + 3.6, -21.0, -10.0);
      addWallCollider('89A-bay-e', -10.65, -10.3, Y89, Y89 + 3.6, -21.0, -10.0);
      addWallCollider('89A-bay-n', -14.2, -10.4, Y89, Y89 + 3.6, -21.1, -20.7);
      // Player safety curb at Z = -10.1 so player stays on stairwell (spider crawls over or ignores player-only curb? No! Spider has 0.62 radius and moves into 89A bay without curb!)
      // Wait: Instead of a solid box blocking the doorway, simply omit WalkSurface in 89A bay so player naturally cannot walk off into the 89A shaft pit!

      // Breakable hatch solid floor collider (active until spider reaches breach & breaks it!)
      addWallCollider('89A-shaft-hatch', -14.0, -10.6, Y89 - 0.26, Y89 - 0.02, -20.7, -17.7, true, true);

      // Visible 7.2m Vertical Steel Shaft Cage dropping from Deck 89 (Y=7.2) to Deck 87A (Y=0.0)
      for (const [cx, cz] of [
        [-13.85, -17.85],
        [-10.75, -17.85],
        [-13.85, -20.55],
        [-10.75, -20.55],
      ] as const) {
        addBoxMesh(0.2, 7.2, 0.2, cx, 3.6, cz, mats.bulkheadRib, true);
      }
      // Horizontal shaft ribs every 1.8m vertically (clearly visible from 87A Dining Hall!)
      for (const sy of [1.8, 3.6, 5.4]) {
        addBoxMesh(3.2, 0.14, 0.14, -12.3, sy, -17.85, mats.bulkheadRib);
        addBoxMesh(3.2, 0.14, 0.14, -12.3, sy, -20.55, mats.bulkheadRib);
        addBoxMesh(0.14, 0.14, 2.8, -13.85, sy, -19.2, mats.bulkheadRib);
        addBoxMesh(0.14, 0.14, 2.8, -10.75, sy, -19.2, mats.bulkheadRib);
      }
      addLampFixture(-12.3, Y89 + 3.3, -19.2, 'red');

      // Cracked sandstone fissures over the breakable hatch
      const crack1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.05, 0.18)), mats.emergencyRedGlow);
      crack1.position.set(-12.3, Y89 + 0.03, -19.2);
      crack1.rotation.y = 0.42;
      const crack2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 0.05, 0.14)), mats.emergencyRedGlow);
      crack2.position.set(-12.1, Y89 + 0.03, -18.7);
      crack2.rotation.y = -0.58;
      deck89CrackGroup.add(crack1, crack2);
      deck89CrackGroup.visible = false;
    }

    const addFlight = (
      fromDeck: number,
      toDeck: number,
      lane: 'inner' | 'outer',
      dir: 'north' | 'south',
      yTop: number,
      yBot: number
    ) => {
      const minX = lane === 'inner' ? innerMinX : outerMinX;
      const maxX = lane === 'inner' ? innerMaxX : outerMaxX;
      const centerX = lane === 'inner' ? innerCenterX : outerCenterX;

      const steps = 18;
      const lenZ = 11.0;
      const stepRun = lenZ / steps;
      const stepRise = (yTop - yBot) / steps;

      for (let i = 0; i < steps; i++) {
        const t = (i + 0.5) / steps;
        const sz = dir === 'north' ? 5.0 - t * lenZ : -6.0 + t * lenZ;
        const sy = yTop - (i + 1) * stepRise + stepRise * 0.5;
        addBoxMesh(2.96, stepRise + 0.08, stepRun + 0.04, centerX, sy, sz, mats.stairTread, false, true);
      }

      const slopeAngle = Math.atan2(yTop - yBot, lenZ);
      const beamLen = Math.hypot(lenZ, yTop - yBot);
      const midY = (yTop + yBot) * 0.5;

      const under = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.0, 0.22, beamLen)), mats.bulkheadRib);
      under.position.set(centerX, midY - 0.25, -0.5);
      under.rotation.x = dir === 'north' ? -slopeAngle : slopeAngle;
      group.add(under);

      for (const railOffset of [-1.4, 1.4]) {
        const rail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.06, beamLen)), mats.brassRail);
        rail.position.set(centerX + railOffset, midY + 0.92, -0.5);
        rail.rotation.x = dir === 'north' ? -slopeAngle : slopeAngle;
        group.add(rail);
        for (const pz of [-5.5, -0.5, 4.5]) {
          const tPost = dir === 'north' ? (5.0 - pz) / lenZ : (pz + 6.0) / lenZ;
          const py = THREE.MathUtils.lerp(yTop, yBot, tPost);
          addBoxMesh(0.05, 0.92, 0.05, centerX + railOffset, py + 0.46, pz, mats.brassRail);
        }
      }

      collision.addSurface({
        id: `stair-${wing}-${fromDeck}-${toDeck}`,
        minX,
        maxX,
        minZ: -6.0,
        maxZ: 5.0,
        yAt: (_x, z) => {
          const t = dir === 'north' ? (5.0 - z) / 11.0 : (z + 6.0) / 11.0;
          return yTop - (yTop - yBot) * THREE.MathUtils.clamp(t, 0, 1);
        },
        deckNum: toDeck,
        deckLabel: `${fromDeck}→${toDeck}층 계단 (${wing}구역)`,
        wingLabel: `${wing}구역`,
        isStair: true,
      });
    };

    addFlight(92, 91, 'inner', 'north', DECK_Y[92], DECK_Y[91]);
    addFlight(91, 90, 'outer', 'south', DECK_Y[91], DECK_Y[90]);
    addFlight(90, 89, 'inner', 'north', DECK_Y[90], DECK_Y[89]);
    addFlight(89, 88, 'outer', 'south', DECK_Y[89], DECK_Y[88]);
    addFlight(88, 87, 'inner', 'north', DECK_Y[88], DECK_Y[87]);
  };

  buildStairWing('A');
  buildStairWing('B');

  // ============================================================================
  // 3. DECK 88 — 88층 횡단 연결로 (Y = 3.6, X: -10.8..10.8, Z: 5.0..9.0)
  // ============================================================================
  const Y88 = DECK_Y[88];
  addBoxMesh(21.8, 0.28, 4.2, 0, Y88 - 0.14, 7.0, mats.corridorFloor);
  addWallCollider('88-cross-slab', -10.8, 10.8, Y88 - 0.3, Y88 - 0.04, 5.0, 9.0, true, true);
  addBoxMesh(21.8, 0.28, 4.4, 0, Y88 + 3.55, 7.0, mats.ceilingDark);
  addBoxMesh(21.8, 3.6, 0.3, 0, Y88 + 1.8, 4.85, mats.bulkheadWall);
  addBoxMesh(21.8, 3.6, 0.3, 0, Y88 + 1.8, 9.15, mats.bulkheadWall);
  addWallCollider('88-north', -11.0, 11.0, Y88, Y88 + 3.5, 4.65, 5.05);
  addWallCollider('88-south', -11.0, 11.0, Y88, Y88 + 3.5, 8.95, 9.35);

  for (const rx of [-7.5, -3.5, 0, 3.5, 7.5]) {
    addBoxMesh(0.32, 3.5, 0.32, rx, Y88 + 1.75, 5.05, mats.bulkheadRib);
    addBoxMesh(0.32, 3.5, 0.32, rx, Y88 + 1.75, 8.95, mats.bulkheadRib);
  }
  const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 21.6, 12)), mats.brassRail);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(0, Y88 + 3.15, 5.35);
  group.add(pipe);

  addPorthole(-4.0, Y88 + 1.85, 8.95, Math.PI);
  addPorthole(4.0, Y88 + 1.85, 8.95, Math.PI);
  addLampFixture(-5.5, Y88 + 3.3, 7.0, 'amber');
  addLampFixture(5.5, Y88 + 3.3, 7.0, 'amber');
  addSign('88층 횡단 연결로', '◀ A구역 (WEST)   |   B구역 (EAST) ▶', 'amber', 0, Y88 + 2.35, 5.02, 0, 3.4, 0.9);

  collision.addSurface({
    id: '88-cross-corridor',
    minX: -10.8,
    maxX: 10.8,
    minZ: 5.0,
    maxZ: 9.0,
    yAt: () => Y88,
    deckNum: 88,
    deckLabel: '88층 횡단 연결로',
    wingLabel: '중앙 연결로',
  });

  // ============================================================================
  // 4. DECK 87 — DINING HALL A & B + EXITS (Y = 0.0, Z: -22.5..-6.0)
  // ============================================================================
  const Y87 = DECK_Y[87];
  addBoxMesh(36.0, 0.3, 17.0, 0, Y87 - 0.15, -14.2, mats.lobbyFloor);
  addBoxMesh(36.0, 0.3, 17.0, 0, Y87 + 4.35, -14.2, mats.ceilingDark);

  addBoxMesh(0.3, 4.5, 17.0, -17.6, Y87 + 2.25, -14.2, mats.bulkheadWall);
  addBoxMesh(0.3, 4.5, 17.0, 17.6, Y87 + 2.25, -14.2, mats.bulkheadWall);
  addBoxMesh(35.6, 4.5, 0.3, 0, Y87 + 2.25, -22.6, mats.bulkheadWall);
  addWallCollider('87-west', -18.0, -17.4, Y87, Y87 + 4.4, -22.8, -5.8);
  addWallCollider('87-east', 17.4, 18.0, Y87, Y87 + 4.4, -22.8, -5.8);
  addWallCollider('87-north', -18.0, 18.0, Y87, Y87 + 4.4, -22.8, -22.35);

  addBoxMesh(3.4, 4.5, 0.3, -15.7, Y87 + 2.25, -5.9, mats.bulkheadWall);
  addBoxMesh(21.6, 4.5, 0.3, 0, Y87 + 2.25, -5.9, mats.bulkheadWall);
  addBoxMesh(3.4, 4.5, 0.3, 15.7, Y87 + 2.25, -5.9, mats.bulkheadWall);
  addWallCollider('87-south-l', -17.6, -13.8, Y87, Y87 + 4.4, -6.15, -5.75);
  addWallCollider('87-south-mid', -10.8, 10.8, Y87, Y87 + 4.4, -6.15, -5.75);
  addWallCollider('87-south-r', 13.8, 17.6, Y87, Y87 + 4.4, -6.15, -5.75);

  // Central Collapsed Partition separating Dining Wing A and Dining Wing B
  for (let i = 0; i < 6; i++) {
    const gz = -8.0 - i * 2.5;
    const beam = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 1.4, 1.5)), mats.debrisSteel);
    beam.position.set(i % 2 === 0 ? -0.4 : 0.4, Y87 + 0.7 + (i % 3) * 0.45, gz);
    beam.rotation.set(0.18 * (i % 2 ? 1 : -1), 0.25 * i, 0.14);
    beam.castShadow = true;
    group.add(beam);
  }
  for (let gz = -7.0; gz >= -21.5; gz -= 2.4) {
    addBoxMesh(0.45, 4.3, 0.45, 0, Y87 + 2.15, gz, mats.bulkheadRib);
  }
  addWallCollider('87-center-collapse', -2.3, 2.3, Y87, Y87 + 4.4, -22.6, -5.8);
  addSign('중앙 격벽 붕괴', '87층 통과 불가 · 88층 횡단 연결로 이용', 'red', -2.45, Y87 + 2.4, -14.0, -Math.PI / 2, 2.8, 0.85);
  addSign('중앙 격벽 붕괴', 'A구역 차단됨 · 본 구역(B) 출구 이용', 'amber', 2.45, Y87 + 2.4, -14.0, Math.PI / 2, 2.8, 0.85);

  const addDiningSet = (tx: number, tz: number, overturned = false) => {
    const ped = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.28, 0.78, 12)), mats.brassRail);
    ped.position.set(tx, Y87 + 0.39, tz);
    const top = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.09, 20)), mats.tableCloth);
    top.position.set(tx, Y87 + 0.82, tz);
    if (overturned) {
      top.rotation.z = 0.22;
      top.position.y -= 0.08;
    }
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(ped, top);

    for (let c = 0; c < 4; c++) {
      const ang = (c * Math.PI) / 2 + 0.4;
      const cx = tx + Math.cos(ang) * 1.15;
      const cz = tz + Math.sin(ang) * 1.15;
      const chair = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.82, 0.44)), mats.darkWood);
      chair.position.set(cx, Y87 + 0.41, cz);
      chair.rotation.y = -ang;
      if (overturned && c === 1) {
        chair.rotation.z = Math.PI / 2.2;
        chair.position.y = Y87 + 0.24;
      }
      group.add(chair);
    }
    addWallCollider(`table-${tx}-${tz}`, tx - 1.05, tx + 1.05, Y87, Y87 + 1.6, tz - 1.05, tz + 1.05);
  };

  addDiningSet(-15.3, -11.5);
  addDiningSet(-7.2, -11.5, true);
  addDiningSet(-15.3, -17.0, true);
  addDiningSet(-7.2, -17.0);

  addDiningSet(7.2, -11.5);
  addDiningSet(15.3, -11.5, true);
  addDiningSet(7.2, -17.0, true);
  addDiningSet(15.3, -17.0);

  collision.addSurface({
    id: '87-dining-A',
    minX: -17.4,
    maxX: -2.4,
    minZ: -22.4,
    maxZ: -6.0,
    yAt: () => Y87,
    deckNum: 87,
    deckLabel: '87층 식당 (A구역)',
    wingLabel: 'A구역 식당',
  });
  collision.addSurface({
    id: '87-dining-B',
    minX: 2.4,
    maxX: 17.4,
    minZ: -22.4,
    maxZ: -6.0,
    yAt: () => Y87,
    deckNum: 87,
    deckLabel: '87층 식당 (B구역)',
    wingLabel: 'B구역 식당',
  });

  // Exit A
  const exitAPos = new THREE.Vector3(-12.3, Y87, -21.8);
  addBoxMesh(2.6, 3.1, 0.22, -12.3, Y87 + 1.55, -22.4, mats.bulkheadRib);
  const exitASignMat = addSign('비상 탈출구 A', 'EXIT · 구명정 승선 구역', 'green', -12.3, Y87 + 3.55, -22.35, 0, 2.8, 0.85);
  const exitADoorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 2.75, 0.14)), mats.exitGreenGlow);
  exitADoorPanel.position.set(-12.3, Y87 + 1.4, -22.34);
  group.add(exitADoorPanel);
  addLampFixture(-12.3, Y87 + 4.1, -21.0, 'red');

  // Barricade over Exit A (blocks Exit A on impact!)
  const exitABarricade = new THREE.Group();
  exitABarricade.position.set(-12.3, Y87, -20.9);
  const girder1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.8, 0.65, 0.7)), mats.debrisSteel);
  girder1.position.set(0, 1.3, 0);
  girder1.rotation.z = 0.22;
  const girder2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(4.6, 0.65, 0.7)), mats.debrisSteel);
  girder2.position.set(0.2, 0.75, 0.2);
  girder2.rotation.z = -0.3;
  const sandstoneMound = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.3, 1)), mats.spiderChitin);
  sandstoneMound.position.set(-0.4, 0.9, 0.35);
  sandstoneMound.scale.set(1.7, 0.9, 0.65);
  const blockedBeacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.35, 0.2)), mats.exitBlockedRedGlow);
  blockedBeacon.position.set(0, 2.35, 0.5);
  exitABarricade.add(girder1, girder2, sandstoneMound, blockedBeacon);
  exitABarricade.visible = false;
  group.add(exitABarricade);
  addWallCollider('87-exit-A-barricade', -15.5, -9.2, Y87, Y87 + 3.5, -22.5, -20.0, false);

  // Radiating floor impact cracks & scattered debris in 87A under the shaft (X=-12.3, Z=-19.2)
  const deck87ImpactCracks = new THREE.Group();
  deck87ImpactCracks.position.set(-12.3, Y87 + 0.02, -19.2);
  for (let i = 0; i < 6; i++) {
    const ang = (i * Math.PI) / 3 + 0.2;
    const crack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.03, 0.14)), mats.spiderDarkJoint);
    crack.position.set(Math.cos(ang) * 1.1, 0, Math.sin(ang) * 1.1);
    crack.rotation.y = -ang;
    deck87ImpactCracks.add(crack);
  }
  deck87ImpactCracks.visible = false;
  group.add(deck87ImpactCracks);

  // Falling sandstone/steel rubble chunks for the shaft shatter event
  const debrisChunks: FallingDebrisChunk[] = [];
  const debrisGeoA = trackGeo(new THREE.DodecahedronGeometry(0.24, 0));
  const debrisGeoB = trackGeo(new THREE.BoxGeometry(0.36, 0.16, 0.28));
  for (let i = 0; i < 20; i++) {
    const mesh = new THREE.Mesh(i % 2 === 0 ? debrisGeoA : debrisGeoB, i % 3 === 0 ? mats.debrisSteel : mats.spiderChitin);
    mesh.visible = false;
    mesh.castShadow = true;
    group.add(mesh);
    debrisChunks.push({
      mesh,
      vel: new THREE.Vector3(),
      rotVel: new THREE.Vector3(),
      settled: true,
    });
  }

  // Exit B
  const exitBPos = new THREE.Vector3(12.3, Y87, -21.8);
  addBoxMesh(2.6, 3.1, 0.22, 12.3, Y87 + 1.55, -22.4, mats.bulkheadRib);
  addSign('비상 탈출구 B', 'EXIT · 구명정 승선 구역 [E] 탈출', 'green', 12.3, Y87 + 3.55, -22.35, 0, 2.9, 0.85);
  const exitBDoorPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.1, 2.75, 0.14)), mats.exitGreenGlow);
  exitBDoorPanel.position.set(12.3, Y87 + 1.4, -22.34);
  group.add(exitBDoorPanel);
  addLampFixture(12.3, Y87 + 4.1, -21.0, 'green');
  addLampFixture(12.3, Y87 + 4.1, -13.0, 'amber');
  addLampFixture(-12.3, Y87 + 4.1, -13.0, 'amber');

  const emergencyLampLights: THREE.PointLight[] = [];
  for (let i = 0; i < 3; i++) {
    const pl = new THREE.PointLight(0xf59e0b, 2.4, 19, 1.7);
    group.add(pl);
    emergencyLampLights.push(pl);
  }

  const triggerHatchCrack = () => {
    deck89CrackGroup.visible = true;
  };

  const triggerShaftShatter = () => {
    deck89CrackGroup.visible = true;
    hatchPanelGroup.visible = false;
    collision.setSolidActive('89A-shaft-hatch', false);

    // Spawn tumbling sandstone/steel chunks down the shaft
    for (let i = 0; i < debrisChunks.length; i++) {
      const c = debrisChunks[i];
      c.mesh.visible = true;
      c.mesh.position.set(
        shaftTopPos.x + (Math.random() - 0.5) * 2.2,
        DECK_Y[89] - 0.2 - Math.random() * 0.4,
        shaftTopPos.z + (Math.random() - 0.5) * 2.0
      );
      c.vel.set((Math.random() - 0.5) * 2.4, -1.5 - Math.random() * 3.0, (Math.random() - 0.5) * 2.4);
      c.rotVel.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      c.settled = false;
    }
  };

  const triggerExitABlockImpact = () => {
    exitABarricade.visible = true;
    deck87ImpactCracks.visible = true;
    collision.setSolidActive('87-exit-A-barricade', true);
    exitADoorPanel.material = mats.exitBlockedRedGlow;
    exitASignMat.emissive.setHex(0xff3b30);
  };

  const resetEvents = () => {
    deck89CrackGroup.visible = false;
    hatchPanelGroup.visible = true;
    collision.setSolidActive('89A-shaft-hatch', true);
    exitABarricade.visible = false;
    deck87ImpactCracks.visible = false;
    collision.setSolidActive('87-exit-A-barricade', false);
    exitADoorPanel.material = mats.exitGreenGlow;
    exitASignMat.emissive.setHex(0xffffff);
    for (const c of debrisChunks) {
      c.mesh.visible = false;
      c.settled = true;
    }
  };

  const updateDynamic = (
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    batteryPicked: boolean,
    exitABlocked: boolean
  ) => {
    batteryGroup.visible = !batteryPicked;
    if (!batteryPicked) {
      batteryGroup.rotation.y = elapsed * 1.8;
      batteryGroup.position.y = Y92 + 1.14 + Math.sin(elapsed * 3.2) * 0.06;
    }

    if (exitABlocked && !exitABarricade.visible) {
      triggerExitABlockImpact();
    }

    // Animate falling debris chunks inside the vertical shaft
    for (const c of debrisChunks) {
      if (c.settled || !c.mesh.visible) continue;
      c.vel.y -= 18 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      c.mesh.rotation.x += c.rotVel.x * dt;
      c.mesh.rotation.y += c.rotVel.y * dt;
      c.mesh.rotation.z += c.rotVel.z * dt;
      if (c.mesh.position.y <= Y87 + 0.18) {
        c.mesh.position.y = Y87 + 0.18;
        if (Math.abs(c.vel.y) > 2.2) {
          c.vel.y = -c.vel.y * 0.28;
          c.vel.x *= 0.5;
          c.vel.z *= 0.5;
        } else {
          c.settled = true;
        }
      }
    }

    cinemaProjectorLight.intensity = 12 + Math.sin(elapsed * 19) * 3.5 + (Math.sin(elapsed * 3.7) > 0.7 ? 6 : 0);

    const sorted = lampPositions
      .map((l) => ({ l, d: l.pos.distanceToSquared(playerPos) }))
      .sort((a, b) => a.d - b.d);

    for (let i = 0; i < emergencyLampLights.length; i++) {
      const target = sorted[i]?.l;
      const pl = emergencyLampLights[i];
      if (target) {
        pl.position.copy(target.pos);
        pl.color.setHex(target.color);
        const flicker = target.color === 0xff3b30 ? 0.8 + 0.2 * Math.sin(elapsed * 11 + i * 2) : 1;
        pl.intensity = target.baseIntensity * flicker;
      }
    }
  };

  return {
    group,
    collision,
    batteryGroup,
    batteryPos,
    exitAPos,
    exitBPos,
    shaftTopPos,
    shaftBottomPos,
    exitABarricade,
    exitASignMat,
    deck89CrackGroup,
    deck87ImpactCracks,
    cinemaProjectorLight,
    emergencyLampLights,
    lampPositions,
    triggerHatchCrack,
    triggerShaftShatter,
    triggerExitABlockImpact,
    resetEvents,
    updateDynamic,
    dispose: () => {
      extraGeos.forEach((g) => g.dispose());
      extraMats.forEach((m) => m.dispose());
      extraTexs.forEach((t) => t.dispose());
    },
  };
}
