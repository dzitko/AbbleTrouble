import { ARENA, BUBBLE_CONFIG, BUBBLE_MIN_BOTTOM, type BubbleSize, GRAVITY } from '../constants';
import type { HarpoonSegment } from './harpoon-system';
import type { PlayerSystem } from './player-system';
import type { Rect, Vec2 } from '../types';
import { clamp } from '../utils/math';
import type { CollisionSurface, LevelGeometry, GateDoorSurface } from '../levels/geometry';

export interface SpawnConfig {
  size: BubbleSize;
  x: number;
  y: number;
  direction: -1 | 1;
  speedScale?: number;
}

const BUBBLE_VERTICAL_SPEED_SCALE = 0.45;
const BUBBLE_BOUNCE_VELOCITY_SCALE = 0.52;
const BUBBLE_HORIZONTAL_SPEED_SCALE = 0.75;
const FIRST_BOUNCE_BOUNCE_SCALE = 0.45;
const FIRST_BOUNCE_RETENTION = 0.85;
const BUBBLE_APEX_RETENTION = 0.90; // percentage of arc height retained each bounce

interface Bubble {
  id: number;
  size: BubbleSize;
  x: number;
  y: number;
  prevY: number;
  vx: number;
  vy: number;
  invuln: number;
  apexY: number;
  targetApexY: number;
  bounces: number;
  initialApex: number;
  firstBounce: boolean;
}

export interface BubblePopEvent {
  x: number;
  y: number;
  size: BubbleSize;
  cause: 'harpoon' | 'shield' | 'ceiling';
}

export class BubbleSystem {
  private bubbles: Bubble[] = [];
  private nextId = 1;
  private popEvents: BubblePopEvent[] = [];
  private lightningBarrierY: number | null = null;
  private geometry: LevelGeometry | null;
  private initialConfigs: SpawnConfig[] = [];
  private pendingTimedSpawns: Array<{ time: number; config: SpawnConfig }> = [];
  private elapsed = 0;
  private gateDoorSurfaces: GateDoorSurface[] = [];
  private gateCapSurfaces: GateDoorSurface[] = [];

  constructor(geometry: LevelGeometry | null = null, initialConfigs: SpawnConfig[] = [], timedSpawns: Array<{ time: number; config: SpawnConfig }> = []) {
    this.geometry = geometry;
    this.initialConfigs = initialConfigs.slice();
    this.pendingTimedSpawns = timedSpawns.map((spawn) => ({ ...spawn }));
    this.spawnInitialBubbles();
  }

  setGeometry(geometry: LevelGeometry | null): void {
    this.geometry = geometry;
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.processTimedSpawns();
    this.integrate(dt);
    this.resolveWorldCollisions();
  }

  freeze(): void {
    // Intentionally empty; keeping for future effects like slow-mo.
  }

  render(ctx: CanvasRenderingContext2D): void {
    for (const bubble of this.bubbles) {
      this.renderBubble(ctx, bubble);
    }
  }

  hasRemainingBubbles(): boolean {
    return this.bubbles.length > 0;
  }

  handleHarpoonCollision(segment: HarpoonSegment): boolean {
    let hitAny = false;
    const spawned: Bubble[] = [];

    this.bubbles = this.bubbles.filter((bubble) => {
      if (bubble.invuln > 0) {
        return true;
      }

      const collided = this.segmentIntersectsBubble(segment, bubble);
      if (!collided) {
        return true;
      }

      hitAny = true;
      this.popEvents.push({ x: bubble.x, y: bubble.y, size: bubble.size, cause: 'harpoon' });
      spawned.push(...this.handleBubblePop(bubble));
      return false;
    });

    if (spawned.length > 0) {
      this.bubbles.push(...spawned);
    }

    return hitAny;
  }

  resolvePlayerCollisions(player: PlayerSystem, onHit?: () => void): void {
    const hurtbox = player.getHurtbox();
    if (!hurtbox.active) return;

    for (const bubble of this.bubbles) {
      const { radius } = BUBBLE_CONFIG[bubble.size];
      const closestX = Math.max(hurtbox.x, Math.min(bubble.x, hurtbox.x + hurtbox.width));
      const closestY = Math.max(hurtbox.y, Math.min(bubble.y, hurtbox.y + hurtbox.height));
      const dx = bubble.x - closestX;
      const dy = bubble.y - closestY;
      if (dx * dx + dy * dy <= radius * radius) {
        if (onHit) {
          onHit();
        } else {
          player.onBubbleHit();
        }
        break;
      }
    }
  }

  private spawnInitialBubbles(): void {
    const configs = this.initialConfigs.length > 0
      ? this.initialConfigs
      : [{ size: 'M', x: 0.5, y: 0.35, direction: 1 } satisfies SpawnConfig];

    for (const config of configs) {
      const spawnX = clamp(config.x, 0, 1);
      const spawnY = clamp(config.y, 0, 1);
      const worldX = ARENA.left + (ARENA.right - ARENA.left) * spawnX;
      const worldY = ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * spawnY;
      const dir = config.direction >= 0 ? 1 : -1;
      this.spawnBubble(config.size, worldX, worldY, dir, config.speedScale ?? 1);
    }
  }

  private processTimedSpawns(): void {
    if (!this.pendingTimedSpawns.length) return;

    const ready: SpawnConfig[] = [];
    this.pendingTimedSpawns = this.pendingTimedSpawns.filter((spawn) => {
      if (this.elapsed >= spawn.time) {
        ready.push(spawn.config);
        return false;
      }
      return true;
    });

    for (const config of ready) {
      const spawnX = clamp(config.x, 0, 1);
      const spawnY = config.y ?? 0.32;
      const worldX = ARENA.left + (ARENA.right - ARENA.left) * spawnX;
      const worldY = ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * spawnY;
      const dir = config.direction >= 0 ? 1 : -1;
      this.spawnBubble(config.size, worldX, worldY, dir, config.speedScale ?? 1);
    }
  }

  private spawnBubble(size: BubbleSize, x: number, y: number, direction: -1 | 1, speedScale = 1): void {
    const config = BUBBLE_CONFIG[size];
    const radius = config.radius;
    const minApex = ARENA.ceiling + radius;
    const maxApex = Math.min(ARENA.floor - radius * 2, BUBBLE_MIN_BOTTOM - radius);
    const spawn = this.geometry ? this.findValidSpawnPosition(x, y, radius) : { x, y };

    const initialApex = clamp(spawn.y - radius, minApex, maxApex);

    this.bubbles.push({
      id: this.nextId++,
      size,
      x: spawn.x,
      y: spawn.y,
      prevY: spawn.y,
      vx: direction * config.speed * BUBBLE_HORIZONTAL_SPEED_SCALE * speedScale,
      vy: 0,
      invuln: 0.1,
      apexY: initialApex,
      targetApexY: initialApex,
      bounces: 0,
      initialApex,
      firstBounce: true,
    });
  }

  private integrate(dt: number): void {
    for (const bubble of this.bubbles) {
      bubble.invuln = Math.max(0, bubble.invuln - dt);
      bubble.prevY = bubble.y;
      bubble.vy += GRAVITY * dt * BUBBLE_VERTICAL_SPEED_SCALE;
      bubble.x += bubble.vx * dt;
      bubble.y += bubble.vy * dt;
    }
  }

  reset(initialConfigs?: SpawnConfig[], geometry?: LevelGeometry | null, timedSpawns?: Array<{ time: number; config: SpawnConfig }>): void {
    if (geometry !== undefined) {
      this.geometry = geometry;
    }
    if (initialConfigs) {
      this.initialConfigs = initialConfigs.slice();
    }
    this.pendingTimedSpawns = timedSpawns ? timedSpawns.map((spawn) => ({ ...spawn })) : [];
    this.elapsed = 0;
    this.bubbles = [];
    this.nextId = 1;
    this.popEvents = [];
    this.lightningBarrierY = null;
    this.spawnInitialBubbles();
  }

  consumePopEvents(): BubblePopEvent[] {
    const events = this.popEvents;
    this.popEvents = [];
    return events;
  }

  setLightningBarrier(y: number | null): void {
    this.lightningBarrierY = y;
  }

  applyShieldPops(center: Vec2, radius: number): number {
    let popped = 0;
    const spawned: Bubble[] = [];

    this.bubbles = this.bubbles.filter((bubble) => {
      if (bubble.invuln > 0) return true;

      const { radius: bubbleRadius } = BUBBLE_CONFIG[bubble.size];
      const combined = radius + bubbleRadius;
      const dx = bubble.x - center.x;
      const dy = bubble.y - center.y;
      if (dx * dx + dy * dy > combined * combined) {
        return true;
      }

      popped += 1;
      this.popEvents.push({ x: bubble.x, y: bubble.y, size: bubble.size, cause: 'shield' });
      spawned.push(...this.handleBubblePop(bubble));
      return false;
    });

    if (spawned.length > 0) {
      this.bubbles.push(...spawned);
    }

    return popped;
  }

  clearAll(): void {
    this.bubbles = [];
    this.popEvents = [];
    this.pendingTimedSpawns = [];
  }

  forcePopAll(): number {
    const popped = this.bubbles.length;
    this.bubbles = [];
    this.popEvents = [];
    this.pendingTimedSpawns = [];
    return popped;
  }

  private resolveWorldCollisions(): void {
    const survivors: Bubble[] = [];
    const ceilingSpawned: Bubble[] = [];
    const geometrySurfaces = this.geometry ? this.geometry.getCollisionSurfaces() : null;
    if (this.geometry) {
      this.gateDoorSurfaces = this.geometry.getGateDoorSurfaces();
      this.gateCapSurfaces = this.geometry.getGateCapSurfaces();
    } else {
      this.gateDoorSurfaces = [];
      this.gateCapSurfaces = [];
    }

    for (const bubble of this.bubbles) {
      const config = BUBBLE_CONFIG[bubble.size];
      const radius = config.radius;
      let popped = false;

      if (this.lightningBarrierY !== null && bubble.vy > 0) {
        const barrier = this.lightningBarrierY;
        if (bubble.y + radius >= barrier) {
          bubble.y = barrier - radius;
          this.resolveSurfaceBounce(bubble, barrier, radius);
        }
      }

      if (bubble.x - radius <= ARENA.left) {
        bubble.x = ARENA.left + radius;
        bubble.vx = Math.abs(bubble.vx);
      } else if (bubble.x + radius >= ARENA.right) {
        bubble.x = ARENA.right - radius;
        bubble.vx = -Math.abs(bubble.vx);
      }

      if (bubble.y + radius >= ARENA.floor) {
        this.resolveSurfaceBounce(bubble, ARENA.floor, radius);
      } else if (bubble.y - radius <= ARENA.ceiling) {
        this.popEvents.push({ x: bubble.x, y: bubble.y, size: bubble.size, cause: 'ceiling' });
        ceilingSpawned.push(...this.handleBubblePop(bubble));
        popped = true;
      }

      if (popped) {
        continue;
      }

      if (geometrySurfaces && geometrySurfaces.length > 0) {
        const poppedByGate = this.resolveGeometryCollision(bubble, radius, geometrySurfaces);
        if (poppedByGate) {
          this.popEvents.push({ x: bubble.x, y: bubble.y, size: bubble.size, cause: 'ceiling' });
          ceilingSpawned.push(...this.handleBubblePop(bubble));
          popped = true;
          continue;
        }
      }

      survivors.push(bubble);
    }

    this.bubbles = survivors;
    if (ceilingSpawned.length > 0) {
      this.bubbles.push(...ceilingSpawned);
    }
  }

  private segmentIntersectsBubble(segment: HarpoonSegment, bubble: Bubble): boolean {
    const { radius } = BUBBLE_CONFIG[bubble.size];
    const closestY = Math.max(segment.yTop, Math.min(bubble.y, segment.yBottom));
    const dy = bubble.y - closestY;
    const dx = bubble.x - segment.x;
    return dx * dx + dy * dy <= radius * radius;
  }

  private handleBubblePop(bubble: Bubble): Bubble[] {
    const config = BUBBLE_CONFIG[bubble.size];
    const childSize = config.child;
    if (!childSize) {
      return [];
    }

    const childConfig = BUBBLE_CONFIG[childSize];
    const minApex = ARENA.ceiling + childConfig.radius;
    const maxApex = Math.min(ARENA.floor - childConfig.radius * 2, BUBBLE_MIN_BOTTOM - childConfig.radius);

    const desiredApex = clamp(
      bubble.apexY + childConfig.radius * 0.5,
      minApex,
      maxApex,
    );

    const baseVy = Math.abs(this.computeBounceVelocity(desiredApex, childConfig.radius, ARENA.floor));

    const offsets = [-3, 3];
    return offsets.map((offset, index) => {
      const direction = index === 0 ? -1 : 1;
      return {
        id: this.nextId++,
        size: childSize,
        x: bubble.x + offset,
        y: bubble.y + 2,
        prevY: bubble.y + 2,
        vx: direction * childConfig.speed * BUBBLE_HORIZONTAL_SPEED_SCALE,
        vy: -baseVy * (0.60 + Math.random() * 0.05) * BUBBLE_BOUNCE_VELOCITY_SCALE,
        invuln: 0.12,
        apexY: desiredApex,
        targetApexY: desiredApex,
        bounces: bubble.bounces,
        initialApex: desiredApex,
        firstBounce: true,
      } satisfies Bubble;
    });
  }

  private computeBounceVelocity(apexY: number, radius: number, surfaceY: number): number {
    const peak = clamp(apexY, ARENA.ceiling + radius, surfaceY - radius);
    const displacement = (surfaceY - radius) - peak;
    const numerator = Math.max(0, 2 * GRAVITY * displacement);
    const scale = Math.max(0.0001, BUBBLE_VERTICAL_SPEED_SCALE);
    return -Math.sqrt(numerator / scale);
  }

  private updateApexAfterBounce(bubble: Bubble, radius: number): number {
    const minApex = ARENA.ceiling + radius;
    const maxApex = Math.min(ARENA.floor - radius * 2, BUBBLE_MIN_BOTTOM - radius);
    const floorPeak = ARENA.floor - radius;

    const retention = bubble.firstBounce ? FIRST_BOUNCE_RETENTION : BUBBLE_APEX_RETENTION;
    const referenceApex = bubble.firstBounce ? bubble.initialApex : bubble.apexY;
    const currentHeight = floorPeak - referenceApex;
    const retainedHeight = currentHeight * retention;
    const nextApex = clamp(floorPeak - retainedHeight, minApex, maxApex);

    bubble.targetApexY = nextApex;
    bubble.apexY = nextApex;
    return nextApex;
  }

  private resolveSurfaceBounce(bubble: Bubble, surfaceY: number, radius: number, multiplier = 1): void {
    bubble.y = surfaceY - radius;
    const wasFirstBounce = bubble.firstBounce;
    const nextApex = this.updateApexAfterBounce(bubble, radius);
    const baseVy = this.computeBounceVelocity(nextApex, radius, surfaceY);
    const firstScale = wasFirstBounce ? FIRST_BOUNCE_BOUNCE_SCALE : 1;
    bubble.vy = baseVy * (wasFirstBounce ? firstScale : multiplier);
    bubble.bounces += 1;
  }

  private collidePlatform(bubble: Bubble, radius: number, rect: Rect): boolean {
    const prevY = bubble.prevY;
    const prevBottom = prevY + radius;
    const prevTop = prevY - radius;

    const currBottom = bubble.y + radius;
    const currTop = bubble.y - radius;
    const currLeft = bubble.x - radius;
    const currRight = bubble.x + radius;

    const intersects = !(
      currRight <= rect.x ||
      currLeft >= rect.x + rect.width ||
      currBottom <= rect.y ||
      currTop >= rect.y + rect.height
    );

    if (!intersects) {
      return false;
    }

    const justLanded = prevBottom <= rect.y && currBottom >= rect.y && bubble.vy > 0;

    if (justLanded) {
      this.resolveSurfaceBounce(bubble, rect.y, radius);
      return true;
    }

    const hitFromBelow = prevTop >= rect.y + rect.height && currTop <= rect.y + rect.height && bubble.vy < 0;
    if (hitFromBelow) {
      bubble.y = rect.y + rect.height + radius;
      bubble.vy *= -1;
      return true;
    }

    if (currRight - rect.x < rect.x + rect.width - currLeft) {
      bubble.x = rect.x - radius;
      bubble.vx = -Math.abs(bubble.vx);
    } else {
      bubble.x = rect.x + rect.width + radius;
      bubble.vx = Math.abs(bubble.vx);
    }
    return true;
  }

  private resolveGeometryCollision(bubble: Bubble, radius: number, surfaces: CollisionSurface[]): boolean {
    const position: Vec2 = { x: bubble.x, y: bubble.y };
    for (const surface of surfaces) {
      switch (surface.kind) {
        case 'platform':
          if (this.collidePlatform(bubble, radius, surface.rect)) {
            return false;
          }
          break;
        case 'solid':
          {
            const gateSurface = this.gateDoorSurfaces.find((door) => door.id === surface.id);
            const capSurface = this.gateCapSurfaces.find((cap) => cap.id === surface.id);
            if (gateSurface) {
              const result = this.collideGateDoor(bubble, radius, gateSurface.rect);
              if (result === 'popped') {
                return true;
              }
              if (result === 'handled') {
                continue;
              }
            }

            if (capSurface) {
              const capResult = this.collideGateDoor(bubble, radius, capSurface.rect);
              if (capResult === 'handled') {
                continue;
              }
            }

            if (this.collideSolidRect(bubble, radius, surface.rect)) {
              return false;
            }
          }
          break;
        case 'slope':
          if (this.collideSlope(bubble, radius, surface.start, surface.end, surface.normal, position)) {
            return false;
          }
          break;
        case 'polygon': {
          const vertices = surface.vertices;
          const count = vertices.length;
          for (let i = 0; i < count; i += 1) {
            const a = vertices[i];
            const b = vertices[(i + 1) % count];
            const edgeNormal = this.computeEdgeNormal(a, b);
            if (this.collideSlope(bubble, radius, a, b, edgeNormal, position)) {
              return false;
            }
          }
          break;
        }
        case 'circle':
          if (this.collideCircleSurface(bubble, radius, surface.center, surface.radius)) {
            return false;
          }
          break;
      }
    }
    return false;
  }

  private collideGateDoor(bubble: Bubble, radius: number, rect: Rect): 'none' | 'handled' | 'popped' {
    const bubbleLeft = bubble.x - radius;
    const bubbleRight = bubble.x + radius;
    const bubbleTop = bubble.y - radius;
    const bubbleBottom = bubble.y + radius;

    const rectLeft = rect.x;
    const rectRight = rect.x + rect.width;
    const rectTop = rect.y;
    const rectBottom = rect.y + rect.height;

    const intersects = !(
      bubbleRight <= rectLeft ||
      bubbleLeft >= rectRight ||
      bubbleBottom <= rectTop ||
      bubbleTop >= rectBottom
    );

    if (!intersects) {
      return 'none';
    }

    const epsilon = 1.5;
    if (bubbleBottom >= ARENA.floor - epsilon && rectTop <= bubble.y) {
      return 'popped';
    }

    const overlapX = Math.min(bubbleRight, rectRight) - Math.max(bubbleLeft, rectLeft);
    const overlapY = Math.min(bubbleBottom, rectBottom) - Math.max(bubbleTop, rectTop);

    if (overlapX < overlapY) {
      if (bubble.x < rectLeft + rect.width / 2) {
        bubble.x = rectLeft - radius;
        bubble.vx = -Math.abs(bubble.vx);
      } else {
        bubble.x = rectRight + radius;
        bubble.vx = Math.abs(bubble.vx);
      }
      return 'handled';
    }

    // Vertical resolution (door pressing down)
    bubble.y = rectBottom + radius;
    bubble.vy = Math.abs(bubble.vy);

    if (bubble.y + radius > ARENA.floor) {
      return 'popped';
    }

    return 'handled';
  }

  private collideSolidRect(bubble: Bubble, radius: number, rect: Rect, surfaceVx = 0): boolean {
    const prevY = bubble.prevY;
    const prevRight = bubble.x + radius;
    const prevLeft = bubble.x - radius;
    const prevTop = prevY - radius;
    const prevBottom = prevY + radius;

    const currentRight = bubble.x + radius;
    const currentLeft = bubble.x - radius;
    const currentTop = bubble.y - radius;
    const currentBottom = bubble.y + radius;

    const intersects = !(
      currentRight <= rect.x ||
      currentLeft >= rect.x + rect.width ||
      currentBottom <= rect.y ||
      currentTop >= rect.y + rect.height
    );

    if (!intersects) {
      return false;
    }

    if (prevBottom <= rect.y && currentBottom >= rect.y && bubble.vy > 0) {
      this.resolveSurfaceBounce(bubble, rect.y, radius);
      bubble.vx += surfaceVx;
      return true;
    }

    if (prevTop >= rect.y + rect.height && currentTop <= rect.y + rect.height && bubble.vy < 0) {
      bubble.y = rect.y + rect.height + radius;
      bubble.vy *= -1;
      return true;
    }

    if (prevRight <= rect.x && currentRight >= rect.x && bubble.vx > 0) {
      bubble.x = rect.x - radius;
      bubble.vx = -Math.abs(bubble.vx - surfaceVx) + surfaceVx;
      return true;
    }

    if (prevLeft >= rect.x + rect.width && currentLeft <= rect.x + rect.width && bubble.vx < 0) {
      bubble.x = rect.x + rect.width + radius;
      bubble.vx = Math.abs(bubble.vx - surfaceVx) + surfaceVx;
      return true;
    }

    // Default to vertical resolution.
    if (bubble.y < rect.y + rect.height / 2) {
      this.resolveSurfaceBounce(bubble, rect.y, radius);
      bubble.vx += surfaceVx;
    } else {
      bubble.y = rect.y + rect.height + radius;
      bubble.vy *= -1;
    }
    return true;
  }

  private collideSlope(
    bubble: Bubble,
    radius: number,
    start: Vec2,
    end: Vec2,
    normal: Vec2,
    position: Vec2,
  ): boolean {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) return false;

    const t = clamp(((position.x - start.x) * dx + (position.y - start.y) * dy) / lengthSquared, 0, 1);
    const closestX = start.x + t * dx;
    const closestY = start.y + t * dy;
    const distX = position.x - closestX;
    const distY = position.y - closestY;
    const distanceSquared = distX * distX + distY * distY;
    if (distanceSquared > radius * radius) {
      return false;
    }

    const distance = Math.sqrt(distanceSquared) || 1;
    const penetration = radius - distance;
    bubble.x += normal.x * penetration;
    bubble.y += normal.y * penetration;

    const dot = bubble.vx * normal.x + bubble.vy * normal.y;
    if (dot < 0) {
      bubble.vx -= 2 * dot * normal.x;
      bubble.vy -= 2 * dot * normal.y;
    }

    bubble.bounces += 1;
    this.updateApexAfterBounce(bubble, radius);
    return true;
  }

  private computeEdgeNormal(start: Vec2, end: Vec2): Vec2 {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    let nx = -dy / length;
    let ny = dx / length;
    if (ny > 0) {
      nx *= -1;
      ny *= -1;
    }
    return { x: nx, y: ny } satisfies Vec2;
  }

  private collideCircleSurface(bubble: Bubble, radius: number, center: Vec2, surfaceRadius: number): boolean {
    const dx = bubble.x - center.x;
    const dy = bubble.y - center.y;
    const distanceSq = dx * dx + dy * dy;
    const totalRadius = radius + surfaceRadius;
    if (distanceSq >= totalRadius * totalRadius || distanceSq === 0) {
      return false;
    }

    const distance = Math.sqrt(distanceSq);
    const penetration = totalRadius - distance;
    const normalX = dx / distance;
    const normalY = dy / distance;

    bubble.x += normalX * penetration;
    bubble.y += normalY * penetration;

    const dot = bubble.vx * normalX + bubble.vy * normalY;
    if (dot < 0) {
      bubble.vx -= 2 * dot * normalX;
      bubble.vy -= 2 * dot * normalY;
    }

    bubble.bounces += 1;
    this.updateApexAfterBounce(bubble, radius);
    return true;
  }

  private circleIntersectsRect(center: Vec2, radius: number, rect: Rect): boolean {
    const closestX = clamp(center.x, rect.x, rect.x + rect.width);
    const closestY = clamp(center.y, rect.y, rect.y + rect.height);
    const dx = center.x - closestX;
    const dy = center.y - closestY;
    return dx * dx + dy * dy <= radius * radius;
  }

  private renderBubble(ctx: CanvasRenderingContext2D, bubble: Bubble): void {
    const config = BUBBLE_CONFIG[bubble.size];

    ctx.save();
    ctx.translate(Math.round(bubble.x), Math.round(bubble.y));

    const hues: Record<BubbleSize, string> = {
      XL: '#6dd3ff',
      L: '#66e2a3',
      M: '#ffd166',
      S: '#f76c6c',
      XS: '#a26bff',
    };

    ctx.fillStyle = hues[bubble.size];
    ctx.beginPath();
    ctx.arc(0, 0, config.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(-config.radius / 3, -config.radius / 3, config.radius / 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private findValidSpawnPosition(x: number, y: number, radius: number): Vec2 {
    if (!this.geometry) {
      return { x, y };
    }

    const bounds = this.geometry.getBounds();
    let candidate = { x, y };
    const maxAttempts = 12;
    const offsetStep = radius * 1.25;

    const collides = (pos: Vec2): boolean => {
      if (
        pos.x - radius < ARENA.left ||
        pos.x + radius > ARENA.right ||
        pos.y - radius < ARENA.ceiling ||
        pos.y + radius > ARENA.floor
      ) {
        return true;
      }

      for (const rect of bounds.hayRects) {
        if (this.circleIntersectsRect(pos, radius, rect)) {
          return true;
        }
      }

      for (const rect of bounds.gateRects) {
        if (this.circleIntersectsRect(pos, radius, rect)) {
          return true;
        }
      }

      for (const rect of bounds.slantRects) {
        if (this.circleIntersectsRect(pos, radius, rect)) {
          return true;
        }
      }

      return false;
    };

    if (!collides(candidate)) {
      return candidate;
    }

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const angle = (attempt / maxAttempts) * Math.PI * 2;
      const dx = Math.cos(angle) * offsetStep * attempt;
      const dy = Math.sin(angle) * offsetStep * attempt;
      const next = {
        x: clamp(x + dx, ARENA.left + radius, ARENA.right - radius),
        y: clamp(y + dy, ARENA.ceiling + radius, ARENA.floor - radius),
      };
      if (!collides(next)) {
        return next;
      }
    }

    return {
      x: clamp(x, ARENA.left + radius, ARENA.right - radius),
      y: clamp(y, ARENA.ceiling + radius, ARENA.floor - radius),
    };
  }
}
