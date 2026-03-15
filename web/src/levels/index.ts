import { ARENA, BUBBLE_CONFIG } from '../constants';
import type { SurfaceDefinition, LevelMovingPlatform } from './geometry';

const ARENA_WIDTH = ARENA.right - ARENA.left;
const ARENA_HEIGHT = ARENA.floor - ARENA.ceiling;

function createMidPlatform(id: string, yRatio = 0.4): SurfaceDefinition {
  const width = ARENA_WIDTH * 0.45;
  const height = ARENA_HEIGHT * 0.07;
  const x = ARENA.left + ARENA_WIDTH * 0.5 - width / 2;
  const y = ARENA.ceiling + ARENA_HEIGHT * yRatio;
  return {
    kind: 'hay-platform',
    id,
    rect: {
      x,
      y,
      width,
      height,
    },
  };
}

function createMidPlatformMover(id: string): LevelMovingPlatform {
  return {
    id,
    speed: ARENA_WIDTH / 8,
    bounds: {
      minX: ARENA.left + 24,
      maxX: ARENA.right - 24 - ARENA_WIDTH * 0.45,
    },
    rect: {
      y: ARENA.ceiling + ARENA_HEIGHT * 0.4,
      width: ARENA_WIDTH * 0.45,
      height: ARENA_HEIGHT * 0.07,
    },
  };
}

function createValleySlopes(): SurfaceDefinition[] {
  return [
    {
      kind: 'wood-slant',
      id: 'left-slope',
      leftX: ARENA.left,
      rightX: ARENA.left + ARENA_WIDTH * 0.4,
      angleDeg: 8,
      raiseSide: 'left',
    },
    {
      kind: 'wood-slant',
      id: 'right-slope',
      leftX: ARENA.right - ARENA_WIDTH * 0.4,
      rightX: ARENA.right,
      angleDeg: 8,
      raiseSide: 'right',
    },
  ];
}

export interface LevelDefinition {
  id: number;
  name: string;
  surfaces: SurfaceDefinition[];
  initialBubbles: Array<{ size: 'XL' | 'L' | 'M' | 'S' | 'XS'; x: number; y: number; direction: -1 | 1; speedScale?: number }>;
  timedSpawns?: Array<{ time: number; size: 'XL' | 'L' | 'M' | 'S' | 'XS'; x: number; y?: number; direction: -1 | 1; speedScale?: number }>;
  movingPlatforms?: Array<{ id: string; speed: number; bounds: { minX: number; maxX: number }; rect: { y: number; width: number; height: number } }>;
  playerSpawn?: { x: number; y?: number };
}

const levelOne: LevelDefinition = {
  id: 1,
  name: 'Starter Hop',
  surfaces: [],
  initialBubbles: [
    { size: 'M', x: 0.5, y: 0.35, direction: 1 },
  ],
};

const levelTwo: LevelDefinition = {
  id: 2,
  name: 'Big Swing',
  surfaces: [],
  initialBubbles: [
    { size: 'XL', x: 0.75, y: 0.3, direction: -1 },
  ],
};

const levelThree: LevelDefinition = {
  id: 3,
  name: 'Quad Drift',
  surfaces: [],
  initialBubbles: [
    { size: 'S', x: 0.42, y: 0.32, direction: -1, speedScale: 0.45 },
    { size: 'S', x: 0.47, y: 0.32, direction: -1, speedScale: 0.45 },
    { size: 'S', x: 0.58, y: 0.32, direction: 1, speedScale: 0.45 },
    { size: 'S', x: 0.63, y: 0.32, direction: 1, speedScale: 0.45 },
  ],
};

const levelFour: LevelDefinition = {
  id: 4,
  name: 'Double Trouble',
  surfaces: [],
  initialBubbles: [
    { size: 'M', x: 0.3, y: 0.3, direction: -1, speedScale: 1.35 },
    { size: 'XL', x: 0.7, y: 0.3, direction: 1, speedScale: 1.35 },
  ],
};

const levelFive: LevelDefinition = {
  id: 5,
  name: 'Balcony Bounce',
  surfaces: [createMidPlatform('mid-platform')],
  initialBubbles: [
    { size: 'M', x: 0.5, y: 0.32, direction: 1 },
  ],
};

const levelSix: LevelDefinition = {
  id: 6,
  name: 'Balcony Bash',
  surfaces: levelFive.surfaces,
  initialBubbles: [
    { size: 'XL', x: 0.5, y: 0.32, direction: 1, speedScale: 1.5 },
  ],
};

const levelSeven: LevelDefinition = {
  id: 7,
  name: 'Balcony Duet',
  surfaces: levelFive.surfaces,
  initialBubbles: [
    { size: 'M', x: 0.35, y: 0.32, direction: 1 },
    { size: 'M', x: 0.65, y: 0.32, direction: -1 },
  ],
  timedSpawns: [
    { time: 6, size: 'S', x: 0.5, direction: 1 },
  ],
};

const levelEight: LevelDefinition = {
  id: 8,
  name: 'Twin Ledges',
  surfaces: [
    {
      kind: 'hay-platform',
      id: 'ledge-left',
      rect: {
        x: ARENA.left + (ARENA.right - ARENA.left) * 0.2 - (ARENA.right - ARENA.left) * 0.055,
        y: ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * 0.5,
        width: (ARENA.right - ARENA.left) * 0.11,
        height: (ARENA.floor - ARENA.ceiling) * 0.06,
      },
    },
    {
      kind: 'hay-platform',
      id: 'ledge-right',
      rect: {
        x: ARENA.left + (ARENA.right - ARENA.left) * 0.8 - (ARENA.right - ARENA.left) * 0.055,
        y: ARENA.ceiling + (ARENA.floor - ARENA.ceiling) * 0.5,
        width: (ARENA.right - ARENA.left) * 0.11,
        height: (ARENA.floor - ARENA.ceiling) * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'M', x: 0.2, y: 0.32, direction: 1 },
  ],
  timedSpawns: [
    { time: 5.8, size: 'S', x: 0.2, direction: 1 },
    { time: 5.8, size: 'S', x: 0.8, direction: -1 },
  ],
};

const levelNine: LevelDefinition = {
  id: 9,
  name: 'Glide & Strike',
  surfaces: [createMidPlatform('moving-ledge')],
  initialBubbles: [
    { size: 'XL', x: 0.26, y: 0.32, direction: -1 },
  ],
  movingPlatforms: [createMidPlatformMover('moving-ledge')],
};

const levelTen: LevelDefinition = {
  id: 10,
  name: 'Valley Roll',
  surfaces: createValleySlopes(),
  initialBubbles: [
    { size: 'L', x: 0.55, y: 0.35, direction: 1, speedScale: 1.25 },
  ],
};

const levelEleven: LevelDefinition = {
  id: 11,
  name: 'Valley Duo',
  surfaces: createValleySlopes(),
  initialBubbles: [
    { size: 'M', x: 0.2, y: 0.32, direction: 1 },
    { size: 'M', x: 0.8, y: 0.32, direction: -1 },
  ],
  timedSpawns: [
    { time: 20, size: 'M', x: 0.85, direction: -1 },
  ],
};

const levelTwelve: LevelDefinition = {
  id: 12,
  name: 'Valley Perch',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'hay-platform',
      id: 'center-platform',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.18,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.42,
        width: ARENA_WIDTH * 0.36,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'M', x: 0.25, y: 0.32, direction: 1 },
    { size: 'M', x: 0.75, y: 0.32, direction: -1 },
  ],
};

const levelThirteen: LevelDefinition = {
  id: 13,
  name: 'Valley Steps',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'hay-platform',
      id: 'left-step',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.35 - ARENA_WIDTH * 0.09,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.45,
        width: ARENA_WIDTH * 0.18,
        height: ARENA_HEIGHT * 0.05,
      },
    },
    {
      kind: 'hay-platform',
      id: 'right-step',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.65 - ARENA_WIDTH * 0.09,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.45,
        width: ARENA_WIDTH * 0.18,
        height: ARENA_HEIGHT * 0.05,
      },
    },
  ],
  initialBubbles: [
    { size: 'S', x: 0.22, y: 0.32, direction: 1 },
    { size: 'S', x: 0.3, y: 0.32, direction: 1 },
    { size: 'S', x: 0.7, y: 0.32, direction: -1 },
    { size: 'S', x: 0.78, y: 0.32, direction: -1 },
  ],
};

const levelFourteen: LevelDefinition = {
  id: 14,
  name: 'Valley Glider',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'hay-platform',
      id: 'glide-platform',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.18,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.42,
        width: ARENA_WIDTH * 0.36,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'XL', x: 0.8, y: 0.3, direction: -1 },
  ],
  movingPlatforms: [
    {
      id: 'glide-platform',
      speed: ARENA_WIDTH / 10,
      bounds: {
        minX: ARENA.left + ARENA_WIDTH * 0.32,
        maxX: ARENA.left + ARENA_WIDTH * 0.68,
      },
      rect: {
        y: ARENA.ceiling + ARENA_HEIGHT * 0.42,
        width: ARENA_WIDTH * 0.36,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
};

const levelFifteen: LevelDefinition = {
  id: 15,
  name: 'Gate Pressure',
  surfaces: [
    {
      kind: 'brick-gate',
      id: 'center-gate',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.06,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.12,
        height: ARENA_HEIGHT,
      },
      openDuration: 3,
      closedDuration: 3,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
  ],
  initialBubbles: [
    { size: 'M', x: 0.25, y: 0.32, direction: 1, speedScale: 1.4 },
  ],
  playerSpawn: { x: 0.67 },
};

const levelSixteen: LevelDefinition = {
  id: 16,
  name: 'Twin Gate Crushers',
  surfaces: levelFifteen.surfaces,
  initialBubbles: [
    { size: 'L', x: 0.2, y: 0.32, direction: 1 },
    { size: 'L', x: 0.8, y: 0.32, direction: -1 },
  ],
  playerSpawn: { x: 0.83 },
};

const levelSeventeen: LevelDefinition = {
  id: 17,
  name: 'Gate Corridors',
  surfaces: [
    {
      kind: 'brick-gate',
      id: 'gate-left',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.33 - ARENA_WIDTH * 0.06,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.12,
        height: ARENA_HEIGHT,
      },
      openDuration: 3,
      closedDuration: 3,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
    {
      kind: 'brick-gate',
      id: 'gate-right',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.67 - ARENA_WIDTH * 0.06,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.12,
        height: ARENA_HEIGHT,
      },
      openDuration: 3,
      closedDuration: 3,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
  ],
  initialBubbles: [
    { size: 'S', x: 0.17, y: 0.32, direction: 1 },
    { size: 'S', x: 0.5, y: 0.32, direction: 1 },
    { size: 'S', x: 0.83, y: 0.32, direction: -1 },
  ],
  playerSpawn: { x: 0.83 },
};

const levelEighteen: LevelDefinition = {
  id: 18,
  name: 'Gated Ledges',
  surfaces: [
    ...levelSeventeen.surfaces,
    {
      kind: 'hay-platform',
      id: 'corridor-right-platform',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.83 - ARENA_WIDTH * 0.08,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.6,
        width: ARENA_WIDTH * 0.16,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'M', x: 0.17, y: 0.32, direction: 1 },
    { size: 'S', x: 0.83, y: 0.32, direction: -1 },
  ],
  timedSpawns: [
    { time: 10, size: 'S', x: 0.5, direction: 1 },
  ],
  playerSpawn: { x: 0.83 },
};

const levelNineteen: LevelDefinition = {
  id: 19,
  name: 'Layered Gates',
  surfaces: [
    ...levelSeventeen.surfaces,
    {
      kind: 'hay-platform',
      id: 'corridor-left-platform',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.17 - ARENA_WIDTH * 0.08,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.55,
        width: ARENA_WIDTH * 0.16,
        height: ARENA_HEIGHT * 0.06,
      },
    },
    {
      kind: 'hay-platform',
      id: 'corridor-right-platform-upper',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.83 - ARENA_WIDTH * 0.08,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.6,
        width: ARENA_WIDTH * 0.16,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'S', x: 0.17, y: 0.32, direction: 1 },
    { size: 'S', x: 0.5, y: 0.32, direction: 1 },
    { size: 'M', x: 0.83, y: 0.32, direction: -1 },
  ],
  timedSpawns: [
    { time: 10, size: 'M', x: 0.5, direction: 1 },
  ],
  playerSpawn: { x: 0.83 },
};

const levelTwenty: LevelDefinition = {
  id: 20,
  name: 'Valley Pillar',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'hay-platform',
      id: 'tall-pillar',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.025,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.25,
        width: ARENA_WIDTH * 0.05,
        height: ARENA_HEIGHT * 0.5,
      },
    },
  ],
  initialBubbles: [
    { size: 'M', x: 0.2, y: 0.32, direction: 1 },
  ],
};

const levelTwentyOne: LevelDefinition = {
  id: 21,
  name: 'Pillar Twins',
  surfaces: levelTwenty.surfaces,
  initialBubbles: [
    { size: 'M', x: 0.18, y: 0.35, direction: 1 },
    { size: 'M', x: 0.82, y: 0.28, direction: -1 },
  ],
};

const levelTwentyTwo: LevelDefinition = {
  id: 22,
  name: 'Gate Twins',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'brick-gate',
      id: 'center-gate-pillars',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.06,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.12,
        height: ARENA_HEIGHT,
      },
      openDuration: 3,
      closedDuration: 3,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
  ],
  initialBubbles: [
    { size: 'M', x: 0.18, y: 0.35, direction: 1 },
    { size: 'M', x: 0.82, y: 0.28, direction: -1 },
  ],
};

const levelTwentyThree: LevelDefinition = {
  id: 23,
  name: 'Pillar Sentinel',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'hay-platform',
      id: 'tall-pillar',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.025,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.25,
        width: ARENA_WIDTH * 0.05,
        height: ARENA_HEIGHT * 0.5,
      },
    },
    {
      kind: 'hay-platform',
      id: 'left-hay-bar',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.2 - ARENA_WIDTH * 0.11,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.5,
        width: ARENA_WIDTH * 0.22,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'XL', x: 0.78, y: 0.3, direction: -1 },
  ],
  playerSpawn: { x: 0.18 },
};

const levelTwentyFour: LevelDefinition = {
  id: 24,
  name: 'Gate Sentinel',
  surfaces: [
    ...createValleySlopes(),
    {
      kind: 'brick-gate',
      id: 'center-gate-sentinel',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.5 - ARENA_WIDTH * 0.06,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.12,
        height: ARENA_HEIGHT,
      },
      openDuration: 3,
      closedDuration: 3,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
    {
      kind: 'hay-platform',
      id: 'left-hay-bar',
      rect: {
        x: ARENA.left + ARENA_WIDTH * 0.2 - ARENA_WIDTH * 0.11,
        y: ARENA.ceiling + ARENA_HEIGHT * 0.5,
        width: ARENA_WIDTH * 0.22,
        height: ARENA_HEIGHT * 0.06,
      },
    },
  ],
  initialBubbles: [
    { size: 'XL', x: 0.78, y: 0.3, direction: -1 },
  ],
  playerSpawn: { x: 0.18 },
};

const levelTwentyFive: LevelDefinition = (() => {
  const gapWidth = BUBBLE_CONFIG.XL.radius * 2 * 1.1;
  const valleySlopes = createValleySlopes();
  const centerX = ARENA.left + ARENA_WIDTH * 0.5;
  const bottomGapLeft = centerX - gapWidth / 2;
  const bottomGapRight = centerX + gapWidth / 2;
  const platformLength = ARENA_WIDTH * 0.21;
  const platformHeight = ARENA_HEIGHT * 0.06;
  const pivotY = ARENA.ceiling + ARENA_HEIGHT * 0.5;
  const pivotTopY = pivotY - platformHeight;

  const collisionWidth = platformLength;
  const collisionHeight = platformHeight;

  return {
    id: 25,
    name: 'Hay Funnel',
    surfaces: [
      ...valleySlopes,
      {
        kind: 'hay-platform',
        id: 'funnel-left',
        rect: {
          x: bottomGapLeft - platformLength,
          y: pivotTopY,
          width: platformLength,
          height: platformHeight,
        },
        pivot: { x: bottomGapLeft - platformLength / 2, y: pivotTopY + platformHeight / 2 },
        rotationDeg: 45,
        collisionRect: {
          x: bottomGapLeft - collisionWidth,
          y: pivotTopY,
          width: collisionWidth,
          height: collisionHeight,
        },
      },
      {
        kind: 'hay-platform',
        id: 'funnel-right',
        rect: {
          x: bottomGapRight,
          y: pivotTopY,
          width: platformLength,
          height: platformHeight,
        },
        pivot: { x: bottomGapRight + platformLength / 2, y: pivotTopY + platformHeight / 2 },
        rotationDeg: -45,
        collisionRect: {
          x: bottomGapRight,
          y: pivotTopY,
          width: collisionWidth,
          height: collisionHeight,
        },
      },
    ],
    initialBubbles: [
      { size: 'M', x: 0.5, y: 0.18, direction: 1 },
    ],
    playerSpawn: { x: 0.5 },
  } satisfies LevelDefinition;
})();

const levelTwentySix: LevelDefinition = {
  id: 26,
  name: 'Funnel Sprouts',
  surfaces: levelTwentyFive.surfaces,
  initialBubbles: [
    { size: 'S', x: 0.2, y: 0.24, direction: -1 },
    { size: 'S', x: 0.8, y: 0.24, direction: 1 },
  ],
  timedSpawns: [
    { time: 10, size: 'M', x: 0.7, direction: -1 },
  ],
  playerSpawn: levelTwentyFive.playerSpawn,
};

const levelTwentySeven: LevelDefinition = {
  id: 27,
  name: 'Funnel Clash',
  surfaces: levelTwentySix.surfaces,
  initialBubbles: [
    { size: 'M', x: 0.25, y: 0.28, direction: 1 },
    { size: 'M', x: 0.75, y: 0.28, direction: -1 },
  ],
  playerSpawn: levelTwentyFive.playerSpawn,
};

const levelTwentyEight: LevelDefinition = (() => {
  const base = createValleySlopes().map((surface) => {
    if (surface.kind === 'wood-slant') {
      return {
        ...surface,
        angleDeg: 12,
      } satisfies SurfaceDefinition;
    }
    return surface;
  }) satisfies SurfaceDefinition[];

  return {
    id: 28,
    name: 'Funnel Drift',
    surfaces: [
      ...base,
      ...levelTwentyFive.surfaces.filter((surface) => surface.id === 'funnel-left' || surface.id === 'funnel-right'),
    ],
    initialBubbles: [
      { size: 'S', x: 0.45, y: 0.24, direction: -1 },
      { size: 'S', x: 0.55, y: 0.24, direction: 1 },
    ],
    timedSpawns: [
      { time: 2, size: 'M', x: 0.8, direction: -1 },
      { time: 20, size: 'M', x: 0.28, direction: 1 },
    ],
    playerSpawn: levelTwentyFive.playerSpawn,
  } satisfies LevelDefinition;
})();

const levelTwentyNine: LevelDefinition = {
  id: 29,
  name: 'Funnel Cascade',
  surfaces: levelTwentyEight.surfaces,
  initialBubbles: [
    { size: 'S', x: 0.2, y: 0.24, direction: -1 },
    { size: 'S', x: 0.8, y: 0.24, direction: 1 },
  ],
  timedSpawns: [
    { time: 10, size: 'S', x: 0.4, direction: 1 },
    { time: 10, size: 'S', x: 0.6, direction: -1 },
    { time: 30, size: 'S', x: 0.2, direction: 1 },
    { time: 30, size: 'S', x: 0.8, direction: -1 },
  ],
  playerSpawn: levelTwentyFive.playerSpawn,
};

const gateGauntletBase = (() => {
  const leftGateX = ARENA.left + ARENA_WIDTH * 0.25 - ARENA_WIDTH * 0.05;
  const rightGateX = ARENA.left + ARENA_WIDTH * 0.75 - ARENA_WIDTH * 0.05;
  const gap = BUBBLE_CONFIG.XL.radius * 2 * 1.1;
  const gapNormalised = gap / ARENA_WIDTH;
  const leftTipNormalised = 0.5 - gapNormalised / 2;
  const rightTipNormalised = 0.5 + gapNormalised / 2;
  const baseFunnelWidth = ARENA_WIDTH * 0.055;
  const funnelWidth = baseFunnelWidth * 1.25;
  const funnelHeight = ARENA_HEIGHT * 0.06;
  const funnelBaseY = ARENA.ceiling + ARENA_HEIGHT * 0.5 - funnelHeight;
  const centralSpanWidth = ARENA_WIDTH * 0.2;
  const centralSpanHeight = Math.tan((15 * Math.PI) / 180) * centralSpanWidth;
  const centralApexY = ARENA.floor - centralSpanHeight;

  const surfaces = [
    {
      kind: 'brick-gate',
      id: 'gate-left-30',
      rect: {
        x: leftGateX,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.1,
        height: ARENA_HEIGHT,
      },
      openDuration: 3,
      closedDuration: 3,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
    {
      kind: 'brick-gate',
      id: 'gate-right-30',
      rect: {
        x: rightGateX,
        y: ARENA.ceiling,
        width: ARENA_WIDTH * 0.1,
        height: ARENA_HEIGHT,
      },
      openDuration: 3.75,
      closedDuration: 3.75,
      openGapHeight: ARENA_HEIGHT * 0.55,
      transitionDuration: 0.35,
      initialState: 'closed',
    },
    {
      kind: 'wood-slant',
      id: 'slant-left-edge',
      leftX: ARENA.left,
      rightX: ARENA.left + ARENA_WIDTH * 0.2,
      angleDeg: 30,
      raiseSide: 'left',
    },
    {
      kind: 'wood-slant',
      id: 'slant-left-center',
      leftX: leftGateX + ARENA_WIDTH * 0.1,
      rightX: ARENA.left + ARENA_WIDTH * 0.5,
      angleDeg: 15,
      raiseSide: 'right',
    },
    {
      kind: 'wood-slant',
      id: 'slant-right-center',
      leftX: ARENA.left + ARENA_WIDTH * 0.5,
      rightX: rightGateX,
      angleDeg: 15,
      raiseSide: 'left',
    },
    {
      kind: 'wood-slant',
      id: 'slant-right-edge',
      leftX: ARENA.left + ARENA_WIDTH * 0.8,
      rightX: ARENA.right,
      angleDeg: 30,
      raiseSide: 'right',
    },
    {
      kind: 'hay-platform',
      id: 'funnel-left-30',
      rect: {
        x: ARENA.left + ARENA_WIDTH * leftTipNormalised - funnelWidth,
        y: funnelBaseY,
        width: funnelWidth,
        height: funnelHeight,
      },
      pivot: {
        x: ARENA.left + ARENA_WIDTH * leftTipNormalised - funnelWidth / 2,
        y: funnelBaseY + funnelHeight / 2,
      },
      rotationDeg: 45,
      collisionRect: {
        x: ARENA.left + ARENA_WIDTH * leftTipNormalised - funnelWidth,
        y: funnelBaseY,
        width: funnelWidth,
        height: funnelHeight,
      },
    },
    {
      kind: 'hay-platform',
      id: 'funnel-right-30',
      rect: {
        x: ARENA.left + ARENA_WIDTH * rightTipNormalised,
        y: funnelBaseY,
        width: funnelWidth,
        height: funnelHeight,
      },
      pivot: {
        x: ARENA.left + ARENA_WIDTH * rightTipNormalised + funnelWidth / 2,
        y: funnelBaseY + funnelHeight / 2,
      },
      rotationDeg: -45,
      collisionRect: {
        x: ARENA.left + ARENA_WIDTH * rightTipNormalised,
        y: funnelBaseY,
        width: funnelWidth,
        height: funnelHeight,
      },
    },
  ] satisfies SurfaceDefinition[];

  return {
    surfaces,
    spawnY: centralApexY,
  };
})();

const gateGauntletSurfaces = gateGauntletBase.surfaces;
const gateGauntletSpawnY = gateGauntletBase.spawnY;

const levelThirty: LevelDefinition = {
  id: 30,
  name: 'Gate Gauntlet',
  surfaces: gateGauntletSurfaces,
  initialBubbles: [
    { size: 'S', x: 0.15, y: 0.25, direction: 1 },
  ],
  playerSpawn: {
    x: 0.5,
    y: gateGauntletSpawnY,
  },
};

const levelThirtyOne: LevelDefinition = {
  id: 31,
  name: 'Gate Gauntlet II',
  surfaces: gateGauntletSurfaces,
  initialBubbles: [
    { size: 'S', x: 0.15, y: 0.25, direction: 1 },
    { size: 'S', x: 0.85, y: 0.25, direction: -1 },
  ],
  playerSpawn: {
    x: 0.5,
    y: gateGauntletSpawnY,
  },
};

const levelThirtyTwo: LevelDefinition = {
  id: 32,
  name: 'Gate Gauntlet III',
  surfaces: gateGauntletSurfaces,
  initialBubbles: [
    { size: 'L', x: 0.85, y: 0.25, direction: -1, speedScale: 0.85 },
  ],
  playerSpawn: {
    x: 0.5,
    y: gateGauntletSpawnY,
  },
};

const levelThirtyThree: LevelDefinition = {
  id: 33,
  name: 'Gate Gauntlet IV',
  surfaces: gateGauntletSurfaces,
  initialBubbles: [
    { size: 'M', x: 0.5, y: 0.25, direction: -1 },
    { size: 'XS', x: 0.85, y: 0.25, direction: -1 },
    { size: 'XS', x: 0.15, y: 0.25, direction: 1 },
  ],
  timedSpawns: Array.from({ length: 12 }, (_, index) => ({
    time: 15,
    size: 'XS',
    x: index % 2 === 0 ? 0.2 : 0.8,
    direction: index % 2 === 0 ? 1 : -1,
  })),
  playerSpawn: {
    x: 0.5,
    y: gateGauntletSpawnY,
  },
};

const levelThirtyFour: LevelDefinition = {
  id: 34,
  name: 'Gate Gauntlet V',
  surfaces: gateGauntletSurfaces,
  initialBubbles: [
    { size: 'XL', x: 0.2, y: 0.25, direction: -1 },
  ],
  playerSpawn: {
    x: 0.5,
    y: gateGauntletSpawnY,
  },
};

const LEVELS: LevelDefinition[] = [
  levelOne,
  levelTwo,
  levelThree,
  levelFour,
  levelFive,
  levelSix,
  levelSeven,
  levelEight,
  levelNine,
  levelTen,
  levelEleven,
  levelTwelve,
  levelThirteen,
  levelFourteen,
  levelFifteen,
  levelSixteen,
  levelSeventeen,
  levelEighteen,
  levelNineteen,
  levelTwenty,
  levelTwentyOne,
  levelTwentyTwo,
  levelTwentyThree,
  levelTwentyFour,
  levelTwentyFive,
  levelTwentySix,
  levelTwentySeven,
  levelTwentyEight,
  levelTwentyNine,
  levelThirty,
  levelThirtyOne,
  levelThirtyTwo,
  levelThirtyThree,
  levelThirtyFour,
];

export function getLevelDefinition(level: number): LevelDefinition {
  if (LEVELS.length === 0) {
    throw new Error('No levels defined');
  }
  const index = Math.min(Math.max(level, 1), LEVELS.length) - 1;
  return LEVELS[index];
}

export function getLevelCount(): number {
  return LEVELS.length;
}

export function getMovingPlatforms(level: LevelDefinition): LevelMovingPlatform[] {
  return level.movingPlatforms ?? [];
}
