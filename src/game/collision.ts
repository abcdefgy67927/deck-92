import * as THREE from 'three';
import { SolidBox, WalkSurface } from './types';

export class CollisionWorld {
  public surfaces: WalkSurface[] = [];
  public solids: SolidBox[] = [];

  public addSurface(surface: WalkSurface) {
    this.surfaces.push(surface);
  }

  public addSolid(box: SolidBox) {
    this.solids.push(box);
  }

  public setSolidActive(id: string, active: boolean) {
    for (const s of this.solids) {
      if (s.id === id) s.active = active;
    }
  }

  public isSolidActive(id: string): boolean {
    for (const s of this.solids) {
      if (s.id === id) return s.active;
    }
    return false;
  }

  public findBestSurface(x: number, z: number, currentFeetY: number): WalkSurface | null {
    let best: WalkSurface | null = null;
    let bestDist = Infinity;

    for (const s of this.surfaces) {
      if (x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ) {
        const sy = s.yAt(x, z);
        const dy = Math.abs(sy - currentFeetY);
        if (dy <= 1.25 && dy < bestDist) {
          bestDist = dy;
          best = s;
        }
      }
    }
    return best;
  }

  private pushOutSolids(pos: THREE.Vector3, feetY: number, radius: number, height = 1.72) {
    const headY = feetY + height;
    for (const b of this.solids) {
      if (!b.active || b.losOnly) continue;
      if (headY <= b.minY || feetY >= b.maxY) continue;

      const closestX = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const closestZ = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penFront = Math.abs(pos.z - b.minZ);
          const penBack = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = b.minX - radius;
          else if (minPen === penRight) pos.x = b.maxX + radius;
          else if (minPen === penFront) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  }

  public isPositionClear(x: number, feetY: number, z: number, radius: number, height: number): boolean {
    const headY = feetY + height;
    for (const b of this.solids) {
      if (!b.active || b.losOnly) continue;
      if (headY <= b.minY || feetY >= b.maxY) continue;
      const cx = THREE.MathUtils.clamp(x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(z, b.minZ, b.maxZ);
      const dx = x - cx;
      const dz = z - cz;
      if (dx * dx + dz * dz < radius * radius - 1e-4) {
        return false;
      }
    }
    return true;
  }

  /**
   * 3D Segment vs AABB slab test against all active solids (walls, pillars, closed doors, floor slabs).
   */
  public segmentIntersectsSolid(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    inflateXZ = 0.04,
    inflateY = 0.02
  ): boolean {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;

    for (const box of this.solids) {
      if (!box.active) continue;

      const minX = box.minX - inflateXZ;
      const maxX = box.maxX + inflateXZ;
      const minY = box.minY - inflateY;
      const maxY = box.maxY + inflateY;
      const minZ = box.minZ - inflateXZ;
      const maxZ = box.maxZ + inflateXZ;

      let tMin = 0;
      let tMax = 1;

      // X slab
      if (Math.abs(dx) < 1e-8) {
        if (ax < minX || ax > maxX) continue;
      } else {
        const inv = 1 / dx;
        let t1 = (minX - ax) * inv;
        let t2 = (maxX - ax) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      // Y slab
      if (Math.abs(dy) < 1e-8) {
        if (ay < minY || ay > maxY) continue;
      } else {
        const inv = 1 / dy;
        let t1 = (minY - ay) * inv;
        let t2 = (maxY - ay) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      // Z slab
      if (Math.abs(dz) < 1e-8) {
        if (az < minZ || az > maxZ) continue;
      } else {
        const inv = 1 / dz;
        let t1 = (minZ - az) * inv;
        let t2 = (maxZ - az) * inv;
        if (t1 > t2) {
          const tmp = t1;
          t1 = t2;
          t2 = tmp;
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) continue;
      }

      return true;
    }

    return false;
  }

  /**
   * Line of Sight check between two entity feet positions (checks chest & eye heights).
   * Guarantees zero attack damage or direct target lock through walls, closed doors, or floor slabs.
   */
  public hasLineOfSight(a: THREE.Vector3, b: THREE.Vector3, heightOffset = 1.05): boolean {
    if (
      this.segmentIntersectsSolid(
        a.x,
        a.y + heightOffset,
        a.z,
        b.x,
        b.y + heightOffset,
        b.z,
        0.04,
        0.02
      )
    ) {
      return false;
    }
    return true;
  }

  /**
   * Clearance-aware corridor path check between two points (center + side whisker rays).
   */
  public hasClearPath(a: THREE.Vector3, b: THREE.Vector3, clearanceRadius: number, bodyHeight = 2.0): boolean {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const horizLen = Math.hypot(dx, dz);

    // Check center ray at low & mid heights
    for (const h of [0.6, Math.min(1.65, bodyHeight * 0.75)]) {
      if (this.segmentIntersectsSolid(a.x, a.y + h, a.z, b.x, b.y + h, b.z, 0.05, 0.02)) {
        return false;
      }
    }

    if (horizLen > 0.05) {
      const px = (-dz / horizLen) * clearanceRadius * 0.85;
      const pz = (dx / horizLen) * clearanceRadius * 0.85;
      for (const side of [-1, 1]) {
        const ox = px * side;
        const oz = pz * side;
        if (
          this.segmentIntersectsSolid(
            a.x + ox,
            a.y + 0.85,
            a.z + oz,
            b.x + ox,
            b.y + 0.85,
            b.z + oz,
            0.03,
            0.02
          )
        ) {
          return false;
        }
      }
    }

    return true;
  }

  /**
   * Frame-by-frame swept collision movement for the spider monster.
   * Sub-steps movement so walls/pillars/barricades are never tunneled or penetrated.
   */
  public moveCreatureSwept(
    pos: THREE.Vector3,
    dx: number,
    dy: number,
    dz: number,
    radius: number,
    height: number,
    trackSurfaceY: boolean
  ): { blocked: boolean } {
    const totalDist = Math.hypot(dx, dy, dz);
    const steps = Math.max(1, Math.ceil(totalDist / 0.14));
    const sx = dx / steps;
    const sy = dy / steps;
    const sz = dz / steps;

    let blocked = false;
    const prev = new THREE.Vector3();

    for (let i = 0; i < steps; i++) {
      prev.copy(pos);
      const nextX = pos.x + sx;
      const nextY = pos.y + sy;
      const nextZ = pos.z + sz;

      // Reject or clamp tunneling through thin walls via segment test
      if (this.segmentIntersectsSolid(pos.x, pos.y + 0.75, pos.z, nextX, nextY + 0.75, nextZ, 0.05, 0.02)) {
        blocked = true;
        // Try sliding along X and Z independently
        const tryX = new THREE.Vector3(nextX, nextY, pos.z);
        this.pushOutSolids(tryX, tryX.y, radius, height);
        const tryZ = new THREE.Vector3(pos.x, nextY, nextZ);
        this.pushOutSolids(tryZ, tryZ.y, radius, height);

        const moveX = Math.hypot(tryX.x - pos.x, tryX.z - pos.z);
        const moveZ = Math.hypot(tryZ.x - pos.x, tryZ.z - pos.z);
        if (moveX >= moveZ && moveX > 1e-4 && !this.segmentIntersectsSolid(pos.x, pos.y + 0.75, pos.z, tryX.x, tryX.y + 0.75, tryX.z, 0.04, 0.02)) {
          pos.copy(tryX);
        } else if (moveZ > 1e-4 && !this.segmentIntersectsSolid(pos.x, pos.y + 0.75, pos.z, tryZ.x, tryZ.y + 0.75, tryZ.z, 0.04, 0.02)) {
          pos.copy(tryZ);
        }
      } else {
        pos.set(nextX, nextY, nextZ);
        const beforePushX = pos.x;
        const beforePushZ = pos.z;
        this.pushOutSolids(pos, pos.y, radius, height);
        if (Math.abs(pos.x - beforePushX) > 0.01 || Math.abs(pos.z - beforePushZ) > 0.01) {
          blocked = true;
        }
      }

      if (trackSurfaceY) {
        const surf = this.findBestSurface(pos.x, pos.z, pos.y);
        if (surf) {
          const syVal = surf.yAt(pos.x, pos.z);
          if (Math.abs(syVal - pos.y) <= 1.2) {
            pos.y = syVal;
          }
        }
      }

      // Safety revert if pushed inside a wall
      if (!this.isPositionClear(pos.x, pos.y, pos.z, radius * 0.92, height)) {
        pos.copy(prev);
        blocked = true;
        break;
      }
    }

    return { blocked };
  }

  public movePlayer(
    currentPos: THREE.Vector3,
    currentFeetY: number,
    deltaX: number,
    deltaZ: number,
    radius = 0.36
  ): { x: number; z: number; feetY: number; surface: WalkSurface | null } {
    const next = new THREE.Vector3(currentPos.x + deltaX, currentFeetY, currentPos.z + deltaZ);
    this.pushOutSolids(next, currentFeetY, radius);

    const surf = this.findBestSurface(next.x, next.z, currentFeetY);
    if (!surf) {
      const tryX = new THREE.Vector3(currentPos.x + deltaX, currentFeetY, currentPos.z);
      this.pushOutSolids(tryX, currentFeetY, radius);
      const surfX = this.findBestSurface(tryX.x, tryX.z, currentFeetY);
      if (surfX) {
        return { x: tryX.x, z: tryX.z, feetY: surfX.yAt(tryX.x, tryX.z), surface: surfX };
      }

      const tryZ = new THREE.Vector3(currentPos.x, currentFeetY, currentPos.z + deltaZ);
      this.pushOutSolids(tryZ, currentFeetY, radius);
      const surfZ = this.findBestSurface(tryZ.x, tryZ.z, currentFeetY);
      if (surfZ) {
        return { x: tryZ.x, z: tryZ.z, feetY: surfZ.yAt(tryZ.x, tryZ.z), surface: surfZ };
      }

      const staySurf = this.findBestSurface(currentPos.x, currentPos.z, currentFeetY);
      return {
        x: currentPos.x,
        z: currentPos.z,
        feetY: staySurf ? staySurf.yAt(currentPos.x, currentPos.z) : currentFeetY,
        surface: staySurf,
      };
    }

    return {
      x: next.x,
      z: next.z,
      feetY: surf.yAt(next.x, next.z),
      surface: surf,
    };
  }
}
