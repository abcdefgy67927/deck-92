import * as THREE from 'three';

export interface CoopPacket {
  type: 'state' | 'event' | 'bye';
  senderId: string;
  x?: number;
  y?: number;
  z?: number;
  yaw?: number;
  flashlightOn?: boolean;
  batteryPicked?: boolean;
  exitABlocked?: boolean;
  monsterSpawned?: boolean;
}

interface RemotePeer {
  group: THREE.Group;
  light: THREE.SpotLight;
  target: THREE.Object3D;
  targetPos: THREE.Vector3;
  targetYaw: number;
  lastSeen: number;
  flashlightOn: boolean;
}

export class TabCoopManager {
  private channel: BroadcastChannel | null = null;
  private readonly id = Math.random().toString(36).slice(2, 10);
  private peers = new Map<string, RemotePeer>();
  private scene: THREE.Scene;
  private sendTimer = 0;
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  public onRemoteEvent?: (pkt: CoopPacket) => void;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel('sink92_coop_v1');
        this.channel.onmessage = (ev: MessageEvent<CoopPacket>) => {
          const pkt = ev.data;
          if (!pkt || pkt.senderId === this.id) return;
          if (pkt.type === 'bye') {
            this.removePeer(pkt.senderId);
            return;
          }
          if (pkt.type === 'event') {
            this.onRemoteEvent?.(pkt);
            return;
          }
          if (pkt.type === 'state' && pkt.x !== undefined && pkt.y !== undefined && pkt.z !== undefined) {
            let peer = this.peers.get(pkt.senderId);
            if (!peer) {
              peer = this.createPeerMesh();
              this.peers.set(pkt.senderId, peer);
            }
            peer.targetPos.set(pkt.x, pkt.y, pkt.z);
            peer.targetYaw = pkt.yaw ?? 0;
            peer.flashlightOn = pkt.flashlightOn ?? true;
            peer.lastSeen = performance.now();
            if (pkt.batteryPicked || pkt.exitABlocked || pkt.monsterSpawned) {
              this.onRemoteEvent?.(pkt);
            }
          }
        };
      } catch {
        this.channel = null;
      }
    }
  }

  private createPeerMesh(): RemotePeer {
    const group = new THREE.Group();
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.72 });
    const headMat = new THREE.MeshStandardMaterial({ color: 0xd6b49c, roughness: 0.65 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xfef08a, emissiveIntensity: 1.5 });
    this.mats.push(jacketMat, headMat, lampMat);

    const torsoGeo = new THREE.CapsuleGeometry(0.24, 0.75, 4, 10);
    const headGeo = new THREE.SphereGeometry(0.18, 12, 10);
    const lampGeo = new THREE.BoxGeometry(0.12, 0.1, 0.16);
    this.geos.push(torsoGeo, headGeo, lampGeo);

    const body = new THREE.Mesh(torsoGeo, jacketMat);
    body.position.y = 0.92;
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 1.56;
    const lamp = new THREE.Mesh(lampGeo, lampMat);
    lamp.position.set(0.16, 1.15, -0.25);

    const target = new THREE.Object3D();
    target.position.set(0, 1.2, -5);
    const light = new THREE.SpotLight(0xfff1d0, 7, 16, Math.PI / 5, 0.55, 1.6);
    light.position.set(0.16, 1.15, -0.25);
    light.target = target;

    group.add(body, head, lamp, target, light);
    this.scene.add(group);

    return {
      group,
      light,
      target,
      targetPos: new THREE.Vector3(),
      targetYaw: 0,
      lastSeen: performance.now(),
      flashlightOn: true,
    };
  }

  private removePeer(id: string) {
    const p = this.peers.get(id);
    if (p) {
      this.scene.remove(p.group);
      this.peers.delete(id);
    }
  }

  public broadcastState(
    dt: number,
    pos: THREE.Vector3,
    yaw: number,
    flashlightOn: boolean,
    batteryPicked: boolean,
    exitABlocked: boolean,
    monsterSpawned: boolean
  ) {
    if (!this.channel) return;
    this.sendTimer += dt;
    if (this.sendTimer < 0.05) return;
    this.sendTimer = 0;
    this.channel.postMessage({
      type: 'state',
      senderId: this.id,
      x: pos.x,
      y: pos.y,
      z: pos.z,
      yaw,
      flashlightOn,
      batteryPicked,
      exitABlocked,
      monsterSpawned,
    } satisfies CoopPacket);
  }

  public broadcastEvent(data: Partial<CoopPacket>) {
    if (!this.channel) return;
    this.channel.postMessage({
      type: 'event',
      senderId: this.id,
      ...data,
    } satisfies CoopPacket);
  }

  public update(dt: number): number {
    const now = performance.now();
    for (const [id, peer] of this.peers.entries()) {
      if (now - peer.lastSeen > 2500) {
        this.removePeer(id);
        continue;
      }
      peer.group.position.lerp(peer.targetPos, Math.min(1, dt * 14));
      peer.group.rotation.y = peer.targetYaw;
      peer.light.intensity = peer.flashlightOn ? 7 : 0;
    }
    return this.peers.size;
  }

  public dispose() {
    if (this.channel) {
      this.channel.postMessage({ type: 'bye', senderId: this.id } satisfies CoopPacket);
      this.channel.close();
      this.channel = null;
    }
    for (const id of Array.from(this.peers.keys())) {
      this.removePeer(id);
    }
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
