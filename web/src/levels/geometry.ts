import { ARENA } from '../constants';
import type { Rect, Vec2 } from '../types';
import { clamp } from '../utils/math';

export interface HayPlatformDefinition {
  kind: 'hay-platform';
  id: string;
  rect: Rect;
  shape?: 'rectangle' | 'circle';
  rotationDeg?: number;
  pivot?: Vec2;
  collisionRect?: Rect;
}

export interface LevelMovingPlatform {
  id: string;
  speed: number;
  axis?: 'horizontal' | 'vertical';
  bounds: {
    minX?: number;
    maxX?: number;
    minY?: number;
    maxY?: number;
  };
  rect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  startX?: number;
  startY?: number;
  initialDirection?: 1 | -1;
}

export interface WoodSlantDefinition {
  kind: 'wood-slant';
  id: string;
  leftX: number;
  rightX: number;
  angleDeg: number;
  raiseSide: 'left' | 'right';
  baseY?: number;
  material?: 'wood' | 'hay';
}

export interface FloorPadDefinition {
  kind: 'floor-pad';
  id: string;
  rect: Rect;
}

export interface BrickGateDefinition {
  kind: 'brick-gate';
  id: string;
  rect: Rect;
  openDuration: number;
  closedDuration: number;
  openGapHeight: number;
  transitionDuration?: number;
  initialState?: 'open' | 'closed';
}

export interface GateDoorSurface {
  id: string;
  rect: Rect;
}

export type SurfaceDefinition = HayPlatformDefinition | WoodSlantDefinition | BrickGateDefinition | FloorPadDefinition;

export type CollisionSurface =
  | {
      kind: 'platform';
      id: string;
      rect: Rect;
    }
  | {
      kind: 'solid';
      id: string;
      rect: Rect;
    }
  | {
      kind: 'slope';
      id: string;
      start: Vec2;
      end: Vec2;
      normal: Vec2;
      polygon: [Vec2, Vec2, Vec2];
    }
  | {
      kind: 'circle';
      id: string;
      center: Vec2;
      radius: number;
    };

interface GateState {
  timer: number;
  isOpen: boolean;
  openFactor: number; // 0 closed, 1 open
  doorRect: Rect;
  capHeight: number;
  doorId: string;
  doorSurface: GateDoorSurface;
  capRect: Rect;
}

interface SlantGeometry {
  start: Vec2;
  end: Vec2;
  normal: Vec2;
  polygon: [Vec2, Vec2, Vec2];
  bounds: Rect;
  vertices?: Vec2[];
  orientation?: 1 | -1;
}

interface ManagedSurface {
  definition: SurfaceDefinition;
  gateState?: GateState;
  slant?: SlantGeometry;
  rotatedHay?: SlantGeometry;
  moving?: {
    speed: number;
    axis?: 'horizontal' | 'vertical';
    minX: number;
    maxX: number;
    direction: 1 | -1;
    deltaX: number;
    minY?: number;
    maxY?: number;
  };
}

export class LevelGeometry {
  private surfaces: ManagedSurface[];
  private readonly woodPattern: CanvasPattern | null;
  private readonly brickPattern: CanvasPattern | null;
  private geometryBounds: {
    hayRects: Rect[];
    gateRects: Rect[];
    slantRects: Rect[];
  } = { hayRects: [], gateRects: [], slantRects: [] };
  private activeGateDoorRects: Rect[] = [];
  private gateDoorSurfaces: GateDoorSurface[] = [];
  private gateCapSurfaces: GateDoorSurface[] = [];

  constructor(
    definitions: SurfaceDefinition[],
    private readonly ctx: CanvasRenderingContext2D,
    movingPlatforms: LevelMovingPlatform[] = [],
  ) {
    this.surfaces = definitions.map((definition) => this.prepareSurface(definition));
    this.applyMovingPlatformOverrides(movingPlatforms);
    this.woodPattern = this.createWoodPattern();
    this.brickPattern = this.createBrickPattern();
    this.initialiseGateStates();
    this.rebuildBounds();
  }

  reset(definitions: SurfaceDefinition[], movingPlatforms: LevelMovingPlatform[] = []): void {
    this.surfaces = definitions.map((definition) => this.prepareSurface(definition));
    this.applyMovingPlatformOverrides(movingPlatforms);
    this.initialiseGateStates();
    this.rebuildBounds();
  }

  update(dt: number): void {
    this.activeGateDoorRects = [];
    this.gateDoorSurfaces = [];
    this.gateCapSurfaces = [];
    for (const managed of this.surfaces) {
      if (managed.definition.kind === 'brick-gate' && managed.gateState) {
        const state = managed.gateState;
        state.timer += dt;

        const segmentDuration = state.isOpen
          ? managed.definition.openDuration
          : managed.definition.closedDuration;

        if (segmentDuration <= 0) {
          state.isOpen = !state.isOpen;
          state.timer = 0;
        } else if (state.timer >= segmentDuration) {
          state.timer -= segmentDuration;
          state.isOpen = !state.isOpen;
        }

        const transition = managed.definition.transitionDuration ?? 0.35;
        if (transition <= 0) {
          state.openFactor = state.isOpen ? 1 : 0;
        } else {
          const target = state.isOpen ? 1 : 0;
          const delta = target - state.openFactor;
          const step = Math.sign(delta) * (dt / transition);
          if (Math.abs(step) >= Math.abs(delta)) {
            state.openFactor = target;
          } else {
            state.openFactor += step;
          }
        }

        if (state.doorRect.height > 0) {
          this.activeGateDoorRects.push({ ...state.doorRect });
          if (state.doorSurface) {
            state.doorSurface.rect = { ...state.doorRect };
            this.gateDoorSurfaces.push(state.doorSurface);
          }
        }

        if (state.capRect.height > 0) {
          this.gateCapSurfaces.push({ id: `${managed.definition.id}-cap`, rect: { ...state.capRect } });
        }
      }

      if (managed.moving && managed.definition.kind === 'hay-platform') {
        const platform = managed.definition;
        const move = managed.moving;
        const rect = platform.rect;
        const axis = move.axis ?? 'horizontal';

        if (axis === 'vertical') {
          const previousY = rect.y;
          rect.y += move.speed * move.direction * dt;
          const minY = move.minY ?? previousY;
          const maxY = move.maxY ?? previousY;

          if (rect.y <= minY) {
            rect.y = minY;
            move.direction = 1;
          } else if (rect.y >= maxY) {
            rect.y = maxY;
            move.direction = -1;
          }

          move.deltaX = 0;
        } else {
          const previousX = rect.x;
          rect.x += move.speed * move.direction * dt;

          const minX = move.minX;
          const maxX = move.maxX;

          if (rect.x <= minX) {
            rect.x = minX;
            move.direction = 1;
          } else if (rect.x >= maxX) {
            rect.x = maxX;
            move.direction = -1;
          }

          const displacement = rect.x - previousX;
          move.deltaX = displacement;
        }
      }
    }
    this.rebuildBounds();
  }

  getCollisionSurfaces(): CollisionSurface[] {
    const colliders: CollisionSurface[] = [];

    for (const managed of this.surfaces) {
      const def = managed.definition;
      switch (def.kind) {
        case 'hay-platform':
          if (def.shape === 'circle') {
            const { x, y, width } = def.rect;
            const center: Vec2 = { x: x + width / 2, y: y + width / 2 };
            const radius = width / 2;
            colliders.push({ kind: 'circle', id: def.id, center, radius });
          } else if (def.rotationDeg && managed.rotatedHay?.vertices) {
            const { vertices, orientation = 1 } = managed.rotatedHay;
            const count = vertices.length;
            for (let i = 0; i < count; i += 1) {
              const a = vertices[i];
              const b = vertices[(i + 1) % count];
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const length = Math.hypot(dx, dy) || 1;
              let nx: number;
              let ny: number;
              if (orientation > 0) {
                nx = dy / length;
                ny = -dx / length;
              } else {
                nx = -dy / length;
                ny = dx / length;
              }
              const polygon: [Vec2, Vec2, Vec2] = [a, b, {
                x: (a.x + b.x) / 2 + nx * 6,
                y: (a.y + b.y) / 2 + ny * 6,
              } satisfies Vec2];
              colliders.push({ kind: 'slope', id: `${def.id}-edge-${i}`, start: a, end: b, normal: { x: nx, y: ny }, polygon });
            }
          } else {
            colliders.push({ kind: 'platform', id: def.id, rect: def.collisionRect ?? def.rect });
          }
          break;
        case 'wood-slant':
          if (managed.slant) {
            const { start, end, normal, polygon } = managed.slant;
            colliders.push({ kind: 'slope', id: def.id, start, end, normal, polygon });
          }
          break;
        case 'brick-gate':
          this.collectGateColliders(def, managed.gateState!, colliders);
          break;
      }
    }

    return colliders;
  }

  render(): void {
    for (const managed of this.surfaces) {
      switch (managed.definition.kind) {
        case 'hay-platform':
          this.renderHayPlatform(managed.definition);
          break;
        case 'wood-slant':
          if (managed.slant) {
            this.renderWoodSlant(managed.definition, managed.slant);
          }
          break;
        case 'brick-gate':
          this.renderBrickGate(managed.definition, managed.gateState!);
          break;
      }
    }
  }

  private clampDefinition(definition: SurfaceDefinition): SurfaceDefinition {
    if (definition.kind === 'hay-platform' || definition.kind === 'brick-gate' || definition.kind === 'floor-pad') {
      const rect = definition.rect;
      const clampedRect: Rect = {
        x: clamp(rect.x, ARENA.left, ARENA.right),
        y: clamp(rect.y, ARENA.ceiling, ARENA.floor),
        width: Math.min(rect.width, ARENA.right - rect.x),
        height: Math.min(rect.height, ARENA.floor - rect.y),
      };
      if (definition.kind === 'hay-platform') {
        const pivot = definition.pivot
          ? {
              x: clamp(definition.pivot.x, ARENA.left, ARENA.right),
              y: clamp(definition.pivot.y, ARENA.ceiling, ARENA.floor),
            }
          : undefined;
        const rotationDeg = definition.rotationDeg ?? 0;
        const collisionRect = definition.collisionRect
          ? {
              x: clamp(definition.collisionRect.x, ARENA.left, ARENA.right),
              y: clamp(definition.collisionRect.y, ARENA.ceiling, ARENA.floor),
              width: Math.min(definition.collisionRect.width, ARENA.right - definition.collisionRect.x),
              height: Math.min(definition.collisionRect.height, ARENA.floor - definition.collisionRect.y),
            }
          : undefined;
        const shape = definition.shape ?? 'rectangle';
        return { ...definition, rect: clampedRect, pivot, rotationDeg, collisionRect, shape } satisfies HayPlatformDefinition;
      }
      return { ...definition, rect: clampedRect } as SurfaceDefinition;
    }

    if (definition.kind === 'wood-slant') {
      const left = clamp(definition.leftX, ARENA.left, ARENA.right);
      const right = clamp(definition.rightX, ARENA.left, ARENA.right);
      const angle = clamp(definition.angleDeg, 0.01, 89.0);
      const baseY = clamp(definition.baseY ?? ARENA.floor, ARENA.ceiling, ARENA.floor);
      return {
        ...definition,
        leftX: Math.min(left, right),
        rightX: Math.max(left, right),
        angleDeg: angle,
        baseY,
      } satisfies WoodSlantDefinition;
    }

    return definition;
  }

  private initialiseGateStates(): void {
    for (const managed of this.surfaces) {
      if (managed.definition.kind !== 'brick-gate') continue;
      const initialState = managed.definition.initialState ?? 'closed';
      managed.gateState = {
        isOpen: initialState === 'open',
        timer: 0,
        openFactor: initialState === 'open' ? 1 : 0,
        doorRect: {
          x: managed.definition.rect.x,
          y: managed.definition.rect.y + managed.definition.rect.height,
          width: managed.definition.rect.width,
          height: 0,
        },
        capHeight: Math.max(0, managed.definition.rect.height - managed.definition.openGapHeight),
        doorId: `${managed.definition.id}-door`,
        doorSurface: {
          id: `${managed.definition.id}-door`,
          rect: {
            x: managed.definition.rect.x,
            y: managed.definition.rect.y + managed.definition.rect.height,
            width: managed.definition.rect.width,
            height: 0,
          },
        },
        capRect: { ...managed.definition.rect },
      } satisfies GateState;
    }
  }

  private prepareSurface(definition: SurfaceDefinition): ManagedSurface {
    const clamped = this.clampDefinition(definition);
    const managed: ManagedSurface = { definition: clamped };

    if (clamped.kind === 'wood-slant') {
      managed.slant = this.computeSlantGeometry(clamped);
    } else if (clamped.kind === 'hay-platform' && clamped.rotationDeg) {
      managed.rotatedHay = this.computeRotatedHayCollider(clamped);
    }

    return managed;
  }

  private applyMovingPlatformOverrides(overrides: LevelMovingPlatform[]): void {
    for (const override of overrides) {
      const managed = this.surfaces.find((surface) => surface.definition.id === override.id);
      if (!managed || managed.definition.kind !== 'hay-platform') continue;

      const rect = managed.definition.rect;
      rect.width = override.rect.width;
      rect.height = override.rect.height;

      const boundsMinX = override.bounds.minX ?? rect.x;
      const boundsMaxX = override.bounds.maxX ?? rect.x;
      const minX = clamp(boundsMinX, ARENA.left, ARENA.right);
      const maxX = clamp(boundsMaxX, ARENA.left, ARENA.right);
      const travelMin = Math.min(minX, maxX);
      const travelMax = Math.max(minX, maxX);

      const startX = override.startX ?? rect.x;
      const axis = override.axis ?? 'horizontal';
      let minY: number | undefined;
      let maxY: number | undefined;

      if (axis === 'vertical') {
        const boundsMinY = override.bounds.minY ?? rect.y;
        const boundsMaxY = override.bounds.maxY ?? rect.y;
        minY = Math.min(boundsMinY, boundsMaxY);
        maxY = Math.max(boundsMinY, boundsMaxY);
        rect.y = clamp(override.startY ?? rect.y, minY, maxY);
        rect.x = clamp(rect.x, travelMin, travelMax);
      } else {
        rect.x = clamp(startX, travelMin, travelMax);
        rect.y = override.rect.y;
      }

      managed.moving = {
        speed: override.speed,
        axis,
        minX: travelMin,
        maxX: travelMax,
        direction: override.initialDirection ?? 1,
        deltaX: 0,
        minY,
        maxY,
      };
    }
  }

  getMovingDeltaX(id: string): number {
    const managed = this.surfaces.find((surface) => surface.definition.id === id);
    if (!managed || !managed.moving) return 0;
    return managed.moving.deltaX;
  }

  private computeSlantGeometry(def: WoodSlantDefinition): SlantGeometry {
    const baseY = clamp(def.baseY ?? ARENA.floor, ARENA.ceiling, ARENA.floor);
    const width = Math.max(4, Math.abs(def.rightX - def.leftX));
    const angleRad = Math.min(Math.PI / 2 - 0.01, Math.max(0.01, (def.angleDeg * Math.PI) / 180));
    const height = Math.tan(angleRad) * width;

    const baseLeft: Vec2 = { x: def.leftX, y: baseY };
    const baseRight: Vec2 = { x: def.rightX, y: baseY };
    const apexY = Math.max(ARENA.ceiling, baseY - height);
    const apex: Vec2 = def.raiseSide === 'right'
      ? { x: baseRight.x, y: apexY }
      : { x: baseLeft.x, y: apexY };

    let start: Vec2;
    let end: Vec2;
    let polygon: [Vec2, Vec2, Vec2];

    if (def.raiseSide === 'right') {
      start = baseLeft;
      end = apex;
      polygon = [baseLeft, baseRight, apex];
    } else {
      start = apex;
      end = baseRight;
      polygon = [baseLeft, apex, baseRight];
    }

    const minX = Math.min(polygon[0].x, polygon[1].x, polygon[2].x);
    const maxX = Math.max(polygon[0].x, polygon[1].x, polygon[2].x);
    const minY = Math.min(polygon[0].y, polygon[1].y, polygon[2].y);
    const maxY = Math.max(polygon[0].y, polygon[1].y, polygon[2].y);

    const normal = this.computeSlopeNormal(start, end);

    return {
      start,
      end,
      normal,
      polygon,
      bounds: {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      },
    } satisfies SlantGeometry;
  }

  private collectGateColliders(def: BrickGateDefinition, state: GateState, out: CollisionSurface[]): void {
    const rect = def.rect;
    const maxGap = Math.min(def.openGapHeight, rect.height);
    const clampedFactor = clamp(state.openFactor, 0, 1);
    const capHeight = Math.max(0, rect.height - maxGap);
    const doorHeight = maxGap * (1 - clampedFactor);
    const doorTop = rect.y + capHeight;

    state.capHeight = capHeight;

    if (capHeight > 0) {
      out.push({
        kind: 'solid',
        id: `${def.id}-cap`,
        rect: {
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: capHeight,
        },
      });
      state.capRect = {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: capHeight,
      };
    }

    if (doorHeight > 0) {
      state.doorRect.x = rect.x;
      state.doorRect.y = doorTop;
      state.doorRect.width = rect.width;
      state.doorRect.height = doorHeight;
      state.doorSurface.rect = { ...state.doorRect };
      out.push({
        kind: 'solid',
        id: state.doorId,
        rect: state.doorSurface.rect,
      });
    } else {
      state.doorRect.x = rect.x;
      state.doorRect.y = rect.y + rect.height;
      state.doorRect.width = rect.width;
      state.doorRect.height = 0;
      state.doorSurface.rect = { ...state.doorRect };
      state.capRect = {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: capHeight,
      };
    }
  }

  private renderHayPlatform(def: HayPlatformDefinition): void {
    const ctx = this.ctx;
    if (def.shape === 'circle') {
      const rect = def.rect;
      const centerX = rect.x + rect.width / 2;
      const centerY = rect.y + rect.height / 2;
      const radius = rect.width / 2;

      ctx.save();
      ctx.fillStyle = '#d98119';
      ctx.strokeStyle = '#c1710f';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
      return;
    }

    const angleRad = ((def.rotationDeg ?? 0) * Math.PI) / 180;
    const pivot = def.pivot ?? { x: def.rect.x + def.rect.width / 2, y: def.rect.y + def.rect.height / 2 };

    ctx.save();
    ctx.translate(pivot.x, pivot.y);
    ctx.rotate(angleRad);
    ctx.translate(-pivot.x, -pivot.y);

    const rect = def.collisionRect ?? def.rect;

    ctx.fillStyle = '#d98119';
    ctx.strokeStyle = '#c1710f';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, 6);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  private renderWoodSlant(def: WoodSlantDefinition, geometry: SlantGeometry): void {
    const ctx = this.ctx;
    const { polygon } = geometry;

    ctx.save();
    const useHayStyle = def.material === 'hay';
    if (useHayStyle) {
      ctx.fillStyle = '#d98119';
      ctx.strokeStyle = '#c1710f';
      ctx.lineWidth = 4;
      ctx.setLineDash([7, 5]);
    } else {
      ctx.fillStyle = this.woodPattern ?? '#8f290f';
      ctx.strokeStyle = 'rgba(30, 10, 5, 0.55)';
      ctx.lineWidth = 3;
    }

    ctx.beginPath();
    ctx.moveTo(polygon[0].x, polygon[0].y);
    ctx.lineTo(polygon[1].x, polygon[1].y);
    ctx.lineTo(polygon[2].x, polygon[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (useHayStyle) {
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  private renderBrickGate(def: BrickGateDefinition, state: GateState): void {
    const ctx = this.ctx;
    const rect = def.rect;
    const maxGap = Math.min(def.openGapHeight, rect.height);
    const clampedFactor = clamp(state.openFactor, 0, 1);
    const capHeight = Math.max(0, rect.height - maxGap);
    const doorHeight = maxGap * (1 - clampedFactor);
    const doorTop = rect.y + capHeight;
    const gapTop = doorTop + doorHeight;
    const gapHeight = rect.y + rect.height - gapTop;

    ctx.save();
    ctx.fillStyle = this.brickPattern ?? '#b04c3a';
    ctx.strokeStyle = 'rgba(60, 25, 20, 0.6)';
    ctx.lineWidth = 3;

    const renderSegment = (y: number, height: number, alpha = 1) => {
      if (height <= 0) return;
      ctx.save();
      if (alpha < 1) {
        ctx.globalAlpha = alpha;
      }
      ctx.beginPath();
      ctx.rect(rect.x, y, rect.width, height);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    renderSegment(rect.y, capHeight);
    renderSegment(doorTop, doorHeight, 0.95);

    if (gapHeight > 0) {
      ctx.fillStyle = 'rgba(20, 35, 55, 0.45)';
      ctx.fillRect(rect.x, gapTop, rect.width, gapHeight);
    }

    ctx.restore();
  }

  private computeSlopeNormal(start: Vec2, end: Vec2): Vec2 {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy) || 1;
    let nx = -dy / length;
    let ny = dx / length;
    if (ny > 0) {
      nx *= -1;
      ny *= -1;
    }
    return { x: nx, y: ny };
  }

  private createWoodPattern(): CanvasPattern | null {
    const tile = document.createElement('canvas');
    tile.width = 180;
    tile.height = 48;
    const ctx = tile.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#b13511';
    ctx.fillRect(0, 0, tile.width, tile.height);

    ctx.fillStyle = '#8f290f';
    ctx.fillRect(0, 0, tile.width, tile.height * 0.5);

    ctx.strokeStyle = 'rgba(255, 190, 150, 0.15)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, tile.height * 0.25);
    ctx.lineTo(tile.width, tile.height * 0.25);
    ctx.moveTo(0, tile.height * 0.75);
    ctx.lineTo(tile.width, tile.height * 0.75);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i += 1) {
      const x = (i / 5) * tile.width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 12, tile.height);
      ctx.stroke();
    }

    return this.ctx.createPattern(tile, 'repeat');
  }

  private createBrickPattern(): CanvasPattern | null {
    const tile = document.createElement('canvas');
    tile.width = 120;
    tile.height = 60;
    const ctx = tile.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = '#b04c3a';
    ctx.fillRect(0, 0, tile.width, tile.height);

    ctx.fillStyle = '#c65f4b';
    ctx.fillRect(0, 0, tile.width, tile.height / 2);

    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let row = 0; row < 2; row += 1) {
      const y = row * (tile.height / 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(tile.width, y);
      ctx.stroke();

      const offset = row % 2 === 0 ? 0 : tile.width / 2;
      for (let col = -1; col <= 2; col += 1) {
        const x = offset + (col * tile.width) / 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + tile.height / 2);
        ctx.stroke();
      }
    }

    return this.ctx.createPattern(tile, 'repeat');
  }

  private rebuildBounds(): void {
    const hayRects: Rect[] = [];
    const gateRects: Rect[] = [];
    const slantRects: Rect[] = [];
    this.gateCapSurfaces = [];

    for (const managed of this.surfaces) {
      const def = managed.definition;
      if (def.kind === 'hay-platform') {
        if (def.shape === 'circle') {
          hayRects.push({
            x: def.rect.x,
            y: def.rect.y,
            width: def.rect.width,
            height: def.rect.height,
          });
        } else {
          hayRects.push(def.collisionRect ?? def.rect);
          if (managed.rotatedHay) {
            slantRects.push(managed.rotatedHay.bounds);
          }
        }
      } else if (def.kind === 'brick-gate') {
        gateRects.push(def.rect);
        if (managed.gateState) {
          gateRects.push(managed.gateState.doorRect);
          if (managed.gateState.doorRect.height > 0) {
            this.activeGateDoorRects.push({ ...managed.gateState.doorRect });
            this.gateDoorSurfaces.push({ id: managed.gateState.doorId, rect: { ...managed.gateState.doorRect } });
          }
          if (managed.gateState.capRect.height > 0) {
            this.gateCapSurfaces.push({ id: `${def.id}-cap`, rect: { ...managed.gateState.capRect } });
          }
        }
      } else if (def.kind === 'wood-slant' && managed.slant) {
        slantRects.push(managed.slant.bounds);
      }
    }

    this.geometryBounds = {
      hayRects,
      gateRects,
      slantRects,
    };
  }

  getBounds(): { hayRects: Rect[]; gateRects: Rect[]; slantRects: Rect[] } {
    return this.geometryBounds;
  }

  getActiveGateDoorRects(): Rect[] {
    return this.activeGateDoorRects;
  }

  getDoorRectById(id: string): Rect | null {
    const managed = this.surfaces.find((surface) => surface.definition.kind === 'brick-gate' && surface.definition.id === id);
    if (!managed || managed.definition.kind !== 'brick-gate' || !managed.gateState) {
      return null;
    }

    const { doorRect } = managed.gateState;
    return doorRect.height > 0 ? { ...doorRect } : null;
  }

  getGateDoorSurfaces(): GateDoorSurface[] {
    return this.gateDoorSurfaces;
  }

  getGateCapSurfaces(): GateDoorSurface[] {
    return this.gateCapSurfaces;
  }

  private computeRotatedHayCollider(def: HayPlatformDefinition): SlantGeometry | undefined {
    if (!def.rotationDeg || !def.pivot) {
      return undefined;
    }

    const rect = def.collisionRect ?? def.rect;
    const angleRad = (def.rotationDeg * Math.PI) / 180;
    const sin = Math.sin(angleRad);
    const cos = Math.cos(angleRad);

    const corners: Vec2[] = [
      { x: rect.x, y: rect.y },
      { x: rect.x + rect.width, y: rect.y },
      { x: rect.x + rect.width, y: rect.y + rect.height },
      { x: rect.x, y: rect.y + rect.height },
    ].map((corner) => {
      const translatedX = corner.x - def.pivot!.x;
      const translatedY = corner.y - def.pivot!.y;
      const rotatedX = translatedX * cos - translatedY * sin + def.pivot!.x;
      const rotatedY = translatedX * sin + translatedY * cos + def.pivot!.y;
      return { x: rotatedX, y: rotatedY } satisfies Vec2;
    });

    const sortedByY = [...corners].sort((a, b) => a.y - b.y);
    const tip = def.rotationDeg > 0 ? sortedByY[sortedByY.length - 1] : sortedByY[0];
    const baseCandidates = corners.filter((corner) => corner !== tip);
    baseCandidates.sort((a, b) => a.y - b.y);

    const baseLeft = def.rotationDeg > 0 ? baseCandidates[0] : baseCandidates[baseCandidates.length - 2];
    const baseRight = def.rotationDeg > 0 ? baseCandidates[1] : baseCandidates[baseCandidates.length - 1];

    const start = { x: baseLeft.x, y: baseLeft.y } satisfies Vec2;
    const end = { x: baseRight.x, y: baseRight.y } satisfies Vec2;
    const normal = this.computeSlopeNormal(start, tip);

    const minX = Math.min(...corners.map((c) => c.x));
    const maxX = Math.max(...corners.map((c) => c.x));
    const minY = Math.min(...corners.map((c) => c.y));
    const maxY = Math.max(...corners.map((c) => c.y));

    const bounds: Rect = {
      x: minX,
      y: minY,
      width: maxX - minX,
      height: maxY - minY,
    } satisfies Rect;

    let signedArea = 0;
    for (let i = 0; i < corners.length; i += 1) {
      const current = corners[i];
      const next = corners[(i + 1) % corners.length];
      signedArea += current.x * next.y - next.x * current.y;
    }
    const orientation: 1 | -1 = signedArea >= 0 ? 1 : -1;

    return {
      start,
      end,
      normal,
      polygon: [start, end, tip],
      bounds,
      vertices: corners,
      orientation,
    } satisfies SlantGeometry;
  }

  private computeBounds(vertices: Vec2[]): Rect {
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const vertex of vertices) {
      if (vertex.x < minX) minX = vertex.x;
      if (vertex.x > maxX) maxX = vertex.x;
      if (vertex.y < minY) minY = vertex.y;
      if (vertex.y > maxY) maxY = vertex.y;
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY } satisfies Rect;
  }
}
