import { ARENA, GRAVITY, PLAYER_CONFIG } from '../constants';
import type { Direction, Rect, Vec2 } from '../types';
import { clamp } from '../utils/math';
import type { PlayerSprites } from '../assets';
import type { CollisionSurface } from '../levels/geometry';

type PlayerState = 'grounded' | 'airborne' | 'landing_lock' | 'down' | 'celebrate';

type DirectionKey = 'left' | 'right';

export interface HurtboxSnapshot extends Rect {
  active: boolean;
}

export class PlayerSystem {
  private readonly size = {
    width: PLAYER_CONFIG.width,
    height: PLAYER_CONFIG.height,
  };

  private readonly sprites: PlayerSprites;

  private position: Vec2 = {
    x: (ARENA.left + ARENA.right) / 2,
    y: ARENA.floor,
  };

  private velocity: Vec2 = { x: 0, y: 0 };
  private state: PlayerState = 'grounded';
  private facing: Direction = 1;

  private readonly keyState: Record<DirectionKey, boolean> = {
    left: false,
    right: false,
  };

  private directionBuffer: Direction = 0;
  private directionBufferTimer = 0;

  private fireBufferTimer = 0;
  private pendingFire = false;
  private landingLockTimer = 0;

  private hitFlashTimer = 0;
  private invulnerable = true;
  private lastSolidRect: Rect | null = null;
  private wasGrounded = false;

  private readonly slopeOffsets = [-this.size.width * 0.4, -this.size.width * 0.2, 0, this.size.width * 0.2, this.size.width * 0.4];
  private previousVelocity: Vec2 = { x: 0, y: 0 } satisfies Vec2;

  constructor(sprites: PlayerSprites, private getSurfaces: (() => CollisionSurface[]) | null = null) {
    this.sprites = sprites;
    document.addEventListener('keydown', this.handleKeyDown);
    document.addEventListener('keyup', this.handleKeyUp);
  }

  update(dt: number): { fired: boolean } {
    if (this.state === 'celebrate') {
      return { fired: false };
    }
    this.updateTimers(dt);
    this.previousVelocity = { ...this.velocity } satisfies Vec2;

    switch (this.state) {
      case 'grounded':
        this.handleGroundedState();
        break;
      case 'landing_lock':
        this.handleLandingLock(dt);
        break;
      case 'airborne':
        this.integrateAirborne(dt);
        break;
      case 'down':
        break;
    }

    const fired = this.consumePendingFire();
    return { fired };
  }

  render(ctx: CanvasRenderingContext2D, showFallen: boolean, translucent: boolean): void {
    const sprite = showFallen ? this.sprites.fallen : this.getCurrentSprite(translucent);
    const scaleBase = this.size.height / sprite.height;
    const scale = showFallen ? scaleBase * 0.7 : scaleBase;
    const drawWidth = sprite.width * scale;
    const drawHeight = sprite.height * scale;

    const left = Math.round(this.position.x - drawWidth / 2);
    const top = Math.round(this.position.y - drawHeight);

    ctx.save();
    if (this.facing === -1) {
      ctx.translate(left + drawWidth, top);
      ctx.scale(-1, 1);
    } else {
      ctx.translate(left, top);
    }

    if (translucent) {
      ctx.globalAlpha = 0.55;
    }

    ctx.drawImage(sprite, 0, 0, drawWidth, drawHeight);
    ctx.restore();
  }

  getHurtbox(): HurtboxSnapshot {
    const shrink = this.velocity.y > 200 ? PLAYER_CONFIG.hurtboxShrinkFast : 0;
    const expand = this.velocity.y < 0 ? PLAYER_CONFIG.hurtboxGrowthSlow : 0;

    return {
      x: this.position.x - (this.size.width - shrink + expand) / 2,
      y: this.position.y - this.size.height,
      width: this.size.width - shrink + expand,
      height: this.size.height,
      active: this.state !== 'down' && !this.invulnerable,
    };
  }

  getHarpoonAnchorX(): number {
    return this.position.x;
  }

  getPosition(): Vec2 {
    return { ...this.position };
  }

  getShieldRadius(): number {
    return Math.max(this.size.width, this.size.height) * 0.7;
  }

  getShieldCenter(): Vec2 {
    return {
      x: this.position.x,
      y: this.position.y - this.size.height * 0.5,
    };
  }

  getCollisionRect(): Rect {
    return {
      x: this.position.x - this.size.width / 2,
      y: this.position.y - this.size.height,
      width: this.size.width,
      height: this.size.height,
    };
  }

  getDrawRect(): Rect {
    const sprite = this.state === 'down' ? this.sprites.fallen : this.sprites.front;
    const scale = this.size.height / sprite.height;
    const drawWidth = sprite.width * scale;
    const drawHeight = sprite.height * scale;
    const left = this.position.x - drawWidth / 2;
    const top = this.position.y - drawHeight;
    return {
      x: left,
      y: top,
      width: drawWidth,
      height: drawHeight,
    };
  }

  onBubbleHit(): void {
    if (this.state === 'down' || this.state === 'celebrate') return;
    this.hitFlashTimer = 0.6;
    this.state = 'down';
    this.pendingFire = false;
  }

  celebrateWin(): void {
    this.state = 'celebrate';
    this.pendingFire = false;
  }

  reset(spawn?: { x?: number; y?: number }): void {
    this.position = {
      x: spawn?.x ?? (ARENA.left + ARENA.right) / 2,
      y: spawn?.y ?? ARENA.floor,
    } satisfies Vec2;
    this.velocity = { x: 0, y: 0 } satisfies Vec2;
    this.state = 'grounded';
    this.hitFlashTimer = 0;
    this.pendingFire = false;
    this.directionBuffer = 0;
    this.directionBufferTimer = 0;
    this.fireBufferTimer = 0;
    this.landingLockTimer = 0;
    this.facing = 1;
    this.invulnerable = false;
  }

  recoverFromHit(): void {
    if (this.state === 'down') {
      this.state = 'grounded';
      this.hitFlashTimer = 0;
      this.velocity = { x: 0, y: 0 };
    }
  }

  isDowned(): boolean {
    return this.state === 'down';
  }

  setInvulnerable(value: boolean): void {
    this.invulnerable = value;
  }

  isInvulnerable(): boolean {
    return this.invulnerable;
  }

  renderDamageOverlay(_ctx: CanvasRenderingContext2D, _alpha: number): void {}

  private getCurrentSprite(translucent = false): HTMLImageElement {
    if (translucent) {
      return this.sprites.front;
    }

    switch (this.state) {
      case 'celebrate':
        return this.sprites.success;
      case 'down':
        return this.sprites.fallen;
      case 'airborne':
        return this.sprites.side;
      case 'grounded':
      case 'landing_lock':
        if (this.getHeldDirection() !== 0 || this.velocity.x !== 0) {
          return this.sprites.side;
        }
        return this.sprites.front;
      default:
        return this.sprites.front;
    }
  }

  private updateTimers(dt: number): void {
    if (this.directionBufferTimer > 0) {
      this.directionBufferTimer = Math.max(0, this.directionBufferTimer - dt);
      if (this.directionBufferTimer === 0) {
        this.directionBuffer = 0;
      }
    }

    if (this.fireBufferTimer > 0) {
      this.fireBufferTimer = Math.max(0, this.fireBufferTimer - dt);
    }

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }
  }

  private handleGroundedState(): void {
    const direction = this.resolveMovementIntent();
    if (direction !== 0) {
      this.launchHop(direction);
    }
  }

  private handleLandingLock(dt: number): void {
    this.landingLockTimer -= dt;
    if (this.landingLockTimer <= 0) {
      this.state = 'grounded';
      const direction = this.resolveMovementIntent();
      if (direction !== 0) {
        this.launchHop(direction);
      }
    }
  }

  private integrateAirborne(dt: number): void {
    this.velocity.y += GRAVITY * dt;

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;

    const halfWidth = this.size.width / 2;
    this.position.x = clamp(this.position.x, ARENA.left + halfWidth, ARENA.right - halfWidth);

    this.resolveSurfaceInteractions();

    if (this.position.y >= ARENA.floor) {
      this.position.y = ARENA.floor;
      this.velocity.x = 0;
      this.velocity.y = 0;
      this.state = 'landing_lock';
      this.landingLockTimer = PLAYER_CONFIG.landingLock;
      if (this.fireBufferTimer > 0) {
        this.pendingFire = true;
        this.fireBufferTimer = 0;
      }
    }
  }

  private resolveMovementIntent(): Direction {
    const held = this.getHeldDirection();
    if (held !== 0) {
      this.directionBuffer = held;
      this.directionBufferTimer = PLAYER_CONFIG.directionBufferWindow;
      return held;
    }

    if (this.directionBuffer !== 0 && this.directionBufferTimer > 0) {
      const buffered = this.directionBuffer;
      this.directionBuffer = 0;
      this.directionBufferTimer = 0;
      return buffered;
    }

    return 0;
  }

  private getHeldDirection(): Direction {
    if (this.keyState.left && !this.keyState.right) return -1;
    if (this.keyState.right && !this.keyState.left) return 1;
    return 0;
  }

  private launchHop(direction: Direction): void {
    if (direction === 0) return;
    this.facing = direction;
    this.state = 'airborne';
    this.velocity.x = direction * PLAYER_CONFIG.hopVx;
    this.velocity.y = PLAYER_CONFIG.hopVy;
  }

  private consumePendingFire(): boolean {
    if (!this.pendingFire) return false;
    if (this.state === 'airborne') return false;

    this.pendingFire = false;
    return true;
  }

  private handleFirePress(): void {
    if (this.state === 'airborne') {
      this.fireBufferTimer = PLAYER_CONFIG.fireBufferWindow;
    } else if (this.state !== 'down') {
      this.pendingFire = true;
    }
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    switch (event.code) {
      case 'ArrowLeft':
        this.keyState.left = true;
        if (this.state === 'grounded') {
          this.launchHop(-1);
        } else {
          this.directionBuffer = -1;
          this.directionBufferTimer = PLAYER_CONFIG.directionBufferWindow;
        }
        break;
      case 'ArrowRight':
        this.keyState.right = true;
        if (this.state === 'grounded') {
          this.launchHop(1);
        } else {
          this.directionBuffer = 1;
          this.directionBufferTimer = PLAYER_CONFIG.directionBufferWindow;
        }
        break;
      case 'Space':
      case 'KeyK':
        this.handleFirePress();
        break;
      default:
        break;
    }
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    switch (event.code) {
      case 'ArrowLeft':
        this.keyState.left = false;
        break;
      case 'ArrowRight':
        this.keyState.right = false;
        break;
      case 'Space':
      case 'KeyK':
        break;
      default:
        break;
    }
  };

  getCurrentSpriteRef(translucent = false): HTMLImageElement {
    return this.getCurrentSprite(translucent);
  }

  private resolveSurfaceInteractions(): void {
    if (!this.getSurfaces) return;
    const surfaces = this.getSurfaces();
    if (!surfaces || surfaces.length === 0) return;

    let landed = false;
    let landingRect: Rect | null = null;
    this.lastSolidRect = null;
    this.wasGrounded = false;

    for (const surface of surfaces) {
      const playerRect = this.getCollisionRect();
      if (surface.kind === 'platform') {
        if (this.velocity.y >= 0 && this.rectIntersectsRect(playerRect, surface.rect)) {
          landed = true;
          landingRect = surface.rect;
          continue;
        }
      } else if (surface.kind === 'solid') {
        if (this.resolveSolidSurface(surface.rect)) {
          this.lastSolidRect = surface.rect;
          return;
        }
      } else if (surface.kind === 'slope') {
        const wasDescending = this.previousVelocity.y >= 0;
        if (this.velocity.y >= 0 || wasDescending) {
          const slopeContact = this.resolveSlopeContact(playerRect, surface.start, surface.end);
          if (slopeContact) {
            this.position.y = slopeContact.y;
            this.velocity.y = 0;
            this.state = 'landing_lock';
            this.landingLockTimer = PLAYER_CONFIG.landingLock;
            if (this.fireBufferTimer > 0) {
              this.pendingFire = true;
              this.fireBufferTimer = 0;
            }
            this.wasGrounded = true;
            return;
          }
        }
      } else if (surface.kind === 'polygon') {
        const wasDescending = this.previousVelocity.y >= 0;
        if (this.velocity.y >= 0 || wasDescending) {
          for (let i = 0; i < surface.vertices.length; i += 1) {
            const a = surface.vertices[i];
            const b = surface.vertices[(i + 1) % surface.vertices.length];
            const slopeContact = this.resolveSlopeContact(playerRect, a, b);
            if (slopeContact) {
              this.position.y = slopeContact.y;
              this.velocity.y = 0;
              this.state = 'landing_lock';
              this.landingLockTimer = PLAYER_CONFIG.landingLock;
              if (this.fireBufferTimer > 0) {
                this.pendingFire = true;
                this.fireBufferTimer = 0;
              }
              this.wasGrounded = true;
              return;
            }
          }
        }
      } else if (surface.kind === 'circle') {
        const collisions = this.resolveCircleContact(playerRect, surface.center, surface.radius);
        if (collisions) {
          this.position.y = collisions.y;
          this.velocity.y = 0;
          this.state = 'landing_lock';
          this.landingLockTimer = PLAYER_CONFIG.landingLock;
          if (this.fireBufferTimer > 0) {
            this.pendingFire = true;
            this.fireBufferTimer = 0;
          }
          this.wasGrounded = true;
          return;
        }
      }
    }

    if (landed && landingRect) {
      this.position.y = landingRect.y;
      this.velocity.y = 0;
      this.state = 'landing_lock';
      this.landingLockTimer = PLAYER_CONFIG.landingLock;
      if (this.fireBufferTimer > 0) {
        this.pendingFire = true;
        this.fireBufferTimer = 0;
      }
      this.wasGrounded = true;
    }
  }

  private resolveSolidSurface(rect: Rect): boolean {
    const playerRect = this.getCollisionRect();
    if (!this.rectIntersectsRect(playerRect, rect)) {
      return false;
    }

    const overlapX = Math.min(playerRect.x + playerRect.width, rect.x + rect.width) - Math.max(playerRect.x, rect.x);
    const overlapY = Math.min(playerRect.y + playerRect.height, rect.y + rect.height) - Math.max(playerRect.y, rect.y);

    if (overlapX <= 0 || overlapY <= 0) {
      return false;
    }

    if (overlapX < overlapY) {
      const playerCenterX = this.position.x;
      const rectCenterX = rect.x + rect.width / 2;
      const direction = playerCenterX < rectCenterX ? -1 : 1;
      this.position.x += overlapX * direction;
      this.velocity.x = 0;
      return true;
    }

    const playerCenterY = this.position.y - this.size.height / 2;
    const rectCenterY = rect.y + rect.height / 2;
    const playerAbove = playerCenterY < rectCenterY;

    if (playerAbove) {
      this.position.y = rect.y;
      if (this.velocity.y > 0) {
        this.velocity.y = 0;
      }
      this.state = 'landing_lock';
      this.landingLockTimer = PLAYER_CONFIG.landingLock;
      if (this.fireBufferTimer > 0) {
        this.pendingFire = true;
        this.fireBufferTimer = 0;
      }
    } else {
      this.position.y = rect.y + rect.height + this.size.height;
      if (this.velocity.y < 0) {
        this.velocity.y = 0;
      }
    }

    return true;
  }

  private rectIntersectsRect(a: Rect, b: Rect): boolean {
    return !(
      a.x + a.width <= b.x ||
      a.x >= b.x + b.width ||
      a.y + a.height <= b.y ||
      a.y >= b.y + b.height
    );
  }

  private resolveSlopeContact(rect: Rect, start: Vec2, end: Vec2): Vec2 | null {
    const footY = rect.y + rect.height;
    const minX = Math.min(start.x, end.x);
    const maxX = Math.max(start.x, end.x);
    const candidateXs = this.slopeOffsets.map((offset) => rect.x + rect.width / 2 + offset);

    let best: Vec2 | null = null;
    let bestPenetration = Number.POSITIVE_INFINITY;

    for (const x of candidateXs) {
      if (x < minX || x > maxX) {
        continue;
      }
      const clampedX = clamp(x, minX, maxX);
      const surfacePoint = this.projectPointOntoSegment({ x: clampedX, y: footY }, start, end);
      if (!surfacePoint) continue;

      const penetration = footY - surfacePoint.y;
      if (penetration < -4 || penetration > 28) {
        continue;
      }
      if (penetration >= 0 && penetration < bestPenetration) {
        bestPenetration = penetration;
        best = surfacePoint;
      }
    }

    if (best) {
      const clampedY = Math.min(best.y, footY);
      return { x: best.x, y: clampedY } satisfies Vec2;
    }

    return null;
  }

  private projectPointOntoSegment(point: Vec2, start: Vec2, end: Vec2): Vec2 | null {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    if (lengthSquared === 0) return null;

    const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
    return {
      x: start.x + t * dx,
      y: start.y + t * dy,
    };
  }

  private resolveCircleContact(rect: Rect, center: Vec2, radius: number): Vec2 | null {
    const candidates = this.slopeOffsets.map((offset) => rect.x + rect.width / 2 + offset);
    const footY = rect.y + rect.height;

    let best: Vec2 | null = null;
    let bestPenetration = Number.POSITIVE_INFINITY;

    for (const x of candidates) {
      const dx = x - center.x;
      const dy = footY - center.y;
      const distanceSq = dx * dx + dy * dy;
      if (distanceSq <= 0) {
        continue;
      }
      const distance = Math.sqrt(distanceSq);
      const penetration = radius - distance;
      if (penetration < -4 || penetration > this.size.height) {
        continue;
      }
      if (penetration >= 0 && penetration < bestPenetration) {
        bestPenetration = penetration;
        const normalX = dx / distance;
        const normalY = dy / distance;
        const contactX = center.x + normalX * radius;
        const contactY = center.y + normalY * radius;
        best = { x: contactX, y: contactY };
      }
    }

    return best;
  }

  getLastSolidRect(): Rect | null {
    return this.lastSolidRect;
  }

  setTouchingFloor(value: boolean): void {
    this.wasGrounded = value;
  }

  clearGateClamp(): void {
    // This method is no longer needed as gate clamp is removed.
  }

  wasGroundedLastFrame(): boolean {
    return this.wasGrounded;
  }
}
