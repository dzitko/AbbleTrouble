import { ARENA, HARPOON_CONFIG } from '../constants';

export interface HarpoonSegment {
  x: number;
  yTop: number;
  yBottom: number;
}

export interface HarpoonCollisionResult {
  hit: boolean;
  point?: { x: number; y: number };
}

interface Harpoon {
  id: number;
  anchorX: number;
  length: number;
  lifetime: number;
  active: boolean;
}

export class HarpoonSystem {
  private nextId = 1;
  private harpoons: Harpoon[] = [];

  trySpawn(anchorX: number): boolean {
    const activeCount = this.harpoons.filter((h) => h.active).length;
    if (activeCount >= HARPOON_CONFIG.maxConcurrent) {
      return false;
    }

    const harpoon: Harpoon = {
      id: this.nextId++,
      anchorX,
      length: 0,
      lifetime: 0,
      active: true,
    };

    this.harpoons.push(harpoon);
    return true;
  }

  update(dt: number, collisionCallback: (segment: HarpoonSegment) => HarpoonCollisionResult | boolean): void {
    const ceiling = ARENA.ceiling;
    const floor = ARENA.floor;

    for (const harpoon of this.harpoons) {
      if (!harpoon.active) continue;

      const maxLength = floor - ceiling;
      harpoon.length = Math.min(
        maxLength,
        harpoon.length + HARPOON_CONFIG.growthSpeed * dt,
      );
      harpoon.lifetime += dt;

      const segment = this.getSegment(harpoon);
      const result = collisionCallback(segment);
      if (typeof result === 'boolean') {
        if (result) {
          harpoon.active = false;
          continue;
        }
      } else if (result.hit) {
        harpoon.active = false;
        continue;
      }

      if (harpoon.lifetime >= HARPOON_CONFIG.maxDuration) {
        harpoon.active = false;
      }
    }

    this.harpoons = this.harpoons.filter((harpoon) => harpoon.active);
  }

  render(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    for (const harpoon of this.harpoons) {
      const segment = this.getSegment(harpoon);
      const { x, yTop, yBottom } = segment;

      ctx.strokeStyle = '#c9cdd3';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';

      ctx.beginPath();
      ctx.moveTo(x, yBottom);
      ctx.lineTo(x, yTop + 8);
      ctx.stroke();

      const headHeight = 12;
      const headWidth = 18;

      ctx.fillStyle = '#949aa4';
      ctx.beginPath();
      ctx.moveTo(x, yTop - headHeight);
      ctx.lineTo(x - headWidth * 0.3, yTop + 3);
      ctx.lineTo(x + headWidth * 0.3, yTop + 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#bcc2cb';
      ctx.beginPath();
      ctx.moveTo(x, yTop + 4);
      ctx.lineTo(x - headWidth * 0.18, yTop + headHeight * 0.65);
      ctx.lineTo(x + headWidth * 0.18, yTop + headHeight * 0.65);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#7b828b';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x, yBottom);
      ctx.lineTo(x, yTop + 8);
      ctx.stroke();

      ctx.strokeStyle = '#dde1e8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x - headWidth * 0.3, yTop + 3);
      ctx.lineTo(x, yTop - headHeight);
      ctx.lineTo(x + headWidth * 0.3, yTop + 3);
      ctx.stroke();

      ctx.strokeStyle = '#a9b0ba';
      ctx.beginPath();
      ctx.moveTo(x - headWidth * 0.18, yTop + headHeight * 0.65);
      ctx.lineTo(x + headWidth * 0.18, yTop + headHeight * 0.65);
      ctx.stroke();
    }

    ctx.restore();
  }

  clear(): void {
    this.harpoons = [];
  }

  getAll(): HarpoonSegment[] {
    return this.harpoons.map((harpoon) => this.getSegment(harpoon));
  }

  private getSegment(harpoon: Harpoon): HarpoonSegment {
    const bottom = ARENA.floor;
    const top = bottom - harpoon.length;
    return {
      x: harpoon.anchorX,
      yTop: top,
      yBottom: bottom,
    };
  }
}
