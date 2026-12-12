import * as THREE from 'three';
import { CollisionWorld } from './collision';
import { MaterialLibrary } from './materials';
import { DECK_Y } from './world';

export type MonsterState =
  | 'dormant_ceiling'
  | 'ceiling_stalk'
  | 'ceiling_drop'
  | 'chase'
  | 'waiting'
  | 'breach_approach'
  | 'shaft_drop';

interface LegRig {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
  side: -1 | 1;
  index: number;
  baseYaw: number;
}

export interface NavNode {
  id: string;
  pos: THREE.Vector3;
  neighbors: string[];
  breachOnly?: boolean;
  narrow?: boolean;
}

export const NAV_NODES: Record<string, NavNode> = {
  // Deck 92 Cinema & Open Doorway
  'cin-back': { id: 'cin-back', pos: new THREE.Vector3(0, DECK_Y[92], -17.5), neighbors: ['cin-mid'] },
  'cin-mid': { id: 'cin-mid', pos: new THREE.Vector3(0, DECK_Y[92], -11.0), neighbors: ['cin-back', 'cin-door'] },
  'cin-door': { id: 'cin-door', pos: new THREE.Vector3(0, DECK_Y[92], -6.0), neighbors: ['cin-mid', 'lob-north'] },

  // Deck 92 Lobby (wide clearance lanes around reception desk, battery stand, and 4 pillars)
  'lob-north': { id: 'lob-north', pos: new THREE.Vector3(0, DECK_Y[92], -4.0), neighbors: ['cin-door', 'lob-nw', 'lob-ne'] },
  'lob-nw': { id: 'lob-nw', pos: new THREE.Vector3(-3.9, DECK_Y[92], -4.0), neighbors: ['lob-north', 'lob-far-nw', 'lob-west'] },
  'lob-ne': { id: 'lob-ne', pos: new THREE.Vector3(3.9, DECK_Y[92], -4.0), neighbors: ['lob-north', 'lob-far-ne'] },
  'lob-far-nw': { id: 'lob-far-nw', pos: new THREE.Vector3(-8.3, DECK_Y[92], -4.0), neighbors: ['lob-nw', 'lob-sw'] },
  'lob-far-ne': { id: 'lob-far-ne', pos: new THREE.Vector3(8.3, DECK_Y[92], -4.0), neighbors: ['lob-ne', 'lob-east'] },
  'lob-west': { id: 'lob-west', pos: new THREE.Vector3(-3.9, DECK_Y[92], 1.5), neighbors: ['lob-nw', 'lob-south-w'] },
  'lob-sw': { id: 'lob-sw', pos: new THREE.Vector3(-8.3, DECK_Y[92], 2.5), neighbors: ['lob-far-nw', 'lob-door-A'] },
  'lob-east': { id: 'lob-east', pos: new THREE.Vector3(8.3, DECK_Y[92], 2.5), neighbors: ['lob-far-ne', 'lob-door-B'] },
  'lob-south-w': { id: 'lob-south-w', pos: new THREE.Vector3(-3.9, DECK_Y[92], 7.0), neighbors: ['lob-west', 'lob-south', 'lob-door-A'] },
  'lob-south': { id: 'lob-south', pos: new THREE.Vector3(0, DECK_Y[92], 7.0), neighbors: ['lob-south-w', 'lob-south-e'] },
  'lob-south-e': { id: 'lob-south-e', pos: new THREE.Vector3(4.2, DECK_Y[92], 7.0), neighbors: ['lob-south', 'lob-door-B'] },
  'lob-door-A': { id: 'lob-door-A', pos: new THREE.Vector3(-8.6, DECK_Y[92], 7.0), neighbors: ['lob-sw', 'lob-south-w', '92A'] },
  'lob-door-B': { id: 'lob-door-B', pos: new THREE.Vector3(8.6, DECK_Y[92], 7.0), neighbors: ['lob-east', 'lob-south-e', '92B'] },

  // Wing A Stairwell
  '92A': { id: '92A', pos: new THREE.Vector3(-12.3, DECK_Y[92], 7.0), neighbors: ['lob-door-A', '92A-top'], narrow: true },
  '92A-top': { id: '92A-top', pos: new THREE.Vector3(-12.3, DECK_Y[92], 5.0), neighbors: ['92A', '91A-bot'], narrow: true },
  '91A-bot': { id: '91A-bot', pos: new THREE.Vector3(-12.3, DECK_Y[91], -6.0), neighbors: ['92A-top', '91A-in'], narrow: true },
  '91A-in': { id: '91A-in', pos: new THREE.Vector3(-12.3, DECK_Y[91], -8.0), neighbors: ['91A-bot', '91A-out'], narrow: true },
  '91A-out': { id: '91A-out', pos: new THREE.Vector3(-15.7, DECK_Y[91], -8.0), neighbors: ['91A-in', '91A-top'], narrow: true },
  '91A-top': { id: '91A-top', pos: new THREE.Vector3(-15.7, DECK_Y[91], -6.0), neighbors: ['91A-out', '90A-bot'], narrow: true },
  '90A-bot': { id: '90A-bot', pos: new THREE.Vector3(-15.7, DECK_Y[90], 5.0), neighbors: ['91A-top', '90A-out'], narrow: true },
  '90A-out': { id: '90A-out', pos: new THREE.Vector3(-15.7, DECK_Y[90], 7.0), neighbors: ['90A-bot', '90A-in'], narrow: true },
  '90A-in': { id: '90A-in', pos: new THREE.Vector3(-12.3, DECK_Y[90], 7.0), neighbors: ['90A-out', '90A-top'], narrow: true },
  '90A-top': { id: '90A-top', pos: new THREE.Vector3(-12.3, DECK_Y[90], 5.0), neighbors: ['90A-in', '89A-bot'], narrow: true },
  '89A-bot': { id: '89A-bot', pos: new THREE.Vector3(-12.3, DECK_Y[89], -6.0), neighbors: ['90A-top', '89A-in'], narrow: true },
  '89A-in': { id: '89A-in', pos: new THREE.Vector3(-12.3, DECK_Y[89], -8.0), neighbors: ['89A-bot', '89A-out', '89A-catwalk'], narrow: true },
  '89A-out': { id: '89A-out', pos: new THREE.Vector3(-15.7, DECK_Y[89], -8.0), neighbors: ['89A-in', '89A-top'], narrow: true },
  '89A-top': { id: '89A-top', pos: new THREE.Vector3(-15.7, DECK_Y[89], -6.0), neighbors: ['89A-out', '88A-bot'], narrow: true },
  '89A-catwalk': { id: '89A-catwalk', pos: new THREE.Vector3(-12.3, DECK_Y[89], -13.5), neighbors: ['89A-in', '89A-breach'], breachOnly: true, narrow: true },
  '89A-breach': { id: '89A-breach', pos: new THREE.Vector3(-12.3, DECK_Y[89], -19.2), neighbors: ['89A-catwalk'], breachOnly: true, narrow: true },
  '88A-bot': { id: '88A-bot', pos: new THREE.Vector3(-15.7, DECK_Y[88], 5.0), neighbors: ['89A-top', '88A-out'], narrow: true },
  '88A-out': { id: '88A-out', pos: new THREE.Vector3(-15.7, DECK_Y[88], 7.0), neighbors: ['88A-bot', '88A-in'], narrow: true },
  '88A-in': { id: '88A-in', pos: new THREE.Vector3(-12.3, DECK_Y[88], 7.0), neighbors: ['88A-out', '88A-top', '88M-W'], narrow: true },
  '88A-top': { id: '88A-top', pos: new THREE.Vector3(-12.3, DECK_Y[88], 5.0), neighbors: ['88A-in', '87A-bot'], narrow: true },
  '87A-bot': { id: '87A-bot', pos: new THREE.Vector3(-12.3, DECK_Y[87], -6.0), neighbors: ['88A-top', '87A-mid'], narrow: true },
  '87A-mid': { id: '87A-mid', pos: new THREE.Vector3(-12.3, DECK_Y[87], -11.5), neighbors: ['87A-bot', '87A-north'] },
  '87A-north': { id: '87A-north', pos: new THREE.Vector3(-12.3, DECK_Y[87], -17.8), neighbors: ['87A-mid'] },

  // 88F Cross-Corridor
  '88M-W': { id: '88M-W', pos: new THREE.Vector3(-7.0, DECK_Y[88], 7.0), neighbors: ['88A-in', '88M-C'], narrow: true },
  '88M-C': { id: '88M-C', pos: new THREE.Vector3(0, DECK_Y[88], 7.0), neighbors: ['88M-W', '88M-E'], narrow: true },
  '88M-E': { id: '88M-E', pos: new THREE.Vector3(7.0, DECK_Y[88], 7.0), neighbors: ['88M-C', '88B-in'], narrow: true },

  // Wing B Stairwell
  '92B': { id: '92B', pos: new THREE.Vector3(12.3, DECK_Y[92], 7.0), neighbors: ['lob-door-B', '92B-top'], narrow: true },
  '92B-top': { id: '92B-top', pos: new THREE.Vector3(12.3, DECK_Y[92], 5.0), neighbors: ['92B', '91B-bot'], narrow: true },
  '91B-bot': { id: '91B-bot', pos: new THREE.Vector3(12.3, DECK_Y[91], -6.0), neighbors: ['92B-top', '91B-in'], narrow: true },
  '91B-in': { id: '91B-in', pos: new THREE.Vector3(12.3, DECK_Y[91], -8.0), neighbors: ['91B-bot', '91B-out'], narrow: true },
  '91B-out': { id: '91B-out', pos: new THREE.Vector3(15.7, DECK_Y[91], -8.0), neighbors: ['91B-in', '91B-top'], narrow: true },
  '91B-top': { id: '91B-top', pos: new THREE.Vector3(15.7, DECK_Y[91], -6.0), neighbors: ['91B-out', '90B-bot'], narrow: true },
  '90B-bot': { id: '90B-bot', pos: new THREE.Vector3(15.7, DECK_Y[90], 5.0), neighbors: ['91B-top', '90B-out'], narrow: true },
  '90B-out': { id: '90B-out', pos: new THREE.Vector3(15.7, DECK_Y[90], 7.0), neighbors: ['90B-bot', '90B-in'], narrow: true },
  '90B-in': { id: '90B-in', pos: new THREE.Vector3(12.3, DECK_Y[90], 7.0), neighbors: ['90B-out', '90B-top'], narrow: true },
  '90B-top': { id: '90B-top', pos: new THREE.Vector3(12.3, DECK_Y[90], 5.0), neighbors: ['90B-in', '89B-bot'], narrow: true },
  '89B-bot': { id: '89B-bot', pos: new THREE.Vector3(12.3, DECK_Y[89], -6.0), neighbors: ['90B-top', '89B-in'], narrow: true },
  '89B-in': { id: '89B-in', pos: new THREE.Vector3(12.3, DECK_Y[89], -8.0), neighbors: ['89B-bot', '89B-out'], narrow: true },
  '89B-out': { id: '89B-out', pos: new THREE.Vector3(15.7, DECK_Y[89], -8.0), neighbors: ['89B-in', '89B-top'], narrow: true },
  '89B-top': { id: '89B-top', pos: new THREE.Vector3(15.7, DECK_Y[89], -6.0), neighbors: ['89B-out', '88B-bot'], narrow: true },
  '88B-bot': { id: '88B-bot', pos: new THREE.Vector3(15.7, DECK_Y[88], 5.0), neighbors: ['89B-top', '88B-out'], narrow: true },
  '88B-out': { id: '88B-out', pos: new THREE.Vector3(15.7, DECK_Y[88], 7.0), neighbors: ['88B-bot', '88B-in'], narrow: true },
  '88B-in': { id: '88B-in', pos: new THREE.Vector3(12.3, DECK_Y[88], 7.0), neighbors: ['88B-out', '88B-top', '88M-E'], narrow: true },
  '88B-top': { id: '88B-top', pos: new THREE.Vector3(12.3, DECK_Y[88], 5.0), neighbors: ['88B-in', '87B-bot'], narrow: true },
  '87B-bot': { id: '87B-bot', pos: new THREE.Vector3(12.3, DECK_Y[87], -6.0), neighbors: ['88B-top', '87B-mid'], narrow: true },
  '87B-mid': { id: '87B-mid', pos: new THREE.Vector3(12.3, DECK_Y[87], -11.5), neighbors: ['87B-bot', '87B-north'] },
  '87B-north': { id: '87B-north', pos: new THREE.Vector3(12.3, DECK_Y[87], -17.8), neighbors: ['87B-mid'] },
};

function isNarrowZone(pos: THREE.Vector3): boolean {
  // Stairwells (|X| > 10.2) or 88F Cross-Corridor (Y in [2.5, 6.0]) or 89A catwalk
  if (Math.abs(pos.x) > 10.2 && pos.z > -10.5) return true;
  if (pos.y > 2.2 && pos.y < 16.5 && Math.abs(pos.x) < 18) return true;
  if (pos.x < -10.2 && pos.y > 5.5 && pos.z < -9.5) return true;
  return false;
}

export function findReachableNode(
  pos: THREE.Vector3,
  collision: CollisionWorld,
  allowBreachNodes = false
): string | null {
  let bestClear: string | null = null;
  let bestClearD = Infinity;
  let bestLos: string | null = null;
  let bestLosD = Infinity;
  let bestFallback: string | null = null;
  let bestFallbackD = Infinity;

  for (const key in NAV_NODES) {
    const n = NAV_NODES[key];
    if (n.breachOnly && !allowBreachNodes) continue;
    const dy = (n.pos.y - pos.y) * 2.8;
    const dx = n.pos.x - pos.x;
    const dz = n.pos.z - pos.z;
    const d = dx * dx + dy * dy + dz * dz;

    if (collision.hasClearPath(pos, n.pos, 0.58, 2.0)) {
      if (d < bestClearD) {
        bestClearD = d;
        bestClear = key;
      }
    } else if (collision.hasLineOfSight(pos, n.pos, 0.9)) {
      if (d < bestLosD) {
        bestLosD = d;
        bestLos = key;
      }
    } else if (Math.abs(n.pos.y - pos.y) < 2.2 && d < bestFallbackD) {
      bestFallbackD = d;
      bestFallback = key;
    }
  }

  return bestClear ?? bestLos ?? bestFallback;
}

export function findAStarPath(
  startId: string,
  goalId: string,
  collision: CollisionWorld,
  allowBreachNodes = false
): string[] | null {
  if (startId === goalId) return [startId];
  if (!NAV_NODES[startId] || !NAV_NODES[goalId]) return null;

  const open = new Set<string>([startId]);
  const cameFrom: Record<string, string> = {};
  const gScore: Record<string, number> = { [startId]: 0 };
  const fScore: Record<string, number> = {
    [startId]: NAV_NODES[startId].pos.distanceTo(NAV_NODES[goalId].pos),
  };

  while (open.size > 0) {
    let cur = '';
    let lowestF = Infinity;
    for (const id of open) {
      const f = fScore[id] ?? Infinity;
      if (f < lowestF) {
        lowestF = f;
        cur = id;
      }
    }

    if (cur === goalId) {
      const path: string[] = [cur];
      while (cameFrom[cur]) {
        cur = cameFrom[cur];
        path.unshift(cur);
      }
      return path;
    }

    open.delete(cur);
    const curNode = NAV_NODES[cur];

    for (const nbId of curNode.neighbors) {
      const nb = NAV_NODES[nbId];
      if (!nb) continue;
      if (nb.breachOnly && !allowBreachNodes) continue;

      // Dynamically respect walls, pillars, closed doors & body clearance along the edge!
      const edgeRadius = curNode.narrow || nb.narrow ? 0.55 : 0.78;
      if (!collision.hasClearPath(curNode.pos, nb.pos, edgeRadius, 2.0)) continue;

      const tentativeG = (gScore[cur] ?? Infinity) + curNode.pos.distanceTo(nb.pos);
      if (tentativeG < (gScore[nbId] ?? Infinity)) {
        cameFrom[nbId] = cur;
        gScore[nbId] = tentativeG;
        fScore[nbId] = tentativeG + nb.pos.distanceTo(NAV_NODES[goalId].pos);
        open.add(nbId);
      }
    }
  }

  return null;
}

export interface MonsterUpdateResult {
  hitPlayer: boolean;
  distance: number;
  justDroppedLobby: boolean;
  justShatteredShaft: boolean;
  justLanded87A: boolean;
}

export class SpiderMonster {
  public group: THREE.Group;
  public pos = new THREE.Vector3(0, DECK_Y[92] + 4.95, -17.5);
  public state: MonsterState = 'dormant_ceiling';
  public spawned = false;
  public foldFactor = 0;

  private bodyRoot: THREE.Group;
  private thoraxMesh: THREE.Mesh;
  private abdomenMesh: THREE.Mesh;
  private torsoPivot: THREE.Group;
  private headPivot: THREE.Group;
  private jawPivot: THREE.Group;
  private armLPivot: THREE.Group;
  private armRPivot: THREE.Group;
  private legs: LegRig[] = [];
  private backRimLight: THREE.PointLight;
  private attackCooldown = 0;
  private dropVelY = 0;
  private mouthOpen = 0.08;
  private armReach = 0;
  private activePath: string[] = [];
  private pathRecalcTimer = 0;
  private waitingTimer = 0;
  private geos: THREE.BufferGeometry[] = [];
  private _dir = new THREE.Vector3();

  constructor(mats: MaterialLibrary) {
    this.group = new THREE.Group();
    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    const track = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geos.push(g);
      return g;
    };

    // 1. Central Cephalothorax & Low, Elongated Convex Oval Abdomen (Hairless Cracked Sandstone)
    this.thoraxMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.68, 18, 14)), mats.spiderChitin);
    this.thoraxMesh.scale.set(1.1, 0.72, 1.35);
    this.thoraxMesh.position.set(0, 1.98, 0.15);
    this.thoraxMesh.castShadow = true;

    // Low, long, convex oval abdomen trailing behind thorax
    this.abdomenMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.88, 22, 16)), mats.spiderChitin);
    this.abdomenMesh.scale.set(1.16, 0.72, 1.92);
    this.abdomenMesh.position.set(0, 1.72, -1.55);
    this.abdomenMesh.castShadow = true;

    // Carved sandstone dorsal ridges (irregular eroded plates, no hair)
    for (let i = 0; i < 4; i++) {
      const ridge = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.9 - i * 0.12, 0.12, 0.36)),
        mats.spiderDarkJoint
      );
      ridge.position.set(0, 2.28 - i * 0.1, -0.75 - i * 0.48);
      ridge.rotation.x = -0.18;
      this.bodyRoot.add(ridge);
    }
    this.bodyRoot.add(this.thoraxMesh, this.abdomenMesh);

    // 2. Eight Thick-Jointed, Tapering Pointed Legs (~4.0m overall height at knees when open)
    const legAngles = [0.72, 0.25, -0.22, -0.68];
    for (const side of [-1, 1] as const) {
      for (let i = 0; i < 4; i++) {
        const hip = new THREE.Group();
        hip.position.set(side * 0.54, 1.95, 0.58 - i * 0.44);
        const baseYaw = side * (Math.PI / 2 - legAngles[i]);
        hip.rotation.y = baseYaw;

        // Thick coxa joint
        const coxa = new THREE.Mesh(track(new THREE.SphereGeometry(0.19, 10, 10)), mats.spiderDarkJoint);
        hip.add(coxa);

        // Thick femur rising high above body (~3.9m-4.05m total spider silhouette height)
        const femur = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.115, 0.165, 1.95, 10)),
          mats.spiderChitin
        );
        femur.rotation.z = -Math.PI / 4.2;
        femur.position.set(0.66, 0.72, 0);
        femur.castShadow = true;

        // Heavy knee joint sphere
        const kneePos = new THREE.Vector3(1.32, 1.44, 0);
        const kneeJoint = new THREE.Mesh(track(new THREE.SphereGeometry(0.155, 10, 10)), mats.spiderDarkJoint);
        kneeJoint.position.copy(kneePos);

        const knee = new THREE.Group();
        knee.position.copy(kneePos);

        // Upper tibia narrowing downward
        const tibia = new THREE.Mesh(
          track(new THREE.CylinderGeometry(0.105, 0.055, 1.75, 10)),
          mats.spiderChitin
        );
        tibia.rotation.z = Math.PI / 11;
        tibia.position.set(0.24, -0.84, 0);
        tibia.castShadow = true;

        const ankle = new THREE.Group();
        ankle.position.set(0.48, -1.68, 0);

        // Sharp pointed sandstone claw tip reaching down to floor Y=0
        const tarsus = new THREE.Mesh(track(new THREE.ConeGeometry(0.055, 1.75, 8)), mats.spiderDarkJoint);
        tarsus.rotation.z = Math.PI; // point straight down
        tarsus.position.set(0.08, -0.86, 0);
        tarsus.castShadow = true;

        ankle.add(tarsus);
        knee.add(tibia, ankle);
        hip.add(femur, kneeJoint, knee);
        this.bodyRoot.add(hip);

        this.legs.push({ hip, knee, ankle, side, index: i, baseYaw });
      }
    }

    // 3. Front Thin Small Adult Human Upper Body from Waist, Hanging Forward & Downward
    this.torsoPivot = new THREE.Group();
    this.torsoPivot.position.set(0, 1.72, 0.96);
    this.bodyRoot.add(this.torsoPivot);

    // Waist junction in dusty sandstone workwear
    const waist = new THREE.Mesh(track(new THREE.CylinderGeometry(0.17, 0.14, 0.24, 10)), mats.spiderWorkwear);
    waist.position.set(0, -0.1, 0.04);
    waist.rotation.x = 0.28;

    // Slender human torso in dusty sand-colored workwear coveralls
    const chest = new THREE.Mesh(track(new THREE.CylinderGeometry(0.21, 0.15, 0.62, 12)), mats.spiderWorkwear);
    chest.position.set(0, -0.44, 0.14);
    chest.rotation.x = 0.34;
    chest.castShadow = true;

    const shoulders = new THREE.Mesh(track(new THREE.BoxGeometry(0.48, 0.14, 0.22)), mats.spiderWorkwear);
    shoulders.position.set(0, -0.7, 0.24);
    shoulders.rotation.x = 0.34;
    this.torsoPivot.add(waist, chest, shoulders);

    // 4. Small Coarse Burlap Sack Head — NO Eyes, NO Eye Sockets, NO Nose, Crooked Torn Black Mouth!
    this.headPivot = new THREE.Group();
    this.headPivot.position.set(0, -0.82, 0.32);
    this.torsoPivot.add(this.headPivot);

    const neck = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.08, 0.14, 8)), mats.spiderSackHead);
    neck.position.set(0, -0.04, 0.02);

    // Upper featureless rough sack cranium (NO eyes, NO sockets, NO nose)
    const sackHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.165, 14, 12)), mats.spiderSackHead);
    sackHead.scale.set(0.86, 1.08, 0.92);
    sackHead.position.set(0, -0.18, 0.04);
    sackHead.castShadow = true;

    // Deep black interior cavity of the crooked torn mouth
    const mouthCavity = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.12, 0.12)), mats.spiderMouthVoid);
    mouthCavity.position.set(0.035, -0.24, 0.11);
    mouthCavity.rotation.z = -0.34; // crooked upward tear toward right cheek!
    mouthCavity.rotation.y = 0.28;

    // Hinged lower jaw sackcloth flap that rips open wide during chase
    this.jawPivot = new THREE.Group();
    this.jawPivot.position.set(0.02, -0.23, 0.12);
    this.jawPivot.rotation.z = -0.34;
    this.jawPivot.rotation.y = 0.24;

    const lowerLip = new THREE.Mesh(track(new THREE.BoxGeometry(0.19, 0.065, 0.13)), mats.spiderSackHead);
    lowerLip.position.set(0.015, -0.04, 0.02);
    const tornSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.022, 0.135)), mats.spiderMouthVoid);
    tornSeam.position.set(0.02, -0.005, 0.025);
    this.jawPivot.add(lowerLip, tornSeam);

    this.headPivot.add(neck, sackHead, mouthCavity, this.jawPivot);

    // 5. Two Slender Hanging Arms in Workwear Sleeves (Right arm reaches forward during chase!)
    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.25, -0.7, 0.24);
      const upper = new THREE.Mesh(track(new THREE.CylinderGeometry(0.052, 0.044, 0.36, 8)), mats.spiderWorkwear);
      upper.position.y = -0.18;
      const forearm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.034, 0.36, 8)), mats.spiderWorkwear);
      forearm.position.set(0, -0.5, 0.06);
      forearm.rotation.x = -0.22;
      const hand = new THREE.Mesh(track(new THREE.BoxGeometry(0.055, 0.13, 0.04)), mats.spiderSackHead);
      hand.position.set(0, -0.72, 0.1);
      shoulder.add(upper, forearm, hand);
      this.torsoPivot.add(shoulder);
      return shoulder;
    };
    this.armLPivot = buildArm(-1);
    this.armRPivot = buildArm(1);

    // Emergency backlight rim on the rear carapace to carve crisp 4m silhouette in darkness
    this.backRimLight = new THREE.PointLight(0xff4d32, 3.2, 13, 1.6);
    this.backRimLight.position.set(0, 2.8, -1.8);
    this.group.add(this.backRimLight);

    this.reset();
  }

  public reset() {
    this.state = 'dormant_ceiling';
    this.spawned = false;
    this.foldFactor = 0;
    this.attackCooldown = 0;
    this.dropVelY = 0;
    this.mouthOpen = 0.08;
    this.armReach = 0;
    this.activePath = [];
    this.pathRecalcTimer = 0;
    this.waitingTimer = 0;

    // Clinging upside-down to Cinema ceiling rafters (Y = 23.0)
    this.pos.set(0, DECK_Y[92] + 4.95, -17.5);
    this.group.position.copy(this.pos);
    this.bodyRoot.rotation.set(Math.PI, 0, 0);
    this.bodyRoot.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
  }

  public triggerReveal() {
    if (this.spawned) return;
    this.spawned = true;
    this.state = 'ceiling_stalk';
  }

  public triggerBreachScript() {
    if (!this.spawned) {
      this.spawned = true;
    }
    if (this.state === 'shaft_drop' || this.pos.y < DECK_Y[89] - 1.5) return;
    this.state = 'breach_approach';
    this.activePath = [];
    this.pathRecalcTimer = 0;
  }

  private getCurrentClearance(): { radius: number; height: number } {
    const radius = THREE.MathUtils.lerp(0.95, 0.58, this.foldFactor);
    const height = THREE.MathUtils.lerp(3.85, 2.45, this.foldFactor);
    return { radius, height };
  }

  private updateLegAndTorsoPose(
    dt: number,
    elapsed: number,
    isMoving: boolean,
    isChasingHard: boolean,
    ceilingMode: boolean
  ) {
    const targetFold = ceilingMode ? 0.55 : isNarrowZone(this.pos) ? 1.0 : 0.0;
    this.foldFactor = THREE.MathUtils.damp(this.foldFactor, targetFold, 6.5, dt);

    const gaitSpeed = isMoving ? THREE.MathUtils.lerp(9.5, 6.8, this.foldFactor) : 2.0;
    const gaitAmp = isMoving ? THREE.MathUtils.lerp(0.28, 0.16, this.foldFactor) : 0.03;

    for (const leg of this.legs) {
      const phase = elapsed * gaitSpeed + leg.index * 1.25 + (leg.side > 0 ? Math.PI : 0);
      const lift = isMoving ? Math.max(0, Math.sin(phase)) * (0.28 * (1 - 0.35 * this.foldFactor)) : 0;
      const swing = Math.sin(phase) * gaitAmp * leg.side;

      leg.hip.rotation.y = leg.baseYaw + swing;
      // Tuck hip inward & lower knee arch in narrow stairs
      leg.hip.rotation.z = this.foldFactor * 0.42 + lift;
      leg.knee.rotation.z = -this.foldFactor * 0.65 - lift * 0.7;
      leg.ankle.rotation.z = this.foldFactor * 0.25;
    }

    // Drop body posture slightly when folding legs in narrow shafts
    this.bodyRoot.position.y = -this.foldFactor * 0.68 + (isMoving ? Math.sin(elapsed * gaitSpeed) * 0.04 : 0);

    // Dangling small adult human torso sway
    this.torsoPivot.rotation.x = 0.22 + Math.sin(elapsed * 4.5) * 0.12;
    this.torsoPivot.rotation.z = Math.cos(elapsed * 3.2) * 0.1;
    this.headPivot.rotation.z = Math.sin(elapsed * 6.2) * 0.18;

    // Crooked torn black mouth rips wide open & one arm stretches out during active chase!
    const targetMouth = isChasingHard ? 0.85 : 0.08;
    const targetReach = isChasingHard ? 1.0 : 0.0;
    this.mouthOpen = THREE.MathUtils.damp(this.mouthOpen, targetMouth, 7.5, dt);
    this.armReach = THREE.MathUtils.damp(this.armReach, targetReach, 5.5, dt);

    this.jawPivot.rotation.x = this.mouthOpen;
    this.armLPivot.rotation.x = -0.2 + Math.sin(elapsed * 5.0) * 0.25;
    // Right arm stretches forward toward prey when chasing!
    this.armRPivot.rotation.x = THREE.MathUtils.lerp(
      -0.2 + Math.cos(elapsed * 4.8) * 0.25,
      -1.38 + Math.sin(elapsed * 7.5) * 0.12,
      this.armReach
    );
    this.armRPivot.rotation.z = THREE.MathUtils.lerp(0.05, -0.18, this.armReach);
  }

  private faceTarget(targetX: number, targetZ: number, dt: number) {
    const dx = targetX - this.pos.x;
    const dz = targetZ - this.pos.z;
    if (dx * dx + dz * dz < 1e-4) return;
    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - this.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.group.rotation.y += diff * Math.min(1, dt * 7.5);
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    collision: CollisionWorld
  ): MonsterUpdateResult {
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    let justDroppedLobby = false;
    let justShatteredShaft = false;
    let justLanded87A = false;

    if (this.state === 'dormant_ceiling') {
      this.group.position.copy(this.pos);
      this.updateLegAndTorsoPose(dt, elapsed, false, false, true);
      return {
        hitPlayer: false,
        distance: this.pos.distanceTo(playerPos),
        justDroppedLobby,
        justShatteredShaft,
        justLanded87A,
      };
    }

    // State 1: Crawl upside down along Cinema ceiling -> through open doorway -> Lobby ceiling
    if (this.state === 'ceiling_stalk') {
      const targetZ = -2.2;
      // Dip slightly at Z=-6 doorway so body stays cleanly beneath doorway lintel Y=22.3
      const doorwayDip = Math.exp(-Math.pow((this.pos.z + 6.0) / 1.8, 2)) * 0.85;
      const ceilingY = DECK_Y[92] + 4.85 - doorwayDip;

      const stepZ = Math.min(3.5 * dt, targetZ - this.pos.z);
      this.pos.z += stepZ;
      this.pos.y = THREE.MathUtils.damp(this.pos.y, ceilingY, 12, dt);
      this.faceTarget(0, targetZ + 4, dt);
      this.group.position.copy(this.pos);
      this.updateLegAndTorsoPose(dt, elapsed, true, true, true);

      // Must crawl through open cinema doorway (Z=-6) onto Lobby ceiling before dropping!
      if (this.pos.z >= targetZ - 0.1 || (this.pos.z >= -4.2 && (Math.abs(playerPos.x) > 9.5 || playerPos.y < DECK_Y[92] - 0.5))) {
        this.state = 'ceiling_drop';
        this.dropVelY = 0;
      }

      return {
        hitPlayer: false,
        distance: this.pos.distanceTo(playerPos),
        justDroppedLobby,
        justShatteredShaft,
        justLanded87A,
      };
    }

    // State 2: Drop from Lobby ceiling to Deck 92 floor
    if (this.state === 'ceiling_drop') {
      this.dropVelY -= 16 * dt;
      this.pos.y += this.dropVelY * dt;
      this.bodyRoot.rotation.x = THREE.MathUtils.damp(this.bodyRoot.rotation.x, 0, 8, dt);
      if (this.pos.y <= DECK_Y[92]) {
        this.pos.y = DECK_Y[92];
        this.bodyRoot.rotation.x = 0;
        this.state = 'chase';
        justDroppedLobby = true;
      }
      this.group.position.copy(this.pos);
      this.updateLegAndTorsoPose(dt, elapsed, false, true, false);
      return {
        hitPlayer: false,
        distance: this.pos.distanceTo(playerPos),
        justDroppedLobby,
        justShatteredShaft,
        justLanded87A,
      };
    }

    // State 3: Scripted vertical fall down the visible 89A steel shaft (Y: 7.2 -> 0.0)
    if (this.state === 'shaft_drop') {
      this.dropVelY -= 20 * dt;
      this.pos.y += this.dropVelY * dt;
      this.bodyRoot.rotation.x = THREE.MathUtils.damp(this.bodyRoot.rotation.x, 0.2, 8, dt);
      if (this.pos.y <= DECK_Y[87]) {
        this.pos.y = DECK_Y[87];
        this.pos.z = -18.5; // Clear of Exit A barricade collider [-22.5, -20.0]
        this.bodyRoot.rotation.x = 0;
        this.state = 'chase';
        this.activePath = [];
        justLanded87A = true;
      }
      this.group.position.copy(this.pos);
      this.updateLegAndTorsoPose(dt, elapsed, false, true, false);
      return {
        hitPlayer: false,
        distance: this.pos.distanceTo(playerPos),
        justDroppedLobby,
        justShatteredShaft,
        justLanded87A,
      };
    }

    // State 4 & 5 & 6: Legal A* + Clearance + Swept Collision Pursuit / Breach Approach / Wait
    const { radius, height } = this.getCurrentClearance();
    const allowBreach = this.state === 'breach_approach';
    let isMoving = false;
    let isChasingHard = false;

    const baseSpeed = isNarrowZone(this.pos) ? 2.75 : 4.25;
    const speed = this.state === 'breach_approach' ? (isNarrowZone(this.pos) ? 4.4 : 5.4) : baseSpeed;

    if (this.state === 'breach_approach') {
      const breachTarget = NAV_NODES['89A-breach'].pos;
      if (this.pos.distanceTo(breachTarget) < 1.1) {
        // Physically arrived at designated 89A breach hatch -> shatter & fall!
        this.state = 'shaft_drop';
        this.dropVelY = -2.0;
        this.pos.x = breachTarget.x;
        this.pos.z = breachTarget.z;
        justShatteredShaft = true;
        this.group.position.copy(this.pos);
        return {
          hitPlayer: false,
          distance: this.pos.distanceTo(playerPos),
          justDroppedLobby,
          justShatteredShaft,
          justLanded87A,
        };
      }

      this.pathRecalcTimer -= dt;
      if (this.pathRecalcTimer <= 0 || this.activePath.length === 0) {
        this.pathRecalcTimer = 0.35;
        const startId = findReachableNode(this.pos, collision, true);
        if (startId) {
          this.activePath = findAStarPath(startId, '89A-breach', collision, true) ?? [];
        }
      }
      isChasingHard = true;
    } else {
      // Normal chase or waiting
      this.pathRecalcTimer -= dt;
      if (this.state === 'waiting') {
        this.waitingTimer -= dt;
        if (this.waitingTimer <= 0) {
          this.waitingTimer = 0.45;
          const startId = findReachableNode(this.pos, collision, false);
          const goalId = findReachableNode(playerPos, collision, false);
          if (startId && goalId) {
            const p = findAStarPath(startId, goalId, collision, false);
            if (p && p.length > 0) {
              this.activePath = p;
              this.state = 'chase';
            }
          }
        }
      } else {
        const directClear =
          Math.abs(this.pos.y - playerPos.y) < 1.8 &&
          collision.hasClearPath(this.pos, playerPos, radius, height);

        if (directClear) {
          this.activePath = [];
          isChasingHard = true;
          this._dir.subVectors(playerPos, this.pos);
          const dist = Math.hypot(this._dir.x, this._dir.z);
          if (dist > 0.7) {
            const moveStep = Math.min(dist, speed * dt);
            const res = collision.moveCreatureSwept(
              this.pos,
              (this._dir.x / dist) * moveStep,
              0,
              (this._dir.z / dist) * moveStep,
              radius,
              height,
              true
            );
            isMoving = !res.blocked;
            this.faceTarget(playerPos.x, playerPos.z, dt);
          }
        } else {
          if (this.pathRecalcTimer <= 0 || this.activePath.length === 0) {
            this.pathRecalcTimer = 0.35;
            const startId = findReachableNode(this.pos, collision, false);
            const goalId = findReachableNode(playerPos, collision, false);
            if (startId && goalId) {
              const p = findAStarPath(startId, goalId, collision, false);
              if (p && p.length > 0) {
                this.activePath = p;
              } else {
                // No legal path -> wait cleanly at current legal vantage point and re-search
                this.activePath = [];
                this.state = 'waiting';
                this.waitingTimer = 0.45;
              }
            } else {
              this.state = 'waiting';
              this.waitingTimer = 0.45;
            }
          }
        }
      }
    }

    // Follow active A* waypoint queue using swept collision
    if ((this.state === 'chase' || this.state === 'breach_approach') && this.activePath.length > 0) {
      let nextWp = NAV_NODES[this.activePath[0]].pos;
      while (this.activePath.length > 1 && this.pos.distanceTo(nextWp) < 1.05) {
        this.activePath.shift();
        nextWp = NAV_NODES[this.activePath[0]].pos;
      }

      // Advance cleanly past activePath[0] if activePath[1] is already safely reachable with clearance
      while (this.activePath.length > 1) {
        const peek = NAV_NODES[this.activePath[1]].pos;
        if (Math.abs(this.pos.y - peek.y) < 3.85 && collision.hasClearPath(this.pos, peek, radius * 0.9, height)) {
          this.activePath.shift();
          nextWp = peek;
        } else {
          break;
        }
      }

      this._dir.subVectors(nextWp, this.pos);
      const dist = this._dir.length();
      if (dist > 0.12) {
        const step = Math.min(dist, speed * dt);
        this._dir.divideScalar(dist);
        const res = collision.moveCreatureSwept(
          this.pos,
          this._dir.x * step,
          this._dir.y * step,
          this._dir.z * step,
          radius,
          height,
          true
        );
        isMoving = true;
        isChasingHard = this.pos.distanceTo(playerPos) < 16 || this.state === 'breach_approach';
        this.faceTarget(nextWp.x, nextWp.z, dt);
        if (res.blocked && this.state === 'chase') {
          this.pathRecalcTimer = 0; // force quick re-plan around obstacle
        }
      } else if (this.activePath.length === 1 && this.state === 'chase') {
        // Reached end of A* path: wait if no LOS to player
        if (!collision.hasLineOfSight(this.pos, playerPos, 1.05)) {
          this.state = 'waiting';
          this.waitingTimer = 0.45;
        }
      }
    }

    this.group.position.copy(this.pos);
    this.updateLegAndTorsoPose(dt, elapsed, isMoving, isChasingHard, false);

    // Damage check REQUIRES BOTH proximity AND real 3D Line of Sight (never through walls!)
    const distance = this.pos.distanceTo(playerPos);
    let hitPlayer = false;
    if (
      this.state === 'chase' &&
      distance < 1.85 &&
      Math.abs(this.pos.y - playerPos.y) < 1.6 &&
      this.attackCooldown <= 0 &&
      collision.hasLineOfSight(this.pos, playerPos, 1.05)
    ) {
      hitPlayer = true;
      this.attackCooldown = 1.6;
    }

    return {
      hitPlayer,
      distance,
      justDroppedLobby,
      justShatteredShaft,
      justLanded87A,
    };
  }

  public dispose() {
    this.geos.forEach((g) => g.dispose());
  }
}
