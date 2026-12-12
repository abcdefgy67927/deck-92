import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ShipAudioEngine } from './audio';
import { TabCoopManager } from './coop';
import { createMaterialLibrary, MaterialLibrary } from './materials';
import { SpiderMonster } from './monster';
import { GamePhase, HudSnapshot } from './types';
import { buildShipWorld, DECK_Y, WorldHandles } from './world';

const EYE_HEIGHT = 1.62;
const WALK_SPEED = 5.1;
const SPRINT_SPEED = 7.6;

export class Deck92Engine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget;
  private mats: MaterialLibrary;
  private world: WorldHandles;
  private monster: SpiderMonster;
  private audio: ShipAudioEngine;
  private coop: TabCoopManager;

  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;

  private isSoftwareGl: boolean;
  private frameId = 0;
  private disposed = false;

  // Player state
  private phase: GamePhase = 'title';
  private playerPos = new THREE.Vector3(0, DECK_Y[92], 6.2);
  private playerFeetY: number = DECK_Y[92];
  private yaw = 0; // 0 looks toward -Z (Cinema)
  private pitch = 0;
  private batteryCharge = 68;
  private batteryPicked = false;
  private flashlightOn = true;
  private stamina = 100;
  private health = 100;
  private breachTriggered = false;
  private exitABlocked = false;
  private escapeWing: 'A' | 'B' | null = null;
  private elapsedPlaying = 0;
  private totalClock = 0;
  private lastTickMs = performance.now();
  private hudEmitTimer = 0;
  private stepAccumulator = 0;
  private bobPhase = 0;
  private damageFlash = 0;
  private shakeIntensity = 0;
  private alertText: string | null = null;
  private alertTimer = 0;
  private currentDeckNum = 92;
  private currentDeckLabel = '92층 중앙 로비';
  private currentWingLabel = '중앙 로비';

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private _forward = new THREE.Vector3();
  private _right = new THREE.Vector3();
  private _move = new THREE.Vector3();

  constructor(container: HTMLElement, onHudUpdate: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // 3. Scene, Fog & IBL Environment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x040609);
    this.scene.fog = new THREE.FogExp2(0x040609, 0.036);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.42;
    pmrem.dispose();

    // 4. Camera
    const aspect = (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(72, aspect, 0.08, 120);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    // 5. Base Cold/Warm Maritime Lighting
    const hemi = new THREE.HemisphereLight(0x28384a, 0x0d0b09, 0.42);
    this.scene.add(hemi);

    // Player Handheld Flashlight (SpotLight attached to camera)
    this.flashlight = new THREE.SpotLight(0xfff3db, 28, 34, Math.PI / 4.4, 0.55, 1.35);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.shadow.mapSize.set(1024, 1024);
    this.flashlight.shadow.bias = -0.0005;
    this.flashlight.position.set(0.14, -0.1, 0);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, -0.05, -10);
    this.camera.add(this.flashlight, this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // 6. Materials, Ship Architecture, Monster, Audio & Tab Co-op
    this.mats = createMaterialLibrary(this.renderer);
    this.world = buildShipWorld(this.renderer, this.mats);
    this.scene.add(this.world.group);

    this.monster = new SpiderMonster(this.mats);
    this.scene.add(this.monster.group);

    this.audio = new ShipAudioEngine();
    this.coop = new TabCoopManager(this.scene);
    this.coop.onRemoteEvent = (pkt) => {
      if (this.phase !== 'playing') return;
      if (pkt.batteryPicked && !this.batteryPicked) {
        this.batteryPicked = true;
        this.batteryCharge = Math.min(100, this.batteryCharge + 55);
        this.showAlert('동행 생존자가 배터리를 확보했다! 손전등 전력이 회복되었다.', 4);
      }
      if (pkt.monsterSpawned && !this.monster.spawned) {
        this.monster.triggerReveal();
        this.audio.playMonsterReveal();
        this.showAlert('상영관 천장에서 기괴한 거미 형체가 깨어났다! 계단으로 내려가라!', 5);
      }
      if (pkt.exitABlocked && !this.exitABlocked) {
        this.breachTriggered = true;
        this.exitABlocked = true;
        this.world.triggerExitABlockImpact();
        this.audio.playLandingThud();
        this.shakeIntensity = 0.65;
        this.showAlert('87층 A구역 출구가 붕괴 잔해로 막혔다! 88층 횡단 연결로로 B구역 이동!', 6.0);
      }
    };

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.syncCamera();
    this.bindEvents();
    this.emitHud();
    this.scheduleNextTick();
  }

  private showAlert(msg: string, duration = 4.5) {
    this.alertText = msg;
    this.alertTimer = duration;
  }

  public startGame() {
    this.audio.start();
    this.resetInternal('playing');
    this.requestPointerLockSafe();
    this.showAlert('정전된 유람선 92층 로비 — 87층 비상 출구를 찾아 탈출하라.', 4.5);
    this.emitHud();
  }

  public restartGame() {
    this.audio.start();
    this.resetInternal('playing');
    this.requestPointerLockSafe();
    this.showAlert('다시 시작 — 92층 로비에서 배터리와 계단을 확보하라.', 4.0);
    this.emitHud();
  }

  public toggleMute() {
    this.audio.setMuted(!this.audio.isMuted());
    this.emitHud();
  }

  private resetInternal(nextPhase: GamePhase) {
    this.phase = nextPhase;
    this.playerPos.set(0, DECK_Y[92], 6.2);
    this.playerFeetY = DECK_Y[92];
    this.yaw = 0;
    this.pitch = 0.04;
    this.batteryCharge = 68;
    this.batteryPicked = false;
    this.flashlightOn = true;
    this.stamina = 100;
    this.health = 100;
    this.breachTriggered = false;
    this.exitABlocked = false;
    this.escapeWing = null;
    this.elapsedPlaying = 0;
    this.damageFlash = 0;
    this.shakeIntensity = 0;
    this.currentDeckNum = 92;
    this.currentDeckLabel = '92층 중앙 로비';
    this.currentWingLabel = '중앙 로비';
    this.monster.reset();
    this.world.resetEvents();
    this.world.updateDynamic(0.016, this.totalClock, this.playerPos, false, false);
    this.syncCamera();
  }

  private requestPointerLockSafe() {
    const el = this.renderer.domElement;
    if (document.pointerLockElement === el) return;
    try {
      const maybePromise = el.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          // Expected in sandboxed iframes: click-drag and arrow keys remain active!
        });
      }
    } catch {
      // Fallback handled automatically
    }
  }

  private triggerDeck89BreachScript() {
    if (this.breachTriggered) return;
    this.breachTriggered = true;
    this.shakeIntensity = 0.36;
    this.world.triggerHatchCrack();
    this.audio.playFloorCrack();
    this.monster.triggerBreachScript();
    this.showAlert('89층 바닥이 갈라지는 굉음! 거미 괴수가 수직 샤프트 쪽으로 몰려온다!', 5.0);
  }

  private handleInteract() {
    if (this.phase !== 'playing') return;

    // 1. Battery pickup on Deck 92
    if (!this.batteryPicked) {
      const distBat = Math.hypot(
        this.playerPos.x - this.world.batteryPos.x,
        this.playerPos.z - this.world.batteryPos.z
      );
      if (Math.abs(this.playerFeetY - DECK_Y[92]) < 1.2 && distBat < 2.6) {
        this.batteryPicked = true;
        this.batteryCharge = Math.min(100, this.batteryCharge + 55);
        this.audio.playPickup();
        this.showAlert('고용량 비상 배터리 습득 — 손전등 전력 +55% 충전!', 3.8);
        this.coop.broadcastEvent({ batteryPicked: true });
        if (!this.monster.spawned) {
          this.monster.triggerReveal();
          this.audio.playMonsterReveal();
          this.coop.broadcastEvent({ monsterSpawned: true });
        }
        return;
      }
    }

    // 2. Exit B escape on Deck 87
    const distExitB = Math.hypot(
      this.playerPos.x - this.world.exitBPos.x,
      this.playerPos.z - this.world.exitBPos.z
    );
    if (Math.abs(this.playerFeetY - DECK_Y[87]) < 1.0 && distExitB < 2.9) {
      this.completeEscape('B');
      return;
    }

    // 3. Exit A (if unblocked, though 89F event blocks it first!)
    const distExitA = Math.hypot(
      this.playerPos.x - this.world.exitAPos.x,
      this.playerPos.z - this.world.exitAPos.z
    );
    if (Math.abs(this.playerFeetY - DECK_Y[87]) < 1.0 && distExitA < 3.4) {
      if (this.exitABlocked || this.breachTriggered) {
        this.showAlert('87층 A구역 출구가 붕괴 잔해로 막혔다! 88층 횡단 연결로로 올라가 B구역으로 우회하라!', 5.0);
      } else {
        this.completeEscape('A');
      }
    }
  }

  private completeEscape(wing: 'A' | 'B') {
    this.phase = 'escaped';
    this.escapeWing = wing;
    this.audio.playEscapeSuccess();
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.emitHud();
  }

  private onKeyDown = (e: KeyboardEvent) => {
    this.keys.add(e.code);
    if (e.code === 'KeyR' && this.phase !== 'title') {
      e.preventDefault();
      this.restartGame();
      return;
    }
    if (e.code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (this.phase !== 'playing') return;

    if (e.code === 'KeyE') {
      this.handleInteract();
    } else if (e.code === 'KeyF') {
      this.flashlightOn = !this.flashlightOn;
      this.audio.playFlashlightToggle();
      this.emitHud();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (this.pointerLocked) {
      this.yaw -= e.movementX * 0.0022;
      this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.002, -1.25, 1.25);
    } else if (this.draggingLook) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.0042;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0036, -1.25, 1.25);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (this.phase !== 'playing') return;
    if (e.target !== this.renderer.domElement) return;
    this.audio.start();
    this.draggingLook = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    if (!this.pointerLocked) {
      this.requestPointerLockSafe();
    }
  };

  private onMouseUp = () => {
    this.draggingLook = false;
  };

  private onPointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onPointerLockError = () => {
    this.pointerLocked = false;
  };

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  };

  private onWebGLContextLost = (e: Event) => {
    e.preventDefault();
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('resize', this.onResize);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.addEventListener('webglcontextlost', this.onWebGLContextLost);
  }

  private syncCamera() {
    const bobOffset = Math.sin(this.bobPhase) * 0.045;
    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 0.28;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 0.28;
    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerFeetY + EYE_HEIGHT + bobOffset + shakeY,
      this.playerPos.z
    );
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  private computePrompt(): string | null {
    if (this.phase !== 'playing') return null;

    if (!this.batteryPicked && Math.abs(this.playerFeetY - DECK_Y[92]) < 1.2) {
      const d = Math.hypot(
        this.playerPos.x - this.world.batteryPos.x,
        this.playerPos.z - this.world.batteryPos.z
      );
      if (d < 2.6) return '[E] 비상 배터리 습득 (+55% 전력)';
    }

    if (Math.abs(this.playerFeetY - DECK_Y[87]) < 1.0) {
      const dB = Math.hypot(
        this.playerPos.x - this.world.exitBPos.x,
        this.playerPos.z - this.world.exitBPos.z
      );
      if (dB < 3.2) return '[E] 87층 B구역 비상 탈출구 열기';

      const dA = Math.hypot(
        this.playerPos.x - this.world.exitAPos.x,
        this.playerPos.z - this.world.exitAPos.z
      );
      if (dA < 3.8) {
        return this.exitABlocked || this.breachTriggered
          ? '출구 A 봉쇄됨 — 88층 횡단 연결로로 B구역 우회 필요'
          : '[E] 87층 A구역 비상 탈출구 열기';
      }
    }
    return null;
  }

  private emitHud() {
    this.onHudUpdate({
      phase: this.phase,
      deckNum: this.currentDeckNum,
      deckLabel: this.currentDeckLabel,
      wingLabel: this.currentWingLabel,
      batteryCharge: Math.round(this.batteryCharge),
      batteryPicked: this.batteryPicked,
      flashlightOn: this.flashlightOn && this.batteryCharge > 0,
      stamina: Math.round(this.stamina),
      health: Math.round(this.health),
      monsterSpawned: this.monster.spawned,
      monsterDistance: Math.round(this.monster.pos.distanceTo(this.playerPos) * 10) / 10,
      exitABlocked: this.exitABlocked,
      promptText: this.computePrompt(),
      alertText: this.alertTimer > 0 ? this.alertText : null,
      elapsedSec: this.elapsedPlaying,
      pointerLocked: this.pointerLocked,
      muted: this.audio.isMuted(),
      coopCount: this.coop.update(0),
      escapeWing: this.escapeWing,
      damageFlash: this.damageFlash,
      shakeIntensity: this.shakeIntensity,
    });
  }

  private scheduleNextTick() {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;

    const now = performance.now();
    const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTickMs) / 1000));
    this.lastTickMs = now;
    this.totalClock += dt;

    if (this.phase === 'title') {
      // Atmospheric slow camera pan in 92F Lobby on title screen
      this.camera.position.set(Math.sin(this.totalClock * 0.25) * 2.5, DECK_Y[92] + 2.1, 6.8);
      this.camera.rotation.y = Math.sin(this.totalClock * 0.18) * 0.35;
      this.camera.rotation.x = -0.05;
      this.flashlight.intensity = 22;
      this.world.updateDynamic(dt, this.totalClock, this.camera.position, false, false);
      this.monster.update(dt, this.totalClock, this.camera.position, this.world.collision);
      this.renderer.render(this.scene, this.camera);
      this.scheduleNextTick();
      return;
    }

    if (this.phase === 'playing') {
      this.elapsedPlaying += dt;
      this.alertTimer = Math.max(0, this.alertTimer - dt);
      this.damageFlash = Math.max(0, this.damageFlash - dt * 1.8);
      this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 0.9);

      // 1. Arrow-key look rotation (fallback when pointer lock isn't used)
      const arrowRotSpeed = 1.9;
      if (this.keys.has('ArrowLeft')) this.yaw += arrowRotSpeed * dt;
      if (this.keys.has('ArrowRight')) this.yaw -= arrowRotSpeed * dt;
      if (this.keys.has('ArrowUp')) this.pitch = THREE.MathUtils.clamp(this.pitch + 1.2 * dt, -1.25, 1.25);
      if (this.keys.has('ArrowDown')) this.pitch = THREE.MathUtils.clamp(this.pitch - 1.2 * dt, -1.25, 1.25);

      // 2. WASD movement + Shift sprint
      const fwdInput = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
      const sideInput = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);

      this._forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      this._right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      this._move.set(0, 0, 0);
      this._move.addScaledVector(this._forward, fwdInput);
      this._move.addScaledVector(this._right, sideInput);

      const isMoving = this._move.lengthSq() > 0.01;
      const wantsSprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      const isSprinting = isMoving && wantsSprint && this.stamina > 3;

      if (isSprinting) {
        this.stamina = Math.max(0, this.stamina - dt * 24);
      } else {
        this.stamina = Math.min(100, this.stamina + dt * (isMoving ? 10 : 18));
      }

      if (isMoving) {
        this._move.normalize();
        const speed = isSprinting ? SPRINT_SPEED : WALK_SPEED;
        const res = this.world.collision.movePlayer(
          this.playerPos,
          this.playerFeetY,
          this._move.x * speed * dt,
          this._move.z * speed * dt
        );
        this.playerPos.x = res.x;
        this.playerPos.z = res.z;
        this.playerFeetY = THREE.MathUtils.damp(this.playerFeetY, res.feetY, 22, dt);
        this.playerPos.y = this.playerFeetY;

        if (res.surface) {
          this.currentDeckNum = res.surface.deckNum;
          this.currentDeckLabel = res.surface.deckLabel;
          this.currentWingLabel = res.surface.wingLabel;
        }

        const stepSpeed = isSprinting ? 13.5 : 9.0;
        this.bobPhase += dt * stepSpeed;
        this.stepAccumulator += dt * (isSprinting ? 2.6 : 1.8);
        if (this.stepAccumulator >= 1) {
          this.stepAccumulator = 0;
          this.audio.playFootstep(Boolean(res.surface?.isStair), isSprinting);
        }
      } else {
        this.bobPhase = THREE.MathUtils.damp(this.bobPhase, 0, 10, dt);
      }

      // 3. Flashlight battery drain & intensity
      if (this.flashlightOn && this.batteryCharge > 0) {
        this.batteryCharge = Math.max(0, this.batteryCharge - dt * 0.95);
        const lowFlicker =
          this.batteryCharge < 15 ? 0.45 + 0.55 * Math.abs(Math.sin(this.totalClock * 23)) : 1;
        this.flashlight.intensity = 28 * lowFlicker;
      } else {
        // Dim emergency wrist-glow so player is never totally blind even at 0%
        this.flashlight.intensity = 3.2;
      }

      // 4. Monster reveal trigger right before entering first stairwell (or inspecting cinema)
      if (
        !this.monster.spawned &&
        (Math.abs(this.playerPos.x) > 7.4 || this.playerPos.z < -1.5 || this.elapsedPlaying > 9)
      ) {
        this.monster.triggerReveal();
        this.audio.playMonsterReveal();
        this.shakeIntensity = 0.25;
        this.showAlert('먼 상영관 입구 천장에서 4m 사암빛 거미 괴수가 나타났다! 계단으로 도주하라!', 5.2);
        this.coop.broadcastEvent({ monsterSpawned: true });
      }

      // 5. Deck 89 scripted breach -> vertical shaft drop -> 87A barricade trigger
      if (!this.breachTriggered && this.playerFeetY <= DECK_Y[89] + 1.5) {
        this.triggerDeck89BreachScript();
      }

      // 6. Auto-escape when stepping right onto open Exit B threshold (plus E works!)
      if (Math.abs(this.playerFeetY - DECK_Y[87]) < 0.8) {
        const dB = Math.hypot(
          this.playerPos.x - this.world.exitBPos.x,
          this.playerPos.z - this.world.exitBPos.z
        );
        if (dB < 1.35) {
          this.completeEscape('B');
        }
      }

      // 7. Monster A* update, shaft drop events & LOS-checked player hit
      const mRes = this.monster.update(dt, this.totalClock, this.playerPos, this.world.collision);
      if (mRes.justDroppedLobby) {
        this.audio.playLandingThud();
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
      }
      if (mRes.justShatteredShaft) {
        this.world.triggerShaftShatter();
        this.audio.playCollapseCrash();
        this.shakeIntensity = 0.65;
        this.showAlert('89층 수직 샤프트 해치가 부서지며 거미 괴수가 아래로 추락한다!', 4.2);
      }
      if (mRes.justLanded87A) {
        this.exitABlocked = true;
        this.world.triggerExitABlockImpact();
        this.audio.playLandingThud();
        this.shakeIntensity = 0.78;
        this.showAlert('87층 A구역 바닥 균열과 착지 충격! A 출구가 붕괴 잔해로 막혔다 — 88층 횡단 연결로로 B구역 탈출구를 찾아라!', 6.5);
        this.coop.broadcastEvent({ exitABlocked: true });
      }
      if (mRes.hitPlayer) {
        this.health = Math.max(0, this.health - 50);
        this.damageFlash = 1.0;
        this.shakeIntensity = 0.7;
        this.audio.playDamageHit();
        if (this.health <= 0) {
          this.phase = 'dead';
          if (document.pointerLockElement) {
            document.exitPointerLock?.();
          }
          this.emitHud();
        } else {
          this.showAlert('거미 괴수에게 습격당했다! 달려서 거리를 벌려라!', 3.2);
        }
      }

      this.audio.update(dt, mRes.distance, this.monster.spawned);
      this.coop.broadcastState(
        dt,
        this.playerPos,
        this.yaw,
        this.flashlightOn && this.batteryCharge > 0,
        this.batteryPicked,
        this.exitABlocked,
        this.monster.spawned
      );
      this.coop.update(dt);
    }

    this.world.updateDynamic(dt, this.totalClock, this.playerPos, this.batteryPicked, this.exitABlocked);
    this.syncCamera();
    this.renderer.render(this.scene, this.camera);

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }

    this.scheduleNextTick();
  };

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('resize', this.onResize);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('pointerlockerror', this.onPointerLockError);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onWebGLContextLost);

    this.coop.dispose();
    this.audio.dispose();
    this.monster.dispose();
    this.world.dispose();
    this.mats.dispose();
    this.envRT.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
