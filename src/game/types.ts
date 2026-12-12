export type GamePhase = 'title' | 'playing' | 'escaped' | 'dead';

export interface HudSnapshot {
  phase: GamePhase;
  deckNum: number;
  deckLabel: string;
  wingLabel: string;
  batteryCharge: number; // 0..100
  batteryPicked: boolean;
  flashlightOn: boolean;
  stamina: number; // 0..100
  health: number; // 0..100
  monsterSpawned: boolean;
  monsterDistance: number;
  exitABlocked: boolean;
  promptText: string | null;
  alertText: string | null;
  elapsedSec: number;
  pointerLocked: boolean;
  muted: boolean;
  coopCount: number;
  escapeWing: 'A' | 'B' | null;
  damageFlash: number; // 0..1
  shakeIntensity: number;
}

export interface WalkSurface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yAt: (x: number, z: number) => number;
  deckNum: number;
  deckLabel: string;
  wingLabel: string;
  isStair?: boolean;
}

export interface SolidBox {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  active: boolean;
  losOnly?: boolean;
}
