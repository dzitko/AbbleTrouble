import {
  ARENA,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  HARPOON_CONFIG,
  POINTS_LEVEL_CLEAR,
  POINTS_PER_POP,
  POINTS_PER_REMAINING_SECOND,
  POWER_UP_DROP_RATE,
  POWER_UP_DURATION,
  POWER_UP_WARN_THRESHOLD,
  SIMULATION_STEP,
  TIMER_WARNING_THRESHOLD,
} from '../constants';
import type { BubbleSize } from '../constants';
import { FixedStepLoop } from '../utils/loop';
import { clamp } from '../utils/math';
import { HarpoonSystem, type HarpoonSegment } from './harpoon-system';
import { PlayerSystem } from './player-system';
import { BubbleSystem } from './bubble-system';
import type { BubblePopEvent } from './bubble-system';
import type { GameAssets } from '../assets';
import {
  getStats,
  getTootCount,
  getTotalTootCount,
  incrementTootCount,
  recordRun,
  recordHardcoreClear,
  hasHardcoreClear,
  getCheckpoint,
  saveCheckpoint,
  initializeStorage,
} from '../utils/storage';
import { getLevelCount, getLevelDefinition } from '../levels';
import type { LevelDefinition } from '../levels';
import { LevelGeometry } from '../levels/geometry';
import type { CollisionSurface } from '../levels/geometry';

type GamePhase = 'menu' | 'countdown' | 'playing' | 'won' | 'lost' | 'checkpoint';
type PauseState = 'running' | 'paused';

interface OverlayButton {
  id: 'checkpoint-save' | 'checkpoint-ignore' | 'restart-checkpoint' | 'menu';
  label: string;
  disabled?: boolean;
}

interface MenuButton {
  id: 'new-game' | 'hardcore' | 'checkpoint';
  label: string;
  disabled?: boolean;
}

interface WinButton {
  id: 'next' | 'menu';
  label: string;
}

interface LevelScoreBreakdown {
  popCount: number;
  popPoints: number;
  levelBonus: number;
  timeBonus: number;
  total: number;
}

type PowerupType = 'barbed' | 'electric' | 'shield' | 'heart' | 'clock';

interface DroppedPowerup {
  id: number;
  type: PowerupType;
  x: number;
  y: number;
  life: number;
}

interface BarbedWire {
  id: number;
  x: number;
  yTop: number;
  yBottom: number;
  hitsRemaining: number;
  growing: boolean;
}

interface LightningBarrier {
  y: number;
  remaining: number;
  duration: number;
}

interface NiceEffect {
  x: number;
  y: number;
  timer: number;
}

interface LevelBackgroundConfig {
  linear: {
    start: [number, number];
    end: [number, number];
    colors: Array<{ offset: number; color: string }>;
  };
  radials: Array<{
    center: [number, number];
    innerRadius: number;
    outerRadius: number;
    colors: Array<{ offset: number; color: string }>;
    alpha?: number;
  }>;
}

const LEVEL_BACKGROUND_CONFIGS: LevelBackgroundConfig[] = [
  {
    linear: {
      start: [0.08, 0.12],
      end: [0.92, 0.88],
      colors: [
        { offset: 0, color: '#ff1e56' },
        { offset: 0.4, color: '#ffac41' },
        { offset: 0.75, color: '#28c76f' },
        { offset: 1, color: '#845ec2' },
      ],
    },
    radials: [
      {
        center: [0.22, 0.32],
        innerRadius: 0,
        outerRadius: 0.55,
        colors: [
          { offset: 0, color: 'rgba(255, 87, 51, 0.85)' },
          { offset: 0.6, color: 'rgba(255, 172, 65, 0.6)' },
          { offset: 1, color: 'rgba(255, 172, 65, 0)' },
        ],
        alpha: 0.85,
      },
      {
        center: [0.72, 0.68],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(40, 199, 111, 0.8)' },
          { offset: 0.55, color: 'rgba(132, 94, 194, 0.5)' },
          { offset: 1, color: 'rgba(132, 94, 194, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.48, 0.5],
        innerRadius: 0,
        outerRadius: 0.42,
        colors: [
          { offset: 0, color: 'rgba(255, 111, 97, 0.75)' },
          { offset: 0.7, color: 'rgba(255, 67, 101, 0.45)' },
          { offset: 1, color: 'rgba(255, 67, 101, 0)' },
        ],
        alpha: 0.78,
      },
    ],
  },
  {
    linear: {
      start: [0.12, 0.85],
      end: [0.88, 0.15],
      colors: [
        { offset: 0, color: '#00bcd4' },
        { offset: 0.35, color: '#2196f3' },
        { offset: 0.7, color: '#673ab7' },
        { offset: 1, color: '#ff4081' },
      ],
    },
    radials: [
      {
        center: [0.3, 0.24],
        innerRadius: 0,
        outerRadius: 0.5,
        colors: [
          { offset: 0, color: 'rgba(0, 188, 212, 0.85)' },
          { offset: 0.6, color: 'rgba(33, 150, 243, 0.5)' },
          { offset: 1, color: 'rgba(33, 150, 243, 0)' },
        ],
        alpha: 0.8,
      },
      {
        center: [0.8, 0.65],
        innerRadius: 0,
        outerRadius: 0.56,
        colors: [
          { offset: 0, color: 'rgba(103, 58, 183, 0.82)' },
          { offset: 0.55, color: 'rgba(255, 64, 129, 0.5)' },
          { offset: 1, color: 'rgba(255, 64, 129, 0)' },
        ],
        alpha: 0.8,
      },
      {
        center: [0.52, 0.48],
        innerRadius: 0,
        outerRadius: 0.38,
        colors: [
          { offset: 0, color: 'rgba(0, 243, 255, 0.75)' },
          { offset: 0.65, color: 'rgba(103, 58, 183, 0.45)' },
          { offset: 1, color: 'rgba(103, 58, 183, 0)' },
        ],
        alpha: 0.76,
      },
    ],
  },
  {
    linear: {
      start: [0.15, 0.05],
      end: [0.85, 0.95],
      colors: [
        { offset: 0, color: '#ff6f61' },
        { offset: 0.3, color: '#ffa600' },
        { offset: 0.6, color: '#ffd166' },
        { offset: 1, color: '#06d6a0' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.34],
        innerRadius: 0,
        outerRadius: 0.5,
        colors: [
          { offset: 0, color: 'rgba(255, 111, 97, 0.82)' },
          { offset: 0.6, color: 'rgba(255, 166, 0, 0.55)' },
          { offset: 1, color: 'rgba(255, 166, 0, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.74, 0.7],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(255, 209, 102, 0.78)' },
          { offset: 0.6, color: 'rgba(6, 214, 160, 0.5)' },
          { offset: 1, color: 'rgba(6, 214, 160, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.48, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 143, 0, 0.7)' },
          { offset: 0.65, color: 'rgba(255, 111, 97, 0.45)' },
          { offset: 1, color: 'rgba(255, 111, 97, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.05, 0.28],
      end: [0.95, 0.72],
      colors: [
        { offset: 0, color: '#f72585' },
        { offset: 0.3, color: '#7209b7' },
        { offset: 0.6, color: '#3f37c9' },
        { offset: 1, color: '#4895ef' },
      ],
    },
    radials: [
      {
        center: [0.22, 0.3],
        innerRadius: 0,
        outerRadius: 0.53,
        colors: [
          { offset: 0, color: 'rgba(247, 37, 133, 0.8)' },
          { offset: 0.6, color: 'rgba(114, 9, 183, 0.5)' },
          { offset: 1, color: 'rgba(114, 9, 183, 0)' },
        ],
        alpha: 0.8,
      },
      {
        center: [0.78, 0.66],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(63, 55, 201, 0.8)' },
          { offset: 0.55, color: 'rgba(72, 149, 239, 0.5)' },
          { offset: 1, color: 'rgba(72, 149, 239, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(140, 71, 255, 0.7)' },
          { offset: 0.65, color: 'rgba(247, 37, 133, 0.45)' },
          { offset: 1, color: 'rgba(247, 37, 133, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.12, 0.18],
      end: [0.88, 0.82],
      colors: [
        { offset: 0, color: '#ff9f1c' },
        { offset: 0.3, color: '#ff3c38' },
        { offset: 0.6, color: '#6c5ce7' },
        { offset: 1, color: '#00b894' },
      ],
    },
    radials: [
      {
        center: [0.24, 0.32],
        innerRadius: 0,
        outerRadius: 0.5,
        colors: [
          { offset: 0, color: 'rgba(255, 159, 28, 0.82)' },
          { offset: 0.55, color: 'rgba(255, 60, 56, 0.55)' },
          { offset: 1, color: 'rgba(255, 60, 56, 0)' },
        ],
        alpha: 0.8,
      },
      {
        center: [0.78, 0.68],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(108, 92, 231, 0.8)' },
          { offset: 0.55, color: 'rgba(0, 184, 148, 0.55)' },
          { offset: 1, color: 'rgba(0, 184, 148, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.52, 0.48],
        innerRadius: 0,
        outerRadius: 0.42,
        colors: [
          { offset: 0, color: 'rgba(255, 92, 87, 0.72)' },
          { offset: 0.65, color: 'rgba(108, 92, 231, 0.45)' },
          { offset: 1, color: 'rgba(108, 92, 231, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.08, 0.22],
      end: [0.92, 0.78],
      colors: [
        { offset: 0, color: '#ff6b6b' },
        { offset: 0.3, color: '#f06595' },
        { offset: 0.6, color: '#cc5de8' },
        { offset: 1, color: '#845ef7' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.3],
        innerRadius: 0,
        outerRadius: 0.5,
        colors: [
          { offset: 0, color: 'rgba(255, 107, 107, 0.8)' },
          { offset: 0.6, color: 'rgba(240, 101, 149, 0.55)' },
          { offset: 1, color: 'rgba(240, 101, 149, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.75, 0.68],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(204, 93, 232, 0.8)' },
          { offset: 0.6, color: 'rgba(132, 94, 247, 0.5)' },
          { offset: 1, color: 'rgba(132, 94, 247, 0)' },
        ],
        alpha: 0.8,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 135, 135, 0.7)' },
          { offset: 0.65, color: 'rgba(192, 90, 237, 0.45)' },
          { offset: 1, color: 'rgba(192, 90, 237, 0)' },
        ],
        alpha: 0.75,
      },
    ],
  },
  {
    linear: {
      start: [0.1, 0.16],
      end: [0.9, 0.84],
      colors: [
        { offset: 0, color: '#00f5d4' },
        { offset: 0.3, color: '#00bbf9' },
        { offset: 0.6, color: '#4361ee' },
        { offset: 1, color: '#f72585' },
      ],
    },
    radials: [
      {
        center: [0.24, 0.34],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(0, 245, 212, 0.82)' },
          { offset: 0.6, color: 'rgba(0, 187, 249, 0.55)' },
          { offset: 1, color: 'rgba(0, 187, 249, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.76, 0.68],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(67, 97, 238, 0.78)' },
          { offset: 0.55, color: 'rgba(247, 37, 133, 0.5)' },
          { offset: 1, color: 'rgba(247, 37, 133, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(8, 217, 214, 0.7)' },
          { offset: 0.7, color: 'rgba(67, 97, 238, 0.45)' },
          { offset: 1, color: 'rgba(67, 97, 238, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.06, 0.24],
      end: [0.94, 0.76],
      colors: [
        { offset: 0, color: '#ff5403' },
        { offset: 0.3, color: '#ff8a3d' },
        { offset: 0.6, color: '#ffc53a' },
        { offset: 1, color: '#00c896' },
      ],
    },
    radials: [
      {
        center: [0.28, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 84, 3, 0.82)' },
          { offset: 0.6, color: 'rgba(255, 138, 61, 0.55)' },
          { offset: 1, color: 'rgba(255, 138, 61, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.72, 0.66],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(255, 197, 58, 0.78)' },
          { offset: 0.55, color: 'rgba(0, 200, 150, 0.5)' },
          { offset: 1, color: 'rgba(0, 200, 150, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 108, 47, 0.7)' },
          { offset: 0.7, color: 'rgba(0, 200, 150, 0.45)' },
          { offset: 1, color: 'rgba(0, 200, 150, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.1, 0.18],
      end: [0.9, 0.82],
      colors: [
        { offset: 0, color: '#ff5f45' },
        { offset: 0.3, color: '#8c1eff' },
        { offset: 0.6, color: '#00bbf0' },
        { offset: 1, color: '#ffd066' },
      ],
    },
    radials: [
      {
        center: [0.24, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 95, 69, 0.82)' },
          { offset: 0.6, color: 'rgba(140, 30, 255, 0.55)' },
          { offset: 1, color: 'rgba(140, 30, 255, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.78, 0.66],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(0, 187, 240, 0.78)' },
          { offset: 0.55, color: 'rgba(255, 208, 102, 0.5)' },
          { offset: 1, color: 'rgba(255, 208, 102, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 95, 69, 0.7)' },
          { offset: 0.7, color: 'rgba(0, 187, 240, 0.45)' },
          { offset: 1, color: 'rgba(0, 187, 240, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.07, 0.82],
      end: [0.93, 0.18],
      colors: [
        { offset: 0, color: '#ff006e' },
        { offset: 0.3, color: '#fb5607' },
        { offset: 0.6, color: '#ffbe0b' },
        { offset: 1, color: '#8338ec' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.3],
        innerRadius: 0,
        outerRadius: 0.53,
        colors: [
          { offset: 0, color: 'rgba(255, 0, 110, 0.82)' },
          { offset: 0.6, color: 'rgba(251, 86, 7, 0.55)' },
          { offset: 1, color: 'rgba(251, 86, 7, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.74, 0.7],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(255, 190, 11, 0.78)' },
          { offset: 0.55, color: 'rgba(131, 56, 236, 0.5)' },
          { offset: 1, color: 'rgba(131, 56, 236, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 0, 110, 0.7)' },
          { offset: 0.7, color: 'rgba(255, 190, 11, 0.45)' },
          { offset: 1, color: 'rgba(255, 190, 11, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.08, 0.2],
      end: [0.92, 0.8],
      colors: [
        { offset: 0, color: '#009ffd' },
        { offset: 0.25, color: '#2a2a72' },
        { offset: 0.6, color: '#8c1bab' },
        { offset: 1, color: '#f95794' },
      ],
    },
    radials: [
      {
        center: [0.24, 0.32],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(0, 159, 253, 0.82)' },
          { offset: 0.6, color: 'rgba(42, 42, 114, 0.55)' },
          { offset: 1, color: 'rgba(42, 42, 114, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.76, 0.68],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(140, 27, 171, 0.78)' },
          { offset: 0.55, color: 'rgba(249, 87, 148, 0.5)' },
          { offset: 1, color: 'rgba(249, 87, 148, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(0, 159, 253, 0.7)' },
          { offset: 0.7, color: 'rgba(140, 27, 171, 0.45)' },
          { offset: 1, color: 'rgba(140, 27, 171, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.12, 0.16],
      end: [0.88, 0.84],
      colors: [
        { offset: 0, color: '#06beb6' },
        { offset: 0.3, color: '#48b1bf' },
        { offset: 0.6, color: '#f24645' },
        { offset: 1, color: '#eb3349' },
      ],
    },
    radials: [
      {
        center: [0.28, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(6, 190, 182, 0.82)' },
          { offset: 0.6, color: 'rgba(72, 177, 191, 0.55)' },
          { offset: 1, color: 'rgba(72, 177, 191, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.74, 0.66],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(242, 70, 69, 0.78)' },
          { offset: 0.55, color: 'rgba(235, 51, 73, 0.5)' },
          { offset: 1, color: 'rgba(235, 51, 73, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(6, 190, 182, 0.7)' },
          { offset: 0.7, color: 'rgba(242, 70, 69, 0.45)' },
          { offset: 1, color: 'rgba(242, 70, 69, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.14, 0.18],
      end: [0.86, 0.82],
      colors: [
        { offset: 0, color: '#f000ff' },
        { offset: 0.3, color: '#be0aff' },
        { offset: 0.6, color: '#3a0ca3' },
        { offset: 1, color: '#4361ee' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.34],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(240, 0, 255, 0.82)' },
          { offset: 0.6, color: 'rgba(190, 10, 255, 0.55)' },
          { offset: 1, color: 'rgba(190, 10, 255, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.76, 0.66],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(58, 12, 163, 0.78)' },
          { offset: 0.55, color: 'rgba(67, 97, 238, 0.5)' },
          { offset: 1, color: 'rgba(67, 97, 238, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(190, 10, 255, 0.7)' },
          { offset: 0.7, color: 'rgba(58, 12, 163, 0.45)' },
          { offset: 1, color: 'rgba(58, 12, 163, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.1, 0.2],
      end: [0.9, 0.8],
      colors: [
        { offset: 0, color: '#00c6fb' },
        { offset: 0.3, color: '#005bea' },
        { offset: 0.6, color: '#ff2d55' },
        { offset: 1, color: '#ff9a76' },
      ],
    },
    radials: [
      {
        center: [0.28, 0.34],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(0, 198, 251, 0.82)' },
          { offset: 0.6, color: 'rgba(0, 91, 234, 0.55)' },
          { offset: 1, color: 'rgba(0, 91, 234, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.72, 0.66],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(255, 45, 85, 0.78)' },
          { offset: 0.55, color: 'rgba(255, 154, 118, 0.5)' },
          { offset: 1, color: 'rgba(255, 154, 118, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(0, 198, 251, 0.7)' },
          { offset: 0.7, color: 'rgba(255, 45, 85, 0.45)' },
          { offset: 1, color: 'rgba(255, 45, 85, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.1, 0.24],
      end: [0.9, 0.76],
      colors: [
        { offset: 0, color: '#ff4d4d' },
        { offset: 0.3, color: '#ff9933' },
        { offset: 0.6, color: '#ffd633' },
        { offset: 1, color: '#66ff99' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.32],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 77, 77, 0.82)' },
          { offset: 0.6, color: 'rgba(255, 153, 51, 0.55)' },
          { offset: 1, color: 'rgba(255, 153, 51, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.74, 0.66],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(255, 214, 51, 0.78)' },
          { offset: 0.55, color: 'rgba(102, 255, 153, 0.5)' },
          { offset: 1, color: 'rgba(102, 255, 153, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 103, 103, 0.7)' },
          { offset: 0.7, color: 'rgba(255, 214, 51, 0.45)' },
          { offset: 1, color: 'rgba(255, 214, 51, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.08, 0.2],
      end: [0.92, 0.8],
      colors: [
        { offset: 0, color: '#ff3cac' },
        { offset: 0.3, color: '#784ba0' },
        { offset: 0.6, color: '#2b86c5' },
        { offset: 1, color: '#4ade80' },
      ],
    },
    radials: [
      {
        center: [0.24, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 60, 172, 0.82)' },
          { offset: 0.6, color: 'rgba(120, 75, 160, 0.55)' },
          { offset: 1, color: 'rgba(120, 75, 160, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.78, 0.68],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(43, 134, 197, 0.78)' },
          { offset: 0.55, color: 'rgba(74, 222, 128, 0.5)' },
          { offset: 1, color: 'rgba(74, 222, 128, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 60, 172, 0.7)' },
          { offset: 0.7, color: 'rgba(43, 134, 197, 0.45)' },
          { offset: 1, color: 'rgba(43, 134, 197, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.12, 0.18],
      end: [0.88, 0.82],
      colors: [
        { offset: 0, color: '#ff7f50' },
        { offset: 0.3, color: '#ff1493' },
        { offset: 0.6, color: '#9400d3' },
        { offset: 1, color: '#4169e1' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 127, 80, 0.82)' },
          { offset: 0.6, color: 'rgba(255, 20, 147, 0.55)' },
          { offset: 1, color: 'rgba(255, 20, 147, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.74, 0.66],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(148, 0, 211, 0.78)' },
          { offset: 0.55, color: 'rgba(65, 105, 225, 0.5)' },
          { offset: 1, color: 'rgba(65, 105, 225, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 20, 147, 0.7)' },
          { offset: 0.7, color: 'rgba(148, 0, 211, 0.45)' },
          { offset: 1, color: 'rgba(148, 0, 211, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.1, 0.22],
      end: [0.9, 0.78],
      colors: [
        { offset: 0, color: '#ffbd39' },
        { offset: 0.3, color: '#ff5227' },
        { offset: 0.6, color: '#d000ff' },
        { offset: 1, color: '#5ce1e6' },
      ],
    },
    radials: [
      {
        center: [0.28, 0.32],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 189, 57, 0.82)' },
          { offset: 0.6, color: 'rgba(255, 82, 39, 0.55)' },
          { offset: 1, color: 'rgba(255, 82, 39, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.72, 0.66],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(208, 0, 255, 0.78)' },
          { offset: 0.55, color: 'rgba(92, 225, 230, 0.5)' },
          { offset: 1, color: 'rgba(92, 225, 230, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 148, 30, 0.7)' },
          { offset: 0.7, color: 'rgba(208, 0, 255, 0.45)' },
          { offset: 1, color: 'rgba(208, 0, 255, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.1, 0.2],
      end: [0.9, 0.8],
      colors: [
        { offset: 0, color: '#ff5d8f' },
        { offset: 0.3, color: '#f765a3' },
        { offset: 0.6, color: '#7b66ff' },
        { offset: 1, color: '#16a085' },
      ],
    },
    radials: [
      {
        center: [0.24, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 93, 143, 0.82)' },
          { offset: 0.6, color: 'rgba(247, 101, 163, 0.55)' },
          { offset: 1, color: 'rgba(247, 101, 163, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.78, 0.68],
        innerRadius: 0,
        outerRadius: 0.57,
        colors: [
          { offset: 0, color: 'rgba(123, 102, 255, 0.78)' },
          { offset: 0.55, color: 'rgba(22, 160, 133, 0.5)' },
          { offset: 1, color: 'rgba(22, 160, 133, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.52],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 93, 143, 0.7)' },
          { offset: 0.7, color: 'rgba(123, 102, 255, 0.45)' },
          { offset: 1, color: 'rgba(123, 102, 255, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
  {
    linear: {
      start: [0.08, 0.82],
      end: [0.92, 0.18],
      colors: [
        { offset: 0, color: '#ff2e63' },
        { offset: 0.3, color: '#08d9d6' },
        { offset: 0.6, color: '#252a34' },
        { offset: 1, color: '#ff9a00' },
      ],
    },
    radials: [
      {
        center: [0.26, 0.3],
        innerRadius: 0,
        outerRadius: 0.52,
        colors: [
          { offset: 0, color: 'rgba(255, 46, 99, 0.82)' },
          { offset: 0.6, color: 'rgba(8, 217, 214, 0.55)' },
          { offset: 1, color: 'rgba(8, 217, 214, 0)' },
        ],
        alpha: 0.82,
      },
      {
        center: [0.72, 0.66],
        innerRadius: 0,
        outerRadius: 0.58,
        colors: [
          { offset: 0, color: 'rgba(37, 42, 52, 0.78)' },
          { offset: 0.55, color: 'rgba(255, 154, 0, 0.5)' },
          { offset: 1, color: 'rgba(255, 154, 0, 0)' },
        ],
        alpha: 0.78,
      },
      {
        center: [0.5, 0.5],
        innerRadius: 0,
        outerRadius: 0.4,
        colors: [
          { offset: 0, color: 'rgba(255, 46, 99, 0.7)' },
          { offset: 0.7, color: 'rgba(255, 154, 0, 0.45)' },
          { offset: 1, color: 'rgba(255, 154, 0, 0)' },
        ],
        alpha: 0.74,
      },
    ],
  },
];

export class Game {
  static readonly CANVAS_WIDTH = CANVAS_WIDTH;
  static readonly CANVAS_HEIGHT = CANVAS_HEIGHT;

  private readonly ctx: CanvasRenderingContext2D;
  private readonly canvas: HTMLCanvasElement;
  private readonly loop: FixedStepLoop;
  private readonly player: PlayerSystem;
  private readonly harpoons: HarpoonSystem;
  private readonly bubbles: BubbleSystem;
  private readonly geometry: LevelGeometry;
  private readonly assets: GameAssets;
  private readonly framePattern: CanvasPattern | null;
  private readonly timerBaselineWidth: number;
  private readonly startingLives = 2;
  private readonly maxLives = 5;
  private currentLevel = 1;
  private checkpointLevel: number | null = null;
  private storedCheckpointLevel: number | null = null;
  private checkpointSelectionIndex = 0;
  private checkpointButtonRects: Array<{ x: number; y: number; width: number; height: number }> = [];
  private lives = this.startingLives;
  private invulnerableTimer = 0;
  private pausedForHit = false;
  private levelJustStarted = false;
  private hitAnimationTimer = 0;
  private translucentTimer = 0;
  private score = 0;
  private readonly scoreBox = {
    width: 260,
    height: 52,
  };
  private pauseButtonRect = { x: 0, y: 0, width: 0, height: 0 };
  private pauseState: PauseState = 'running';
  private pauseSelection = 0;
  private readonly powerupSlotCount = 3;
  private readonly powerupSlotOrder: PowerupType[] = ['barbed', 'electric', 'shield'];
  private activePowerups: (PowerupType | null)[] = Array.from({ length: this.powerupSlotCount }, () => null);
  private readonly availablePowerups: PowerupType[] = ['barbed', 'electric', 'shield', 'heart', 'clock'];
  private readonly powerupFallSpeed = 220;
  private barbedWires: BarbedWire[] = [];
  private lightningBarrier: LightningBarrier | null = null;
  private shieldState: { radius: number; remaining: number; hits: number } | null = null;
  private niceEffects: NiceEffect[] = [];
  private readonly pauseButtons = [
    { id: 'resume', label: 'Resume' },
    { id: 'menu', label: 'Main Menu' },
  ];
  private readonly winButtons: WinButton[] = [
    { id: 'next', label: 'Next Level' },
    { id: 'menu', label: 'Main Menu' },
  ];
  private readonly checkpointButtons: OverlayButton[] = [
    { id: 'checkpoint-save', label: 'Save Progress' },
    { id: 'checkpoint-ignore', label: 'Ignore' },
  ];
  private droppedPowerups: DroppedPowerup[] = [];
  private nextPowerupId = 1;
  private clockFlashTimer = 0;

  private running = false;
  private phase: GamePhase = 'menu';
  private finalCelebration = false;
  private hardcoreMode = false;
  private hardcoreCleared = false;
  private ouchTimer = 0;
  private lossButtons: OverlayButton[] = [
    { id: 'restart-checkpoint', label: 'Restart from Checkpoint' },
    { id: 'menu', label: 'Main Menu' },
  ];
  private lossSelectionIndex = 0;
  private winSelectionIndex = 0;
  private menuButtons: MenuButton[] = [
    { id: 'new-game', label: 'New Game' },
    { id: 'hardcore', label: 'Hardcore Mode' },
  ];
  private menuSelectionIndex = 0;
  private winButtonRects: Array<{ x: number; y: number; width: number; height: number }> = [];
  private finalCelebrationButtonRect: { x: number; y: number; width: number; height: number } | null = null;
  private countdownTimer = 0;
  private countdownValue = 3;
  private levelTimeRemaining = 20;
  private timerFlashAccumulator = 0;
  private lastLevelBreakdown: LevelScoreBreakdown = {
    popCount: 0,
    popPoints: 0,
    levelBonus: 0,
    timeBonus: 0,
    total: 0,
  };
  private pendingNextLevel: number | null = null;
  private pendingCheckpointLevel: number | null = null;

  constructor(canvas: HTMLCanvasElement, assets: GameAssets) {
    initializeStorage();
    this.hardcoreCleared = hasHardcoreClear();

    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Unable to create canvas context');
    }
    this.canvas = canvas;
    this.ctx = context;
    this.assets = assets;

    this.refreshCheckpointState();
    if (this.checkpointLevel !== null) {
      this.currentLevel = this.checkpointLevel;
    }

    const levelDef = getLevelDefinition(this.currentLevel);
    this.geometry = new LevelGeometry(levelDef.surfaces, this.ctx, levelDef.movingPlatforms ?? []);
    this.player = new PlayerSystem(assets.player, () => this.getPlayerCollisionSurfaces());
    this.harpoons = new HarpoonSystem();
    const timed =
      levelDef.timedSpawns?.map((spawn) => ({
        time: spawn.time,
        config: {
          size: spawn.size,
          x: spawn.x,
          y: spawn.y ?? 0.32,
          direction: spawn.direction,
          speedScale: spawn.speedScale,
        },
      })) ?? [];
    this.bubbles = new BubbleSystem(this.geometry, levelDef.initialBubbles, timed);

    this.loop = new FixedStepLoop(
      {
        update: this.update,
        render: this.render,
      },
      SIMULATION_STEP,
    );

    this.configureContext();
    this.framePattern = this.createFramePattern();

    this.ctx.save();
    this.ctx.font = '40px "Baloo 2", "Fredoka One", cursive';
    this.timerBaselineWidth = this.ctx.measureText('00:00').width;
    this.ctx.restore();

    canvas.addEventListener('click', this.handleClick);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.loop.start();
  }

  stop(): void {
    if (!this.running) return;
    this.running = false;
    this.loop.stop();
  }

  private configureContext(): void {
    this.ctx.imageSmoothingEnabled = false;
  }

  private readonly update = (dt: number) => {
    if (this.pauseState === 'paused' && this.phase === 'playing') {
      this.timerFlashAccumulator += dt;
      return;
    }

    if (this.phase === 'lost') {
      this.ouchTimer = Math.max(0, this.ouchTimer - dt);
      return;
    }

    if (this.phase === 'checkpoint') {
      return;
    }

    if (this.phase === 'menu') {
      return;
    }

    if (this.finalCelebration) {
      return;
    }

    if (this.clockFlashTimer > 0) {
      this.clockFlashTimer = Math.max(0, this.clockFlashTimer - dt);
    }

    const wasInvulnerable = this.invulnerableTimer > 0;
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer = Math.max(0, this.invulnerableTimer - dt);
    }
    if (this.hitAnimationTimer > 0) {
      this.hitAnimationTimer = Math.max(0, this.hitAnimationTimer - dt);
    }
    if (this.translucentTimer > 0) {
      this.translucentTimer = Math.max(0, this.translucentTimer - dt);
    }

    const justFinishedHitAnim = this.pausedForHit && this.hitAnimationTimer === 0;
    if (justFinishedHitAnim) {
      this.pausedForHit = false;
      this.translucentTimer = 2;
      this.player.recoverFromHit();
    }

    if (!justFinishedHitAnim && wasInvulnerable && this.invulnerableTimer === 0) {
      this.player.recoverFromHit();
    }

    if (this.phase === 'countdown') {
      this.countdownTimer -= dt;
      if (this.countdownTimer <= 0) {
        this.countdownValue -= 1;
        if (this.countdownValue <= 0) {
          this.phase = 'playing';
          const levelDefinition = getLevelDefinition(this.currentLevel);
          this.levelTimeRemaining = this.computeLevelTime(levelDefinition);
          this.timerFlashAccumulator = 0;
          this.levelJustStarted = true;
        } else {
          this.countdownTimer = 1;
        }
      }
      return;
    }

    if (!this.pausedForHit && !this.levelJustStarted && this.pauseState === 'running') {
      this.levelTimeRemaining = Math.max(0, this.levelTimeRemaining - dt);
      if (this.levelTimeRemaining === 0 && this.phase === 'playing') {
        this.handlePlayerHit();
      }
    }

    if (this.levelJustStarted) {
      this.levelJustStarted = false;
    }

    this.timerFlashAccumulator += dt;
    this.updateDroppedPowerups(dt);
    this.updateBarbedWires(dt);
    this.updateLightningBarrier(dt);
    this.updateShield(dt);
    this.updateNiceEffects(dt);
    this.geometry.update(dt);

    const { fired } = this.player.update(dt);

    if (this.phase === 'playing') {
      if (this.pauseState === 'paused') {
        return;
      }

      const canProcess = !this.pausedForHit;
      this.bubbles.update(dt);

      if (canProcess && fired) {
        this.harpoons.trySpawn(this.player.getHarpoonAnchorX());
      }

      this.harpoons.update(dt, (segment) => {
        const hit = this.bubbles.handleHarpoonCollision(segment);
        if (hit && canProcess) {
          this.score += POINTS_PER_POP;
          this.lastLevelBreakdown.popCount += 1;
          this.lastLevelBreakdown.popPoints += POINTS_PER_POP;
        }
        return hit && canProcess;
      });

      if (canProcess) {
        const events = this.bubbles.consumePopEvents();
        if (events.length > 0) {
          this.handlePowerupDrops(events.filter((e) => e.cause === 'harpoon'));
          this.handleShieldHits(events.filter((e) => e.cause === 'shield'));
          events
            .filter((event) => event.cause === 'ceiling')
            .forEach((event) => this.spawnBubblePopEffect(event.x, event.y));
        }
      }

      if (canProcess) {
        const shieldActive = this.shieldState !== null;
        if (!shieldActive) {
          this.bubbles.resolvePlayerCollisions(this.player, () => this.handlePlayerHit());
        }

        if (!this.bubbles.hasRemainingBubbles()) {
          this.lastLevelBreakdown.levelBonus = POINTS_LEVEL_CLEAR;

          this.lastLevelBreakdown.timeBonus = Math.floor(this.levelTimeRemaining) * POINTS_PER_REMAINING_SECOND;

          const levelGain =
            this.lastLevelBreakdown.popPoints +
            this.lastLevelBreakdown.levelBonus +
            this.lastLevelBreakdown.timeBonus;
          this.score += this.lastLevelBreakdown.levelBonus;
          this.score += this.lastLevelBreakdown.timeBonus;
          this.lastLevelBreakdown.total = levelGain;
          this.player.celebrateWin();
          this.clearActivePowerupEffects();
          recordRun(this.currentLevel, this.score);
          if (this.currentLevel >= getLevelCount()) {
            if (this.hardcoreMode) {
              this.hardcoreCleared = true;
              recordHardcoreClear();
            }
            this.triggerFinalCelebration();
          } else {
            this.preparePostLevelSequence();
          }
        }
      }
    }
  };

  private readonly render = (_alpha: number) => {
    this.ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    this.drawBackground();

    if (this.phase !== 'menu') {
      if (this.phase === 'lost' || this.pausedForHit || this.pauseState === 'paused') {
        this.ctx.save();
        this.ctx.globalAlpha = 0.2;
        this.bubbles.render(this.ctx);
        this.ctx.restore();
      } else {
        this.bubbles.render(this.ctx);
      }

      this.geometry.render();
      this.renderBarbedWires();
      this.renderLightningBarrier();
    }

    if (this.phase === 'playing' || this.phase === 'won' || this.phase === 'lost' || this.phase === 'countdown' || this.pauseState === 'paused') {
      const showFallen = this.hitAnimationTimer > 0;
      const translucent = this.translucentTimer > 0;
      this.player.render(this.ctx, showFallen, translucent);
      this.harpoons.render(this.ctx);
      this.renderShield();
      this.renderNiceEffects();
    }

    this.renderOverlays();

    if (this.finalCelebration) {
      return;
    }

    if (this.phase === 'playing' || this.phase === 'countdown' || this.phase === 'won' || this.pausedForHit) {
      const showLevelLimit = this.phase === 'countdown' || this.phase === 'won';
      const secondsToShow = showLevelLimit ? this.computeLevelTime(getLevelDefinition(this.currentLevel)) : this.levelTimeRemaining;
      const warning = !showLevelLimit && this.phase === 'playing' && secondsToShow <= TIMER_WARNING_THRESHOLD;
      const flashing = warning ? Math.sin(this.timerFlashAccumulator * 12) > 0 : false;
      this.renderTimerDisplay(secondsToShow, warning, flashing);
    }

    if (this.phase !== 'menu') {
      if (this.hardcoreMode) {
        this.renderHardcoreBadge();
      }
      this.renderLives();
      this.renderLevelBadge();
      this.renderScore();
      this.renderPowerupSlots();
      if (this.phase !== 'won') {
        this.renderPauseButton();
      }
      this.renderDroppedPowerups();
    }
  };

  private renderOverlays(): void {
    if (this.phase === 'menu') {
      this.renderMainMenu();
    } else if (this.phase === 'checkpoint') {
      this.renderCheckpointOverlay();
    } else if (this.phase === 'countdown') {
      this.renderCountdown();
    } else if (this.pauseState === 'paused') {
      this.renderPauseOverlay();
    } else if (this.phase === 'lost') {
      this.ctx.save();
      this.ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      this.ctx.fillRect(ARENA.left, ARENA.ceiling, ARENA.right - ARENA.left, ARENA.floor - ARENA.ceiling);

      // Repaint the player on top so it stays bright
      this.player.render(this.ctx, false, false);

      this.ctx.fillStyle = '#ffe8a3';
      this.ctx.font = '60px "Baloo 2", "Fredoka One", cursive';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
      this.ctx.lineWidth = 5;

      const cx = (ARENA.left + ARENA.right) / 2;
      const cy = ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * 0.35;
      this.ctx.strokeText('WHOOPS! YOU TOOTED!', cx, cy);
      this.ctx.fillText('WHOOPS! YOU TOOTED!', cx, cy);

      this.ctx.font = '48px "Baloo 2", "Fredoka One", cursive';
      this.ctx.lineWidth = 4;
      const tootY = cy + 72;
      const tootLabel = `TOOT COUNTER: ${getTootCount()}`;
      this.ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      this.ctx.strokeText(tootLabel, cx, tootY);
      this.ctx.fillStyle = '#ff4d6d';
      this.ctx.fillText(tootLabel, cx, tootY);

      this.renderLossButtons(cx, tootY + 80);
      this.ctx.restore();
    } else if (this.phase === 'won') {
      this.renderWinOverlay();
    }

    if (this.finalCelebration) {
      this.renderFinalCelebration();
    }
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    if (this.phase === 'menu') {
      this.handleMenuInput(event);
      return;
    }

    if (this.pauseState === 'paused') {
      switch (event.code) {
        case 'ArrowUp':
        case 'ArrowLeft':
          this.pauseSelection = (this.pauseSelection + this.pauseButtons.length - 1) % this.pauseButtons.length;
          event.preventDefault();
          break;
        case 'ArrowDown':
        case 'ArrowRight':
          this.pauseSelection = (this.pauseSelection + 1) % this.pauseButtons.length;
          event.preventDefault();
          break;
        case 'Enter':
        case 'Space':
          this.handlePauseSelection();
          event.preventDefault();
          break;
        case 'Escape':
        case 'KeyP':
          this.resumeFromPause();
          event.preventDefault();
          break;
        default:
          break;
      }
      return;
    }

    if (this.finalCelebration) {
      switch (event.code) {
        case 'Enter':
        case 'Space':
        case 'Escape':
          this.goToMainMenuFromGame();
          event.preventDefault();
          break;
        default:
          break;
      }
      return;
    }

    if (this.phase === 'won') {
      switch (event.code) {
        case 'ArrowUp':
        case 'ArrowLeft':
          this.winSelectionIndex = (this.winSelectionIndex + this.winButtons.length - 1) % this.winButtons.length;
          event.preventDefault();
          break;
        case 'ArrowDown':
        case 'ArrowRight':
          this.winSelectionIndex = (this.winSelectionIndex + 1) % this.winButtons.length;
          event.preventDefault();
          break;
        case 'Enter':
        case 'Space':
          this.activateWinSelection();
          event.preventDefault();
          break;
        case 'Escape':
          this.goToMainMenuFromGame();
          event.preventDefault();
          break;
        default:
          break;
      }
      return;
    }

    if (this.phase === 'checkpoint') {
      const total = this.checkpointButtons.length;
      if (total === 0) {
        return;
      }
      switch (event.code) {
        case 'ArrowUp':
        case 'ArrowLeft':
          this.checkpointSelectionIndex = (this.checkpointSelectionIndex + total - 1) % total;
          event.preventDefault();
          break;
        case 'ArrowDown':
        case 'ArrowRight':
          this.checkpointSelectionIndex = (this.checkpointSelectionIndex + 1) % total;
          event.preventDefault();
          break;
        case 'Enter':
        case 'Space':
          this.handleCheckpointSelection();
          event.preventDefault();
          break;
        default:
          break;
      }
      return;
    }

    if (event.code === 'KeyP' && this.phase === 'playing') {
      this.togglePause();
      event.preventDefault();
      return;
    }

    if (this.phase === 'playing') {
      switch (event.code) {
        case 'KeyA':
          this.tryActivatePowerup(0);
          event.preventDefault();
          break;
        case 'KeyS':
          this.tryActivatePowerup(1);
          event.preventDefault();
          break;
        case 'KeyD':
          this.tryActivatePowerup(2);
          event.preventDefault();
          break;
        default:
          break;
      }
    }

    if (this.phase !== 'lost') return;

    switch (event.code) {
      case 'ArrowUp':
      case 'ArrowLeft':
        this.lossSelectionIndex = (this.lossSelectionIndex + this.lossButtons.length - 1) % this.lossButtons.length;
        event.preventDefault();
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        this.lossSelectionIndex = (this.lossSelectionIndex + 1) % this.lossButtons.length;
        event.preventDefault();
        break;
      case 'Enter':
      case 'Space':
        this.activateLossSelection();
        event.preventDefault();
        break;
      case 'Escape':
        this.goToMainMenuFromGame();
        event.preventDefault();
        break;
      default:
        break;
    }
  };

  private activateLossSelection(): void {
    const selected = this.lossButtons[this.lossSelectionIndex];
    if (!selected) return;
    if (selected.disabled) return;

    if (selected.id === 'restart-checkpoint') {
      this.beginCountdown({ resetStats: true, useCheckpointLoadout: true, forceCheckpoint: true });
    } else if (selected.id === 'menu') {
      this.goToMainMenuFromGame();
    }
  }

  private drawBackground(): void {
    const ctx = this.ctx;

    if (this.phase === 'menu') {
      const background = this.assets.backgrounds.mainMenu;
      const scale = Math.max(CANVAS_WIDTH / background.width, CANVAS_HEIGHT / background.height);
      const drawWidth = background.width * scale;
      const drawHeight = background.height * scale;
      const offsetX = (CANVAS_WIDTH - drawWidth) / 2;
      const offsetY = (CANVAS_HEIGHT - drawHeight) / 2;

      ctx.drawImage(background, offsetX, offsetY, drawWidth, drawHeight);
      return;
    }

    const arenaWidth = ARENA.right - ARENA.left;
    const arenaHeight = ARENA.floor - ARENA.ceiling;

    ctx.fillStyle = '#151629';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    const config = LEVEL_BACKGROUND_CONFIGS[(this.currentLevel - 1) % LEVEL_BACKGROUND_CONFIGS.length];
    if (config) {
      const startX = ARENA.left + arenaWidth * config.linear.start[0];
      const startY = ARENA.ceiling + arenaHeight * config.linear.start[1];
      const endX = ARENA.left + arenaWidth * config.linear.end[0];
      const endY = ARENA.ceiling + arenaHeight * config.linear.end[1];
      const linearGradient = ctx.createLinearGradient(startX, startY, endX, endY);
      config.linear.colors.forEach(({ offset, color }) => {
        linearGradient.addColorStop(offset, color);
      });
      ctx.fillStyle = linearGradient;
      ctx.fillRect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);

      const maxDim = Math.max(arenaWidth, arenaHeight);
      config.radials.forEach((radial) => {
        const centerX = ARENA.left + arenaWidth * radial.center[0];
        const centerY = ARENA.ceiling + arenaHeight * radial.center[1];
        const innerRadius = radial.innerRadius * maxDim;
        const outerRadius = radial.outerRadius * maxDim;
        const gradient = ctx.createRadialGradient(centerX, centerY, innerRadius, centerX, centerY, outerRadius);
        radial.colors.forEach(({ offset, color }) => {
          gradient.addColorStop(offset, color);
        });
        ctx.save();
        if (radial.alpha !== undefined) {
          ctx.globalAlpha = radial.alpha;
        }
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = gradient;
        ctx.fillRect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);
        ctx.restore();
      });
    } else {
      ctx.fillStyle = '#2d2d4f';
      ctx.fillRect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);
    }

    ctx.globalCompositeOperation = 'source-over';

    const frameFill = this.framePattern ?? '#8c2222';
    ctx.fillStyle = frameFill;
    ctx.fillRect(0, 0, CANVAS_WIDTH, ARENA.ceiling);
    ctx.fillRect(0, ARENA.floor, CANVAS_WIDTH, CANVAS_HEIGHT - ARENA.floor);
    ctx.fillRect(0, ARENA.ceiling, ARENA.left, ARENA.floor - ARENA.ceiling);
    ctx.fillRect(ARENA.right, ARENA.ceiling, CANVAS_WIDTH - ARENA.right, ARENA.floor - ARENA.ceiling);

    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 8;
    ctx.strokeRect(ARENA.left - 4, ARENA.ceiling - 4, arenaWidth + 8, arenaHeight + 8);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);
    ctx.clip();

    const ceilingSpikeWidth = 14;
    const ceilingSpikeHeight = 10;
    ctx.fillStyle = 'rgba(180, 188, 198, 0.8)';
    ctx.strokeStyle = 'rgba(90, 96, 104, 0.7)';
    ctx.lineWidth = 1.2;
    for (let x = ARENA.left; x < ARENA.right; x += ceilingSpikeWidth + 4) {
      ctx.beginPath();
      ctx.moveTo(x, ARENA.ceiling);
      ctx.lineTo(x + ceilingSpikeWidth / 2, ARENA.ceiling + ceilingSpikeHeight);
      ctx.lineTo(x + ceilingSpikeWidth, ARENA.ceiling);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderLossButtons(centerX: number, startY: number): void {
    const buttonWidth = 320;
    const buttonHeight = 78;
    const spacing = 18;
    const lineHeight = 28;

    this.lossButtons.forEach((button, index) => {
      const y = startY + index * (buttonHeight + spacing);
      const isSelected = index === this.lossSelectionIndex;
      const isDisabled = Boolean(button.disabled);
      const isActive = isSelected && !isDisabled;

      this.ctx.save();
      this.ctx.translate(centerX - buttonWidth / 2, y);

      this.ctx.fillStyle = isDisabled ? 'rgba(0,0,0,0.18)' : isActive ? '#ffb703' : 'rgba(0,0,0,0.25)';
      this.ctx.strokeStyle = isDisabled ? 'rgba(255,255,255,0.15)' : isActive ? '#ff9a3c' : 'rgba(255,255,255,0.35)';
      this.ctx.lineWidth = isActive ? 4 : 2;
      this.ctx.beginPath();
      this.ctx.roundRect(0, 0, buttonWidth, buttonHeight, 16);
      this.ctx.fill();
      this.ctx.stroke();

      const label = button.label.toUpperCase();
      const font = '32px "Baloo 2", "Fredoka One", cursive';
      this.ctx.font = font;
      this.ctx.fillStyle = isDisabled ? 'rgba(240,240,240,0.45)' : isActive ? '#2f2a3a' : '#f0f0f0';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';

      const lines = this.wrapText(this.ctx, label, buttonWidth - 48);
      const totalHeight = (lines.length - 1) * lineHeight;
      const baseY = buttonHeight / 2 - totalHeight / 2;

      lines.forEach((line, idx) => {
        this.ctx.fillText(line, buttonWidth / 2, baseY + idx * lineHeight);
      });

      this.ctx.restore();
    });
  }

  private wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';

    for (const word of words) {
      const testLine = current.length > 0 ? `${current} ${word}` : word;
      if (ctx.measureText(testLine).width <= maxWidth) {
        current = testLine;
      } else {
        if (current.length > 0) {
          lines.push(current);
        }
        current = word;
      }
    }

    if (current.length > 0) {
      lines.push(current);
    }

    return lines.length > 0 ? lines : [''];
  }

  private renderMainMenu(): void {
    const stats = getStats();
    const marginX = ARENA.left + 48 + (ARENA.right - ARENA.left) * 0.025;
    const startY = ARENA.ceiling + 120;

    this.ctx.save();
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';

    this.renderBubblyTitleLine('ABBLE', marginX, startY - 42, 64);
    this.renderBubblyTitleLine('TROUBLE', marginX, startY + 42, 64);

    if (this.hardcoreCleared) {
      this.renderMenuHardcoreBadge();
    }

    const statsY = startY + 120;
    this.ctx.fillStyle = '#ffe8a3';
    this.ctx.font = '32px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillText('High Score', marginX, statsY);

    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = '26px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillText(`Highest Level: ${stats.highestLevel}`, marginX, statsY + 40);
    this.ctx.fillText(`High Score: ${stats.highScore.toLocaleString()}`, marginX, statsY + 72);
    this.ctx.fillText(`Total Toots: ${getTotalTootCount()}`, marginX, statsY + 104);

    const buttonsY = statsY + 120 + 15; // settle buttons slightly lower than previous shift
    const newButtons: MenuButton[] = [
      { id: 'new-game', label: 'New Game' },
      { id: 'hardcore', label: 'Hardcore Mode' },
    ];
    const storedCheckpointLevel = this.storedCheckpointLevel ?? this.checkpointLevel;
    if (storedCheckpointLevel !== null) {
      newButtons.push({
        id: 'checkpoint',
        label: `Restart from\nLast Checkpoint\n(Level ${storedCheckpointLevel})`,
        disabled: this.hardcoreMode,
      });
    }
    this.menuButtons = newButtons;
    if (this.menuSelectionIndex >= this.menuButtons.length) {
      this.menuSelectionIndex = Math.max(0, this.menuButtons.length - 1);
    }
    this.renderMenuButtons(this.menuButtons, marginX, buttonsY);
    this.ctx.restore();
  }

  private renderWinOverlay(): void {
    const arenaWidth = ARENA.right - ARENA.left;
    const arenaHeight = ARENA.floor - ARENA.ceiling;
    const centerX = ARENA.left + arenaWidth / 2;
    const topMargin = 100;
    const bottomMargin = 80;

    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);
    this.ctx.clip();

    this.ctx.fillStyle = '#ffe3b3';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    this.ctx.lineWidth = 6;

    let cursorY = ARENA.ceiling + topMargin;

    this.ctx.font = '64px "Baloo 2", "Fredoka One", cursive';
    this.ctx.strokeText('CONGRATULATIONS!', centerX, cursorY);
    this.ctx.fillText('CONGRATULATIONS!', centerX, cursorY);

    cursorY += 72;

    this.ctx.font = '44px "Baloo 2", "Fredoka One", cursive';
    const beatenLevel = this.pendingNextLevel ? this.pendingNextLevel - 1 : this.currentLevel;
    const levelText = `Beaten Level ${beatenLevel}`;
    this.ctx.strokeText(levelText, centerX, cursorY);
    this.ctx.fillText(levelText, centerX, cursorY);

    cursorY += 70;

    this.ctx.font = '32px "Baloo 2", "Fredoka One", cursive';
    const totalText = `Total Score: ${this.score.toLocaleString()} pts`;
    const contributions = [
      `Pops (${this.lastLevelBreakdown.popCount}): +${this.lastLevelBreakdown.popPoints.toLocaleString()}`,
      `Level Bonus: +${this.lastLevelBreakdown.levelBonus.toLocaleString()}`,
      `Time Bonus: +${this.lastLevelBreakdown.timeBonus.toLocaleString()}`,
    ];

    const infoGap = 48;
    const infoBlockHeight = infoGap * 2; // total line + contributions line
    const requiredSpace = cursorY + infoBlockHeight + 32 + this.winButtons.length * 64 + (this.winButtons.length - 1) * 18;
    if (requiredSpace > ARENA.floor - bottomMargin) {
      cursorY -= requiredSpace - (ARENA.floor - bottomMargin);
    }

    this.ctx.strokeText(totalText, centerX, cursorY);
    this.ctx.fillText(totalText, centerX, cursorY);
    cursorY += infoGap * 0.6;

    const dividerWidth = contributions.reduce((acc, text) => acc + this.ctx.measureText(text).width, 0) + (contributions.length - 1) * 60;
    let startX = centerX - dividerWidth / 2;
    const baselineY = cursorY + infoGap * 0.1;

    contributions.forEach((text, index) => {
      this.ctx.strokeText(text, startX + this.ctx.measureText(text).width / 2, baselineY);
      this.ctx.fillText(text, startX + this.ctx.measureText(text).width / 2, baselineY);
      startX += this.ctx.measureText(text).width;
      if (index < contributions.length - 1) {
        startX += 60;
      }
    });

    cursorY += infoGap;

    cursorY += 32; // gap before buttons

    const buttonWidth = 320;
    const buttonHeight = 64;
    const spacing = 18;
    const totalButtonHeight = this.winButtons.length * buttonHeight + (this.winButtons.length - 1) * spacing;
    const maxStartY = ARENA.floor - bottomMargin - totalButtonHeight;
    const buttonStartY = Math.min(cursorY, maxStartY);

    this.winButtonRects = [];

    this.winButtons.forEach((button, index) => {
      const y = buttonStartY + index * (buttonHeight + spacing);
      const isSelected = index === this.winSelectionIndex;

      const rect = {
        x: centerX - buttonWidth / 2,
        y,
        width: buttonWidth,
        height: buttonHeight,
      };
      this.winButtonRects.push(rect);

      this.ctx.save();
      this.ctx.translate(rect.x, rect.y);
      this.ctx.fillStyle = isSelected ? '#ffb703' : 'rgba(0,0,0,0.32)';
      this.ctx.strokeStyle = isSelected ? '#ff9a3c' : 'rgba(255,255,255,0.3)';
      this.ctx.lineWidth = isSelected ? 4 : 2;
      this.ctx.beginPath();
      this.ctx.roundRect(0, 0, rect.width, rect.height, 20);
      this.ctx.fill();
      this.ctx.stroke();

      this.ctx.font = '34px "Baloo 2", "Fredoka One", cursive';
      this.ctx.fillStyle = isSelected ? '#2f2a3a' : '#f0f0f0';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(button.label.toUpperCase(), rect.width / 2, rect.height / 2);
      this.ctx.restore();
    });

    this.ctx.restore();
  }

  private renderMenuButtons(buttons: MenuButton[], originX: number, startY: number): void {
    const baseButtonWidth = 360;
    const buttonHeight = 60;
    const spacing = 18;

    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';

    buttons.forEach((button, index) => {
      const y = startY + index * (buttonHeight + spacing);
      const isSelected = index === this.menuSelectionIndex;
      const isDisabled = Boolean(button.disabled);

      this.ctx.save();
      this.ctx.translate(originX, y);
      const isActive = isSelected && !isDisabled;
      const isHardcore = button.id === 'hardcore';
      const fillColor = isDisabled
        ? 'rgba(0,0,0,0.18)'
        : isActive
          ? isHardcore
            ? '#ff4d6d'
            : '#ffb703'
          : 'rgba(0,0,0,0.32)';
      const strokeColor = isDisabled
        ? 'rgba(255,255,255,0.15)'
        : isActive
          ? isHardcore
            ? '#ff1849'
            : '#ff9a3c'
          : 'rgba(255,255,255,0.3)';
      this.ctx.fillStyle = fillColor;
      this.ctx.strokeStyle = strokeColor;
      this.ctx.lineWidth = isActive ? 4 : 2;
      this.ctx.beginPath();
      const extraHeight = button.id === 'checkpoint' ? 48 : 0;
      this.ctx.font = '34px "Baloo 2", "Fredoka One", cursive';
      const lines = button.label.toUpperCase().split('\n');
      const lineHeight = 32;
      const maxLineWidth = lines.reduce((max, line) => Math.max(max, this.ctx.measureText(line).width), 0);
      const paddingX = 48;
      const buttonWidth = Math.max(baseButtonWidth, Math.ceil(maxLineWidth + paddingX));
      this.ctx.roundRect(0, 0, buttonWidth, buttonHeight + extraHeight, 18);
      this.ctx.fill();
      this.ctx.stroke();

      const textColor = isDisabled
        ? 'rgba(240,240,240,0.45)'
        : isActive
          ? isHardcore
            ? '#fff5f5'
            : '#2f2a3a'
          : '#f0f0f0';
      this.ctx.fillStyle = textColor;
      const contentHeight = lineHeight * lines.length;
      const offsetY = (buttonHeight + extraHeight - contentHeight) / 2 + lineHeight / 2;
      const textX = 24;
      lines.forEach((line, i) => {
        this.ctx.fillText(line, textX, offsetY + i * lineHeight);
      });
      this.ctx.restore();
    });
  }

  private handleMenuInput(event: KeyboardEvent): void {
    switch (event.code) {
      case 'ArrowUp':
      case 'ArrowLeft':
        this.menuSelectionIndex = (this.menuSelectionIndex + this.menuButtons.length - 1) % this.menuButtons.length;
        event.preventDefault();
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        this.menuSelectionIndex = (this.menuSelectionIndex + 1) % this.menuButtons.length;
        event.preventDefault();
        break;
      case 'Enter':
      case 'Space':
        this.activateMenuSelection();
        event.preventDefault();
        break;
      default:
        break;
    }
  }

  private activateMenuSelection(): void {
    const selected = this.menuButtons[this.menuSelectionIndex];
    if (!selected) return;
    if (selected.disabled) return;

    if (selected.id === 'new-game') {
      this.hardcoreMode = false;
      this.currentLevel = 1;
      this.pendingCheckpointLevel = null;
      this.beginCountdown({ resetStats: true, useCheckpointLoadout: false });
    } else if (selected.id === 'hardcore') {
      this.hardcoreMode = true;
      this.currentLevel = 1;
      this.pendingCheckpointLevel = null;
      this.beginCountdown({ resetStats: true, useCheckpointLoadout: false });
    } else if (selected.id === 'checkpoint' && this.checkpointLevel !== null) {
      this.hardcoreMode = false;
      this.beginCountdown({ resetStats: true, useCheckpointLoadout: true, forceCheckpoint: true });
    }
  }

  private beginCountdown(options: { resetStats?: boolean; useCheckpointLoadout?: boolean; forceCheckpoint?: boolean } = {}): void {
    const { resetStats = true, useCheckpointLoadout = false, forceCheckpoint = false } = options;
    if (forceCheckpoint && this.checkpointLevel !== null) {
      this.currentLevel = this.checkpointLevel;
    }
    this.phase = 'countdown';
    this.countdownValue = 3;
    this.countdownTimer = 1;
    const countdownLevel = getLevelDefinition(this.currentLevel);
    this.levelTimeRemaining = this.computeLevelTime(countdownLevel);
    this.timerFlashAccumulator = 0;
    this.lastLevelBreakdown = {
      popCount: 0,
      popPoints: 0,
      levelBonus: 0,
      timeBonus: 0,
      total: 0,
    };
    const levelDef = getLevelDefinition(this.currentLevel);
    const spawnRatio = levelDef.playerSpawn?.x ?? 0.5;
    const spawnX = ARENA.left + (ARENA.right - ARENA.left) * spawnRatio;
    const spawnY = levelDef.playerSpawn?.y ?? ARENA.floor;
    this.player.reset({ x: spawnX, y: spawnY });
    this.harpoons.clear();
    this.geometry.reset(levelDef.surfaces, levelDef.movingPlatforms ?? []);
    const timed = levelDef.timedSpawns?.map((spawn) => ({ time: spawn.time, config: { size: spawn.size, x: spawn.x, y: spawn.y ?? 0.32, direction: spawn.direction, speedScale: spawn.speedScale } })) ?? [];
    this.bubbles.reset(levelDef.initialBubbles, this.geometry, timed);
    if (resetStats) {
      this.score = 0;
      this.lives = this.startingLives;
      this.activePowerups = Array.from({ length: this.powerupSlotCount }, () => null);
      this.droppedPowerups = [];
      this.barbedWires = [];
      this.lightningBarrier = null;
      this.bubbles.setLightningBarrier(null);
      this.shieldState = null;
    } else if (!useCheckpointLoadout) {
      this.activePowerups = Array.from({ length: this.powerupSlotCount }, () => null);
      this.droppedPowerups = [];
      this.barbedWires = [];
      this.lightningBarrier = null;
      this.bubbles.setLightningBarrier(null);
      this.shieldState = null;
    }
    this.pausedForHit = false;
    this.pauseState = 'running';
    this.nextPowerupId = 1;
    this.clockFlashTimer = 0;
  }

  private computeLevelTime(level: LevelDefinition): number {
    const bubbleWeights: Record<BubbleSize, number> = {
      XS: 5,
      S: 10,
      M: 20,
      L: 40,
      XL: 80,
    } satisfies Record<BubbleSize, number>;

    let total = 20;

    const accumulate = (size: BubbleSize | undefined) => {
      if (!size) return;
      total += bubbleWeights[size] ?? 0;
    };

    level.initialBubbles.forEach((bubble) => {
      accumulate(bubble.size);
    });

    level.timedSpawns?.forEach((spawn) => {
      accumulate(spawn.size);
    });

    return this.hardcoreMode ? total * 0.8 : total;
  }

  private renderCountdown(): void {
    const cx = (ARENA.left + ARENA.right) / 2;
    const cy = ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * 0.4;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0,0,0,0.45)';
    this.ctx.fillRect(ARENA.left, ARENA.ceiling, ARENA.right - ARENA.left, ARENA.floor - ARENA.ceiling);

    this.ctx.fillStyle = '#ffe3b3';
    this.ctx.font = '68px "Baloo 2", "Fredoka One", cursive';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    this.ctx.lineWidth = 6;
    const levelLabel = `LEVEL ${this.currentLevel}`;
    this.ctx.strokeText(levelLabel, cx, cy - 90);
    this.ctx.fillText(levelLabel, cx, cy - 90);

    const countdownText = this.countdownValue > 0 ? `${this.countdownValue}` : 'GO!';
    this.ctx.font = '96px "Baloo 2", "Fredoka One", cursive';
    this.ctx.strokeText(countdownText, cx, cy + 20);
    this.ctx.fillText(countdownText, cx, cy + 20);

    const levelDef = getLevelDefinition(this.currentLevel);
    this.levelTimeRemaining = this.computeLevelTime(levelDef);
    this.ctx.restore();
  }

  private renderBubblyTitleLine(text: string, x: number, y: number, fontSize: number): void {
    const letters = [...text];
    let offsetX = 0;

    this.ctx.font = `${fontSize}px "Comic Sans MS", "Baloo 2", cursive`;

    letters.forEach((letter) => {
      this.ctx.save();
      this.ctx.translate(x + offsetX, y);
      this.ctx.lineJoin = 'round';

      this.ctx.shadowColor = 'rgba(0,0,0,0.4)';
      this.ctx.shadowBlur = 8;
      this.ctx.strokeStyle = 'rgba(0,0,0,0.65)';
      this.ctx.lineWidth = 6;
      this.ctx.strokeText(letter, 0, 0);

      this.ctx.shadowBlur = 0;
      this.ctx.fillStyle = '#f7b81e';
      this.ctx.fillText(letter, 0, 0);

      this.ctx.restore();

      offsetX += this.ctx.measureText(letter).width * 1.08;
    });
  }

  private createFramePattern(): CanvasPattern | null {
    const tile = document.createElement('canvas');
    tile.width = 120;
    tile.height = 120;
    const tileCtx = tile.getContext('2d');
    if (!tileCtx) return null;

    tileCtx.fillStyle = '#9b262d';
    tileCtx.fillRect(0, 0, tile.width, tile.height);

    const plankCount = 2;
    const plankHeight = tile.height / plankCount;
    for (let i = 0; i < plankCount; i += 1) {
      const y = i * plankHeight;
      tileCtx.fillStyle = i % 2 === 0 ? '#b13511' : '#8f290f';
      tileCtx.fillRect(0, y, tile.width, plankHeight);

      tileCtx.fillStyle = 'rgba(255,255,255,0.08)';
      tileCtx.fillRect(0, y, tile.width, plankHeight * 0.15);
      tileCtx.fillStyle = 'rgba(0,0,0,0.15)';
      tileCtx.fillRect(0, y + plankHeight * 0.85, tile.width, plankHeight * 0.15);
    }

    tileCtx.strokeStyle = 'rgba(255,255,255,0.05)';
    tileCtx.lineWidth = 2;
    tileCtx.beginPath();
    tileCtx.moveTo(0, tile.height * 0.25);
    tileCtx.lineTo(tile.width, tile.height * 0.25);
    tileCtx.moveTo(0, tile.height * 0.75);
    tileCtx.lineTo(tile.width, tile.height * 0.75);
    tileCtx.stroke();

    return this.ctx.createPattern(tile, 'repeat');
  }

  private renderTimerDisplay(secondsRemaining: number, warning: boolean, flashing: boolean): void {
    const clampedSeconds = Math.max(0, Math.floor(secondsRemaining));
    const minutes = Math.floor(clampedSeconds / 60);
    const seconds = clampedSeconds % 60;
    const timeText = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;

    const boxWidth = 210;
    const boxHeight = 52;
    const boxX = CANVAS_WIDTH / 2 - boxWidth / 2;
    const boxY = ARENA.ceiling - boxHeight - 10;

    this.ctx.save();
    if (this.clockFlashTimer > 0) {
      const flash = Math.abs(Math.sin(this.clockFlashTimer * 16)) * 0.4 + 0.35;
      this.ctx.fillStyle = `rgba(${Math.round(40 + flash * 80)}, ${Math.round(140 + flash * 100)}, ${Math.round(60 + flash * 80)}, 0.85)`;
    } else {
      this.ctx.fillStyle = 'rgba(0,0,0,0.75)';
    }
    this.ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 14);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'middle';
    this.ctx.font = '40px "Baloo 2", "Fredoka One", cursive';
    this.ctx.lineWidth = 5;
    this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    const textX = CANVAS_WIDTH / 2 - this.timerBaselineWidth / 2;
    const textY = boxY + boxHeight / 2;
    this.ctx.strokeText(timeText, textX, textY);

    this.ctx.fillStyle = warning ? (flashing ? '#ff4d6d' : '#ffb703') : '#ffecec';
    this.ctx.fillText(timeText, textX, textY);
    this.ctx.restore();
  }

  private renderHardcoreBadge(): void {
    const chili = this.assets.ui.hardcoreChili;
    if (!chili || chili.width === 0 || chili.height === 0) {
      return;
    }

    const desiredWidth = 54;
    const aspect = chili.height / chili.width;
    const width = desiredWidth;
    const height = desiredWidth * aspect;

    const centerY = ARENA.ceiling / 2;
    const timerCenterX = CANVAS_WIDTH / 2;
    const pauseButtonCenterX = ARENA.right - 16 - 24; // match pause button positioning (padding=16, size=48)
    const midpointX = (timerCenterX + pauseButtonCenterX) / 2;
    const targetCenterX = midpointX + (pauseButtonCenterX - midpointX) * 0.35;
    const x = targetCenterX - width / 2;
    const y = centerY - height / 2;

    this.ctx.save();
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    this.ctx.shadowBlur = 12;
    this.ctx.shadowOffsetX = 2;
    this.ctx.shadowOffsetY = 4;
    this.ctx.drawImage(chili, x, y, width, height);
    this.ctx.restore();
  }

  private renderCrownIcon(x: number, y: number, width: number): void {
    const crown = this.assets.ui.hardcoreCrown;
    if (!crown || crown.width === 0 || crown.height === 0) {
      return;
    }

    const height = width * (crown.height / crown.width);

    this.ctx.save();
    this.ctx.shadowColor = 'rgba(255, 215, 0, 0.55)';
    this.ctx.shadowBlur = 18;
    this.ctx.drawImage(crown, x, y, width, height);
    this.ctx.restore();
  }

  private renderMenuHardcoreBadge(): void {
    const baseX = ARENA.right - 6 - 84;
    const baseY = ARENA.ceiling + 6;
    const plaqueWidth = 84;
    const plaqueHeight = 84;

    this.ctx.save();
    this.ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    this.ctx.shadowBlur = 14;
    this.ctx.beginPath();
    this.ctx.roundRect(baseX - 8, baseY - 8, plaqueWidth + 16, plaqueHeight + 20, 18);
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    this.ctx.fill();
    this.ctx.restore();

    this.ctx.save();
    const plaqueGradient = this.ctx.createLinearGradient(baseX, baseY, baseX, baseY + plaqueHeight + 8);
    plaqueGradient.addColorStop(0, 'rgba(255, 244, 205, 0.95)');
    plaqueGradient.addColorStop(0.5, 'rgba(255, 215, 120, 0.95)');
    plaqueGradient.addColorStop(1, 'rgba(250, 184, 70, 0.95)');
    this.ctx.fillStyle = plaqueGradient;
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    this.ctx.lineWidth = 4;
    this.ctx.beginPath();
    this.ctx.roundRect(baseX, baseY, plaqueWidth, plaqueHeight, 22);
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    const iconWidth = 78;
    const iconX = baseX + (plaqueWidth - iconWidth) / 2;
    const iconY = baseY + 6;
    this.renderCrownIcon(iconX, iconY, iconWidth);

    // sparkle accents
    const pulse = (Math.sin(performance.now() / 320) + 1) / 2;
    const sparkleGradient = this.ctx.createRadialGradient(
      iconX + iconWidth / 2,
      iconY + iconWidth * 0.35,
      0,
      iconX + iconWidth / 2,
      iconY + iconWidth * 0.35,
      iconWidth * 0.7,
    );
    sparkleGradient.addColorStop(0, `rgba(255, 238, 98, ${0.3 + pulse * 0.12})`);
    sparkleGradient.addColorStop(0.35, `rgba(255, 203, 68, ${0.2 + pulse * 0.18})`);
    sparkleGradient.addColorStop(1, 'rgba(255, 203, 60, 0)');
    this.ctx.save();
    this.ctx.globalCompositeOperation = 'screen';
    this.ctx.fillStyle = sparkleGradient;
    this.ctx.fillRect(iconX - 12, iconY - 12, iconWidth + 24, iconWidth + 24);
    this.ctx.restore();
  }

  private renderLives(): void {
    const heartImage = this.assets.ui.heart;
    const slotSize = 44;
    const padding = 12;
    const startX = ARENA.left + 20;
    const startY = ARENA.floor + 16;

    this.ctx.save();
    for (let i = 0; i < this.maxLives; i += 1) {
      const x = startX + i * (slotSize + padding);
      this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.roundRect(x - 2, startY - 2, slotSize + 4, slotSize + 4, 8);
      this.ctx.stroke();

      if (i < this.lives) {
        this.ctx.drawImage(heartImage, x, startY, slotSize, slotSize);
      } else {
        this.ctx.save();
        this.ctx.globalAlpha = 0.25;
        this.ctx.drawImage(heartImage, x, startY, slotSize, slotSize);
        this.ctx.restore();
      }
    }
    this.ctx.restore();
  }

  private renderLevelBadge(): void {
    const badgeWidth = 160;
    const badgeHeight = 52;
    const x = ARENA.left + 24;
    const y = ARENA.ceiling - badgeHeight - 8;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0,0,0,0.7)';
    this.ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, badgeWidth, badgeHeight, 14);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = '#ffecec';
    this.ctx.font = 'bold 30px "Baloo 2", "Fredoka One", cursive';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    const label = `LEVEL ${this.currentLevel}`;
    this.ctx.fillText(label, x + badgeWidth / 2, y + badgeHeight / 2 + 2);
    this.ctx.restore();
  }

  private renderScore(): void {
    const boxWidth = this.scoreBox.width;
    const boxHeight = this.scoreBox.height;
    const boxX = CANVAS_WIDTH / 2 - boxWidth / 2;
    const boxY = ARENA.floor + 12;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0,0,0,0.75)';
    this.ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 14);
    this.ctx.fill();
    this.ctx.stroke();

    const text = `POINTS: ${this.score.toLocaleString()}`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.font = '34px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillStyle = '#ffecec';
    this.ctx.fillText(text, CANVAS_WIDTH / 2, boxY + boxHeight / 2 + 2);
    this.ctx.restore();
  }

  private renderPowerupSlots(): void {
    const slotSize = 48;
    const padding = 12;
    const totalWidth = this.powerupSlotCount * slotSize + (this.powerupSlotCount - 1) * padding;
    const startX = ARENA.right - totalWidth - 20;
    const startY = ARENA.floor + 16;

    const placeholderKeys = ['A', 'S', 'D'];

    this.ctx.save();
    for (let i = 0; i < this.powerupSlotCount; i += 1) {
      const x = startX + i * (slotSize + padding);
      this.ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.roundRect(x - 2, startY - 2, slotSize + 4, slotSize + 4, 8);
      this.ctx.stroke();

      const storedType = this.activePowerups[i];
      if (storedType) {
        const image = this.assets.ui.powerups[storedType];
        this.ctx.drawImage(image, x, startY, slotSize, slotSize);
      } else {
        this.ctx.save();
        this.ctx.globalAlpha = 0.15;
        this.ctx.fillStyle = '#ffecec';
        this.ctx.beginPath();
        this.ctx.roundRect(x, startY, slotSize, slotSize, 6);
        this.ctx.fill();
        this.ctx.restore();

        const label = placeholderKeys[i] ?? '';
        if (label) {
          this.ctx.save();
          this.ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
          this.ctx.font = '32px "Baloo 2", "Fredoka One", cursive';
          this.ctx.textAlign = 'center';
          this.ctx.textBaseline = 'middle';
          this.ctx.fillText(label, x + slotSize / 2, startY + slotSize / 2 + 2);
          this.ctx.restore();
        }
      }
    }
    this.ctx.restore();
  }

  private renderDroppedPowerups(): void {
    const size = 40;

    this.ctx.save();
    this.droppedPowerups.forEach((powerup) => {
      const image = this.assets.ui.powerups[powerup.type];
      const alpha = powerup.life <= POWER_UP_WARN_THRESHOLD
        ? 0.35 + 0.65 * Math.abs(Math.sin((POWER_UP_WARN_THRESHOLD - powerup.life) * 10))
        : 1;

      this.ctx.globalAlpha = Math.max(0.2, alpha);
      this.ctx.drawImage(image, powerup.x - size / 2, powerup.y - size / 2, size, size);
    });
    this.ctx.restore();
  }

  private renderBarbedWires(): void {
    if (this.barbedWires.length === 0) return;

    this.ctx.save();
    const pulse = 0.6 + Math.sin(performance.now() / 140) * 0.25;
    const innerPulse = 0.5 + Math.cos(performance.now() / 90) * 0.2;

    this.ctx.strokeStyle = `rgba(36, 128, 72, ${pulse})`;
    this.ctx.lineWidth = 5;
    this.ctx.lineCap = 'round';

    this.barbedWires.forEach((wire) => {
      const spikes = 26;
      const step = (wire.yBottom - wire.yTop) / spikes;

      this.ctx.strokeStyle = `rgba(82, 214, 122, ${innerPulse})`;
      this.ctx.lineWidth = 2;
      for (let i = 0; i <= spikes; i += 1) {
        const y = wire.yBottom - i * step;
        const spikeLength = 4;
        const angleOffset = Math.sin((performance.now() / 80) + i * 0.6) * 0.35;
        const tilt = step * 0.25 + angleOffset;

        this.ctx.beginPath();
        this.ctx.moveTo(wire.x - spikeLength, y - tilt);
        this.ctx.lineTo(wire.x - spikeLength * 0.1, y + tilt * 0.4);
        this.ctx.stroke();

        this.ctx.beginPath();
        this.ctx.moveTo(wire.x + spikeLength, y - tilt);
        this.ctx.lineTo(wire.x + spikeLength * 0.1, y + tilt * 0.4);
        this.ctx.stroke();
      }

      this.ctx.strokeStyle = `rgba(36, 128, 72, ${pulse})`;
      this.ctx.lineWidth = 5;
      this.ctx.beginPath();
      this.ctx.moveTo(wire.x, wire.yBottom);
      this.ctx.lineTo(wire.x, wire.yTop);
      this.ctx.stroke();

      this.ctx.strokeStyle = `rgba(82, 214, 122, ${innerPulse})`;
      this.ctx.lineWidth = 2;
      this.ctx.beginPath();
      this.ctx.moveTo(wire.x, wire.yBottom);
      this.ctx.lineTo(wire.x, wire.yTop);
      this.ctx.stroke();
    });

    this.ctx.restore();
  }

  private renderLightningBarrier(): void {
    if (!this.lightningBarrier) return;

    const { y, remaining, duration } = this.lightningBarrier;
    const intensity = Math.max(0, remaining / duration);
    const flicker = Math.sin(performance.now() / 40) * 0.3 + 0.7;
    const alpha = Math.max(0, Math.min(1, intensity * flicker));

    this.ctx.save();
    this.ctx.strokeStyle = `rgba(255, 238, 88, ${0.6 * alpha})`;
    this.ctx.lineWidth = 10;
    this.ctx.beginPath();
    this.ctx.moveTo(ARENA.left, y);
    this.ctx.lineTo(ARENA.right, y);
    this.ctx.stroke();

    this.ctx.strokeStyle = `rgba(255, 255, 200, ${0.9 * alpha})`;
    this.ctx.lineWidth = 4;
    this.ctx.beginPath();
    for (let x = ARENA.left; x <= ARENA.right; x += 32) {
      const offset = Math.sin((performance.now() / 60) + x * 0.08) * 6;
      const targetY = y + offset;
      if (x === ARENA.left) {
        this.ctx.moveTo(x, targetY);
      } else {
        this.ctx.lineTo(x, targetY);
      }
    }
    this.ctx.stroke();

    this.ctx.restore();
  }

  private updateShield(dt: number): void {
    if (!this.shieldState) return;

    this.shieldState.remaining = Math.max(0, this.shieldState.remaining - dt);
    if (this.shieldState.remaining <= 0) {
      this.shieldState = null;
      return;
    }

    const center = this.player.getShieldCenter();
    const popped = this.bubbles.applyShieldPops(center, this.shieldState.radius);
    if (popped > 0) {
      this.shieldState.hits -= popped;
      if (this.shieldState.hits <= 0) {
        this.shieldState = null;
      }
    }
  }

  private renderShield(): void {
    if (!this.shieldState) return;

    const { radius, remaining, hits } = this.shieldState;
    const center = this.player.getShieldCenter();
    const earlyPulse = Math.sin(performance.now() / 120) * 0.1 + 0.9;
    const latePulse = Math.sin(performance.now() / 60) * 0.45 + 0.55;
    const alpha = (remaining <= 3 ? latePulse : earlyPulse) * Math.max(0.45, hits / 2);

    this.ctx.save();
    const shellLayers = 4;
    for (let i = shellLayers; i >= 1; i -= 1) {
      const layerRadius = radius * (0.7 + i * 0.1);
      const layerAlpha = alpha * (0.25 + i * 0.12);

      this.ctx.beginPath();
      this.ctx.arc(center.x, center.y, layerRadius, 0, Math.PI * 2);
      this.ctx.fillStyle = `rgba(90, 180, 255, ${layerAlpha * 0.35})`;
      this.ctx.fill();
    }

    this.ctx.beginPath();
    this.ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    const gradient = this.ctx.createRadialGradient(
      center.x,
      center.y,
      radius * 0.2,
      center.x,
      center.y,
      radius,
    );
    gradient.addColorStop(0, `rgba(173, 216, 255, ${0.45 * alpha})`);
    gradient.addColorStop(0.6, `rgba(80, 180, 255, ${0.3 * alpha})`);
    gradient.addColorStop(1, `rgba(30, 120, 255, ${0.12 * alpha})`);

    this.ctx.fillStyle = gradient;
    this.ctx.fill();

    this.ctx.lineWidth = 5;
    this.ctx.strokeStyle = `rgba(190, 240, 255, ${0.9 * alpha})`;
    this.ctx.stroke();

    this.ctx.shadowColor = `rgba(100, 200, 255, ${0.7 * alpha})`;
    this.ctx.shadowBlur = 28;
    this.ctx.beginPath();
    this.ctx.arc(center.x, center.y, radius * 0.95, 0, Math.PI * 2);
    this.ctx.strokeStyle = `rgba(200, 255, 255, ${0.3 * alpha})`;
    this.ctx.stroke();
    this.ctx.restore();
  }

  private updateBarbedWires(dt: number): void {
    if (this.barbedWires.length === 0 || this.phase !== 'playing') return;

    const remaining: BarbedWire[] = [];

    this.barbedWires.forEach((wire) => {
      if (wire.growing) {
        wire.yTop = Math.max(ARENA.ceiling, wire.yTop - HARPOON_CONFIG.growthSpeed * dt);
        if (wire.yTop <= ARENA.ceiling) {
          wire.yTop = ARENA.ceiling;
          wire.growing = false;
        }
      }

      const segment: HarpoonSegment = {
        x: wire.x,
        yTop: wire.yTop,
        yBottom: wire.yBottom,
      };

      if (!wire.growing) {
        const hit = this.bubbles.handleHarpoonCollision(segment);
        if (hit) {
          wire.hitsRemaining -= 1;
          if (!this.pausedForHit) {
            this.score += POINTS_PER_POP;
            this.lastLevelBreakdown.popCount += 1;
            this.lastLevelBreakdown.popPoints += POINTS_PER_POP;
          }
        }
      }

      if (wire.hitsRemaining > 0) {
        remaining.push(wire);
      }
    });

    this.barbedWires = remaining;
  }

  private updateLightningBarrier(dt: number): void {
    if (!this.lightningBarrier) return;

    this.lightningBarrier.remaining = Math.max(0, this.lightningBarrier.remaining - dt);
    if (this.lightningBarrier.remaining <= 0) {
      this.lightningBarrier = null;
      this.bubbles.setLightningBarrier(null);
    }
  }

  private handlePowerupDrops(events: BubblePopEvent[]): void {
    for (const event of events) {
      if (Math.random() > this.getPowerupDropChance()) {
        continue;
      }

      const type = this.availablePowerups[Math.floor(Math.random() * this.availablePowerups.length)];
      const spawnX = clamp(event.x, ARENA.left + 24, ARENA.right - 24);

      this.droppedPowerups.push({
        id: this.nextPowerupId++,
        type,
        x: spawnX,
        y: event.y,
        life: POWER_UP_DURATION,
      });
    }
  }

  private getPowerupDropChance(): number {
    return this.hardcoreMode ? POWER_UP_DROP_RATE * 0.5 : POWER_UP_DROP_RATE;
  }

  private updateDroppedPowerups(dt: number): void {
    const floorY = ARENA.floor - 5;
    const hurtbox = this.player.getHurtbox();
    const pickupPadding = 28;
    const pickupRect = {
      x: hurtbox.x - pickupPadding,
      y: hurtbox.y - pickupPadding,
      width: hurtbox.width + pickupPadding * 2,
      height: hurtbox.height + pickupPadding * 2,
    };

    this.droppedPowerups = this.droppedPowerups.filter((powerup) => {
      powerup.y = clamp(powerup.y + this.powerupFallSpeed * dt, ARENA.ceiling + 32, floorY);
      powerup.life -= dt;

      const active = powerup.life > 0;
      if (!active) {
        return false;
      }

      if (this.phase === 'playing') {
        if (this.isPointInsideRect(powerup.x, powerup.y, pickupRect)) {
          this.applyPowerup(powerup.type);
          return false;
        }
      }

      return true;
    });
  }

  private applyPowerup(type: PowerupType): void {
    if (type === 'heart') {
      this.lives = clamp(this.lives + 1, 0, this.maxLives);
      return;
    }

    if (type === 'clock') {
      this.levelTimeRemaining = clamp(this.levelTimeRemaining + 60, 0, 600);
      this.clockFlashTimer = 2;
      return;
    }

    const slotIndex = this.powerupSlotOrder.indexOf(type);
    if (slotIndex !== -1) {
      this.activePowerups[slotIndex] = type;
    }
  }

  private tryActivatePowerup(slotIndex: number): void {
    const type = this.activePowerups[slotIndex];
    if (!type) return;

    if (type === 'barbed') {
      this.spawnBarbedWire();
    } else if (type === 'electric') {
      this.activateLightningBarrier();
    } else if (type === 'shield') {
      this.activateShield();
    }

    this.activePowerups[slotIndex] = null;
  }

  private spawnBarbedWire(): void {
    const x = this.player.getHarpoonAnchorX();
    const wire: BarbedWire = {
      id: this.nextPowerupId++,
      x,
      yTop: ARENA.floor,
      yBottom: ARENA.floor,
      hitsRemaining: 2,
      growing: true,
    };
    this.barbedWires.push(wire);
  }

  private activateLightningBarrier(): void {
    const y = ARENA.floor - (ARENA.floor - ARENA.ceiling) * 0.25;
    this.lightningBarrier = {
      y,
      remaining: 10,
      duration: 10,
    };
    this.bubbles.setLightningBarrier(y);
  }

  private activateShield(): void {
    this.shieldState = {
      radius: this.player.getShieldRadius(),
      remaining: 10,
      hits: 2,
    };
  }

  private isPointInsideRect(x: number, y: number, rect: { x: number; y: number; width: number; height: number }): boolean {
    return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
  }

  private handlePlayerHit(): void {
    if (this.invulnerableTimer > 0 || this.pausedForHit) {
      return;
    }

    this.player.onBubbleHit();
    incrementTootCount();

    if (this.lives > 0) {
      this.lives -= 1;
      this.pausedForHit = true;
      this.hitAnimationTimer = 1;
      this.translucentTimer = 0;
      this.invulnerableTimer = 3;
      return;
    }

    this.phase = 'lost';
    this.ouchTimer = 2.5;
    if (this.checkpointLevel === null) {
      this.lossButtons = [{ id: 'menu', label: 'Main Menu' }];
    } else if (this.hardcoreMode) {
      this.lossButtons = [
        { id: 'restart-checkpoint', label: 'Restart from Checkpoint', disabled: true },
        { id: 'menu', label: 'Main Menu' },
      ];
    } else {
      this.lossButtons = [
        { id: 'restart-checkpoint', label: 'Restart from Checkpoint' },
        { id: 'menu', label: 'Main Menu' },
      ];
    }
    const firstEnabledLoss = this.lossButtons.findIndex((button) => !button.disabled);
    this.lossSelectionIndex = firstEnabledLoss >= 0 ? firstEnabledLoss : 0;
    this.pausedForHit = false;
  }

  private renderPauseButton(): void {
    const size = 48;
    const padding = 16;
    const x = ARENA.right - size - padding;
    const y = ARENA.ceiling / 2 - size / 2;

    this.pauseButtonRect = { x, y, width: size, height: size };

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0,0,0,0.6)';
    this.ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.roundRect(x, y, size, size, 12);
    this.ctx.fill();
    this.ctx.stroke();

    const barWidth = size * 0.18;
    const gap = size * 0.18;
    const barHeight = size * 0.58;
    const barX = x + size * 0.3;
    const barY = y + (size - barHeight) / 2;

    this.ctx.fillStyle = '#ffecec';
    this.ctx.fillRect(barX, barY, barWidth, barHeight);
    this.ctx.fillRect(barX + barWidth + gap, barY, barWidth, barHeight);
    this.ctx.restore();
  }

  private renderPauseOverlay(): void {
    const cx = (ARENA.left + ARENA.right) / 2;
    const cy = ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * 0.35;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0,0,0,0.55)';
    this.ctx.fillRect(ARENA.left, ARENA.ceiling, ARENA.right - ARENA.left, ARENA.floor - ARENA.ceiling);

    this.ctx.fillStyle = '#ffecec';
    this.ctx.font = '64px "Baloo 2", "Fredoka One", cursive';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    this.ctx.lineWidth = 6;
    this.ctx.strokeText('GAME PAUSED', cx, cy - 80);
    this.ctx.fillText('GAME PAUSED', cx, cy - 80);

    const buttonWidth = 320;
    const buttonHeight = 64;
    const spacing = 18;

    this.pauseButtons.forEach((button, index) => {
      const y = cy + index * (buttonHeight + spacing);
      const isSelected = index === this.pauseSelection;

      this.ctx.save();
      this.ctx.translate(cx - buttonWidth / 2, y);
      this.ctx.fillStyle = isSelected ? '#ffb703' : 'rgba(0,0,0,0.32)';
      this.ctx.strokeStyle = isSelected ? '#ff9a3c' : 'rgba(255,255,255,0.3)';
      this.ctx.lineWidth = isSelected ? 4 : 2;
      this.ctx.beginPath();
      this.ctx.roundRect(0, 0, buttonWidth, buttonHeight, 20);
      this.ctx.fill();
      this.ctx.stroke();

      this.ctx.font = '34px "Baloo 2", "Fredoka One", cursive';
      this.ctx.fillStyle = isSelected ? '#2f2a3a' : '#f0f0f0';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(button.label.toUpperCase(), buttonWidth / 2, buttonHeight / 2);
      this.ctx.restore();
    });

    this.ctx.restore();
  }

  private handleClick = (event: MouseEvent) => {
    const rect = this.canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    if (
      x >= this.pauseButtonRect.x &&
      x <= this.pauseButtonRect.x + this.pauseButtonRect.width &&
      y >= this.pauseButtonRect.y &&
      y <= this.pauseButtonRect.y + this.pauseButtonRect.height &&
      this.phase === 'playing'
    ) {
      this.togglePause();
      return;
    }

    if (this.finalCelebration) {
      const button = this.finalCelebrationButtonRect;
      if (button && x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
        this.goToMainMenuFromGame();
      }
      return;
    }

    if (this.phase === 'checkpoint') {
      for (let i = 0; i < this.checkpointButtonRects.length; i += 1) {
        const rectBtn = this.checkpointButtonRects[i];
        if (x >= rectBtn.x && x <= rectBtn.x + rectBtn.width && y >= rectBtn.y && y <= rectBtn.y + rectBtn.height) {
          this.checkpointSelectionIndex = i;
          this.handleCheckpointSelection();
          return;
        }
      }
      return;
    }

    if (this.phase === 'won') {
      for (let i = 0; i < this.winButtonRects.length; i += 1) {
        const buttonRect = this.winButtonRects[i];
        if (
          x >= buttonRect.x &&
          x <= buttonRect.x + buttonRect.width &&
          y >= buttonRect.y &&
          y <= buttonRect.y + buttonRect.height
        ) {
          this.winSelectionIndex = i;
          this.activateWinSelection();
          return;
        }
      }
    }
  };

  private resumeFromPause(): void {
    this.pauseState = 'running';
    this.pauseSelection = 0;
  }

  private togglePause(): void {
    if (this.phase !== 'playing') return;

    if (this.pauseState === 'running') {
      this.pauseState = 'paused';
      this.pauseSelection = 0;
      this.bubbles.freeze();
    } else {
      this.resumeFromPause();
    }
  }

  private activateWinSelection(): void {
    const selected = this.winButtons[this.winSelectionIndex];
    if (!selected) return;

    if (selected.id === 'next') {
      const targetLevel = this.pendingNextLevel ?? this.currentLevel + 1;
      if (this.pendingCheckpointLevel === targetLevel) {
        this.phase = 'checkpoint';
        this.checkpointSelectionIndex = 0;
        this.checkpointButtonRects = [];
      } else {
        this.startNextLevel(targetLevel, { resetStats: false, useCheckpointLoadout: true });
      }
    } else if (selected.id === 'menu') {
      this.goToMainMenuFromGame();
    }
  }

  private goToMainMenuFromGame(): void {
    this.phase = 'menu';
    this.hardcoreMode = false;
    this.pauseState = 'running';
    this.menuSelectionIndex = 0;
    this.lossSelectionIndex = 0;
    this.winSelectionIndex = 0;
    this.refreshCheckpointState();
    this.hardcoreCleared = hasHardcoreClear();
    this.player.reset();
    this.harpoons.clear();
    const levelDef = getLevelDefinition(this.currentLevel);
    this.geometry.reset(levelDef.surfaces, levelDef.movingPlatforms ?? []);
    const timed = levelDef.timedSpawns?.map((spawn) => ({
      time: spawn.time,
      config: { size: spawn.size, x: spawn.x, y: spawn.y ?? 0.32, direction: spawn.direction, speedScale: spawn.speedScale }
    })) ?? [];
    this.bubbles.reset(levelDef.initialBubbles, this.geometry, timed);
    this.levelTimeRemaining = this.computeLevelTime(levelDef);
    this.timerFlashAccumulator = 0;
    this.lives = this.startingLives;
    this.pausedForHit = false;
    this.activePowerups = Array.from({ length: this.powerupSlotCount }, () => null);
    this.droppedPowerups = [];
    this.nextPowerupId = 1;
    this.clockFlashTimer = 0;
    this.finalCelebration = false;
    this.finalCelebrationButtonRect = null;
  }

  private triggerFinalCelebration(): void {
    this.phase = 'won';
    this.finalCelebration = true;
    this.pendingNextLevel = null;
    this.pendingCheckpointLevel = null;
    this.finalCelebrationButtonRect = null;
    this.winSelectionIndex = 0;
    this.winButtonRects = [];
  }

  private renderFinalCelebration(): void {
    if (this.hardcoreMode) {
      this.renderHardcoreFinalCelebration();
      return;
    }

    const arenaWidth = ARENA.right - ARENA.left;
    const arenaHeight = ARENA.floor - ARENA.ceiling;
    const centerX = ARENA.left + arenaWidth / 2;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    this.ctx.fillRect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);

    const boxWidth = arenaWidth * 0.6;
    const boxHeight = arenaHeight * 0.6;
    const boxX = centerX - boxWidth / 2;
    const boxY = ARENA.ceiling + (arenaHeight - boxHeight) / 2;

    this.ctx.fillStyle = 'rgba(255, 227, 179, 0.95)';
    this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    this.ctx.lineWidth = 6;
    this.ctx.beginPath();
    this.ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 28);
    this.ctx.fill();
    this.ctx.stroke();

    const titleY = boxY + 90;
    const subtitleY = titleY + 90;
    const scoreY = subtitleY + 90;

    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    this.ctx.lineWidth = 6;

    this.ctx.font = '68px "Baloo 2", "Fredoka One", cursive';
    this.ctx.strokeText('CONGRATULATIONS!', centerX, titleY);
    this.ctx.fillStyle = '#ff6f61';
    this.ctx.fillText('CONGRATULATIONS!', centerX, titleY);

    this.ctx.font = '48px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillStyle = '#2f2a3a';
    this.ctx.strokeText('YOU DID IT!', centerX, subtitleY);
    this.ctx.fillText('YOU DID IT!', centerX, subtitleY);

    this.ctx.font = '42px "Baloo 2", "Fredoka One", cursive';
    const totalText = `Total Score: ${this.score.toLocaleString()} pts`;
    this.ctx.strokeText(totalText, centerX, scoreY);
    this.ctx.fillText(totalText, centerX, scoreY);

    const buttonWidth = 320;
    const buttonHeight = 74;
    const spacingBelowBox = 48;
    const bottomMargin = 40;
    const maxButtonTop = ARENA.floor - bottomMargin - buttonHeight;
    const buttonY = Math.min(boxY + boxHeight + spacingBelowBox, maxButtonTop);
    const buttonX = centerX - buttonWidth / 2;

    this.ctx.fillStyle = '#ffb703';
    this.ctx.strokeStyle = '#ff9a3c';
    this.ctx.lineWidth = 5;
    this.ctx.beginPath();
    this.ctx.roundRect(buttonX, buttonY, buttonWidth, buttonHeight, 22);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = '#2f2a3a';
    this.ctx.font = '36px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillText('MAIN MENU', centerX, buttonY + buttonHeight / 2);

    this.finalCelebrationButtonRect = { x: buttonX, y: buttonY, width: buttonWidth, height: buttonHeight };

    this.ctx.restore();
  }

  private renderHardcoreFinalCelebration(): void {
    const arenaWidth = ARENA.right - ARENA.left;
    const arenaHeight = ARENA.floor - ARENA.ceiling;
    const centerX = ARENA.left + arenaWidth / 2;
    const centerY = ARENA.ceiling + arenaHeight / 2;
    const timestamp = performance.now() / 1000;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    this.ctx.fillRect(ARENA.left, ARENA.ceiling, arenaWidth, arenaHeight);

    // rainbow burst backdrop
    const rainbowRadius = Math.max(arenaWidth, arenaHeight) * 0.7;
    const rainbowColors = ['#ff477e', '#ffb347', '#fff777', '#7bed9f', '#70a1ff', '#bc6ff1'];
    rainbowColors.forEach((color, index) => {
      const startAngle = timestamp * 0.6 + index * (Math.PI / rainbowColors.length);
      const endAngle = startAngle + Math.PI * 0.9;
      this.ctx.beginPath();
      this.ctx.moveTo(centerX, centerY);
      this.ctx.arc(centerX, centerY, rainbowRadius, startAngle, endAngle);
      this.ctx.closePath();
      this.ctx.fillStyle = `${color}55`;
      this.ctx.fill();
    });

    // glowing core
    const glow = this.ctx.createRadialGradient(centerX, centerY, 30, centerX, centerY, rainbowRadius * 0.6);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
    glow.addColorStop(0.3, 'rgba(255, 99, 132, 0.55)');
    glow.addColorStop(1, 'rgba(255, 99, 132, 0)');
    this.ctx.fillStyle = glow;
    this.ctx.beginPath();
    this.ctx.arc(centerX, centerY, rainbowRadius * 0.6, 0, Math.PI * 2);
    this.ctx.fill();

    // jubilant title card
    const cardWidth = arenaWidth * 0.7;
    const cardHeight = arenaHeight * 0.52;
    const cardX = centerX - cardWidth / 2;
    const cardY = centerY - cardHeight / 2;
    const cardGradient = this.ctx.createLinearGradient(cardX, cardY, cardX + cardWidth, cardY + cardHeight);
    cardGradient.addColorStop(0, 'rgba(255, 87, 87, 0.92)');
    cardGradient.addColorStop(0.5, 'rgba(255, 137, 186, 0.92)');
    cardGradient.addColorStop(1, 'rgba(255, 221, 128, 0.92)');

    this.ctx.save();
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    this.ctx.lineWidth = 8;
    this.ctx.beginPath();
    this.ctx.roundRect(cardX, cardY, cardWidth, cardHeight, 32);
    this.ctx.fillStyle = cardGradient;
    this.ctx.fill();
    this.ctx.stroke();
    this.ctx.restore();

    // confetti sparkles
    const sparkleCount = 48;
    for (let i = 0; i < sparkleCount; i += 1) {
      const t = timestamp * 1.4 + i;
      const sparkleX = cardX + ((i * 73) % cardWidth);
      const sparkleY = cardY + ((Math.sin(t) + 1) * 0.5) * cardHeight;
      const sparkleSize = 6 + (Math.sin(t * 2) + 1) * 3;
      this.ctx.save();
      this.ctx.translate(sparkleX, sparkleY);
      this.ctx.rotate(t);
      this.ctx.fillStyle = i % 2 === 0 ? '#fff5f5' : '#ffe066';
      this.ctx.fillRect(-sparkleSize / 2, -sparkleSize / 2, sparkleSize, sparkleSize);
      this.ctx.restore();
    }

    const titleY = cardY + cardHeight * 0.3;
    const scoreY = titleY + 68;

    this.ctx.save();
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';

    this.ctx.font = '86px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillStyle = '#fff7eb';
    this.ctx.strokeStyle = 'rgba(128, 0, 70, 0.6)';
    this.ctx.lineWidth = 8;
    this.ctx.strokeText('HARDCORE HERO!', centerX, titleY);
    this.ctx.fillText('HARDCORE HERO!', centerX, titleY);

    this.ctx.font = '42px "Baloo 2", "Fredoka One", cursive';
    const totalText = `Total Score: ${this.score.toLocaleString()} pts`;
    this.ctx.strokeText(totalText, centerX, scoreY);
    this.ctx.fillText(totalText, centerX, scoreY);
    this.ctx.restore();

    // celebratory banner timing with chili pulse
    // exit button
    const buttonWidth = 340;
    const buttonHeight = 80;
    const buttonY = Math.min(cardY + cardHeight + 120, ARENA.floor - 50 - buttonHeight);
    const buttonX = centerX - buttonWidth / 2;

    this.ctx.save();
    const buttonGlow = 0.4 + (Math.sin(timestamp * 4) + 1) * 0.15;
    this.ctx.fillStyle = `rgba(255, 82, 82, ${buttonGlow + 0.35})`;
    this.ctx.strokeStyle = '#ff1849';
    this.ctx.lineWidth = 6;
    this.ctx.shadowColor = 'rgba(255, 82, 82, 0.65)';
    this.ctx.shadowBlur = 18;
    this.ctx.beginPath();
    this.ctx.roundRect(buttonX, buttonY, buttonWidth, buttonHeight, 26);
    this.ctx.fill();
    this.ctx.stroke();

    this.ctx.fillStyle = '#fff5f5';
    this.ctx.font = '36px "Baloo 2", "Fredoka One", cursive';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillText('RETURN TO MENU', centerX, buttonY + buttonHeight / 2);
    this.ctx.restore();

    this.finalCelebrationButtonRect = { x: buttonX, y: buttonY, width: buttonWidth, height: buttonHeight };

    this.ctx.restore();
  }

  private handleShieldHits(events: BubblePopEvent[]): void {
    if (events.length === 0) {
      return;
    }

    if (this.shieldState) {
      this.score += events.length * POINTS_PER_POP;
    }
  }

  private spawnBubblePopEffect(x: number, y: number): void {
    this.score += POINTS_PER_POP;
    this.niceEffects.push({
      x,
      y,
      timer: 1.2,
    });
  }

  private updateNiceEffects(dt: number): void {
    this.niceEffects = this.niceEffects
      .map((effect) => ({ ...effect, timer: effect.timer - dt }))
      .filter((effect) => effect.timer > 0);
  }

  private renderNiceEffects(): void {
    if (this.niceEffects.length === 0) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    this.niceEffects.forEach((effect) => {
      const progress = 1 - effect.timer / 1.2;
      const scale = 1 + progress * 0.4;
      const alpha = Math.max(0, effect.timer / 1.2);
      ctx.save();
      ctx.translate(effect.x, effect.y);
      ctx.scale(scale, scale);
      ctx.rotate(Math.sin(progress * Math.PI) * 0.1);
      ctx.font = '42px "Baloo 2", "Fredoka One", cursive';
      ctx.fillStyle = `rgba(255, 229, 133, ${alpha})`;
      ctx.strokeStyle = `rgba(255, 105, 180, ${alpha * 0.85})`;
      ctx.lineWidth = 4;
      ctx.strokeText('NICE!', 0, -20);
      ctx.fillText('NICE!', 0, -20);
      ctx.restore();
    });

    ctx.restore();
  }

  private handleCheckpointSelection(): void {
    if (this.hardcoreMode) {
      return;
    }
    const button = this.checkpointButtons[this.checkpointSelectionIndex];
    if (!button) return;

    const targetLevel = this.pendingNextLevel ?? this.currentLevel + 1;

    if (button.id === 'checkpoint-save') {
      if (this.pendingCheckpointLevel !== null) {
        this.checkpointLevel = this.pendingCheckpointLevel;
        this.storedCheckpointLevel = this.checkpointLevel;
        saveCheckpoint(this.checkpointLevel);
        this.refreshCheckpointState();
      }
    } else if (button.id === 'checkpoint-ignore') {
      this.pendingCheckpointLevel = null;
    }

    this.startNextLevel(targetLevel, { resetStats: false, useCheckpointLoadout: true });
  }

  private renderCheckpointOverlay(): void {
    const cx = (ARENA.left + ARENA.right) / 2;
    const cy = ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * 0.4;

    this.ctx.save();
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    this.ctx.fillRect(ARENA.left, ARENA.ceiling, ARENA.right - ARENA.left, ARENA.floor - ARENA.ceiling);

    this.ctx.save();
    this.ctx.font = '64px "Baloo 2", "Fredoka One", cursive';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
    this.ctx.fillStyle = '#ffd166';
    this.ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    this.ctx.lineWidth = 6;
    const headlineY = cy - 80;
    this.ctx.strokeText('CONGRATULATIONS!', cx, headlineY);
    this.ctx.fillText('CONGRATULATIONS!', cx, headlineY);

    const glow = this.ctx.createLinearGradient(cx - 200, cy, cx + 200, cy + 40);
    glow.addColorStop(0, '#a18cff');
    glow.addColorStop(0.45, '#ffe08a');
    glow.addColorStop(1, '#ff77aa');
    this.ctx.font = '48px "Baloo 2", "Fredoka One", cursive';
    this.ctx.fillStyle = glow;
    this.ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    this.ctx.lineWidth = 4;
    const subtitle = 'You reached a checkpoint!';
    this.ctx.strokeText(subtitle, cx, cy);
    this.ctx.fillText(subtitle, cx, cy);
    this.ctx.restore();

    const buttonWidth = 360;
    const buttonHeight = 68;
    const spacing = 28;
    const buttons = this.checkpointButtons;

    this.checkpointButtonRects = [];

    buttons.forEach((button, index) => {
      const y = cy + 80 + index * (buttonHeight + spacing);
      const isSelected = index === this.checkpointSelectionIndex;

      this.ctx.save();
      this.ctx.translate(cx - buttonWidth / 2, y);
      this.ctx.fillStyle = isSelected ? '#ffbb3c' : 'rgba(0,0,0,0.35)';
      this.ctx.strokeStyle = isSelected ? '#ff9a3c' : 'rgba(255,255,255,0.2)';
      this.ctx.lineWidth = isSelected ? 5 : 3;
      this.ctx.beginPath();
      this.ctx.roundRect(0, 0, buttonWidth, buttonHeight, 22);
      this.ctx.fill();
      this.ctx.stroke();

      this.ctx.font = '36px "Baloo 2", "Fredoka One", cursive';
      this.ctx.fillStyle = isSelected ? '#2f2a3a' : '#f7f7f7';
      this.ctx.textAlign = 'center';
      this.ctx.textBaseline = 'middle';
      this.ctx.fillText(button.label.toUpperCase(), buttonWidth / 2, buttonHeight / 2);
      this.ctx.restore();

      this.checkpointButtonRects.push({
        x: cx - buttonWidth / 2,
        y,
        width: buttonWidth,
        height: buttonHeight,
      });
    });

    this.ctx.restore();
  }

  private startNextLevel(level: number, options: { resetStats: boolean; useCheckpointLoadout: boolean }): void {
    this.pendingNextLevel = null;
    this.pendingCheckpointLevel = null;
    this.currentLevel = level;
    this.beginCountdown({ resetStats: options.resetStats, useCheckpointLoadout: options.useCheckpointLoadout });
  }

  private preparePostLevelSequence(): void {
    this.pendingNextLevel = this.currentLevel + 1;
    if (!this.hardcoreMode && this.pendingNextLevel % 5 === 0) {
      this.pendingCheckpointLevel = this.pendingNextLevel;
    } else {
      this.pendingCheckpointLevel = null;
    }
    this.phase = 'won';
    this.winSelectionIndex = 0;
    this.winButtonRects = [];
  }

  private refreshCheckpointState(): void {
    const checkpoint = getCheckpoint();
    this.storedCheckpointLevel = checkpoint ? checkpoint.level : null;
    this.checkpointLevel = this.storedCheckpointLevel;
  }

  private clearActivePowerupEffects(): void {
    this.barbedWires = [];
    this.lightningBarrier = null;
    this.bubbles.setLightningBarrier(null);
    this.shieldState = null;
  }

  private handlePauseSelection(): void {
    const button = this.pauseButtons[this.pauseSelection];
    if (!button) return;

    if (button.id === 'resume') {
      this.resumeFromPause();
    } else if (button.id === 'menu') {
      this.goToMainMenuFromGame();
    }
  }

  private getPlayerCollisionSurfaces(): CollisionSurface[] {
    return this.geometry.getCollisionSurfaces();
  }
}
