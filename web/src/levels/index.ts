import { ARENA, BUBBLE_CONFIG } from '../constants';
import type { SurfaceDefinition, LevelMovingPlatform } from './geometry';
import { clamp } from '../utils/math';

const ARENA_WIDTH = ARENA.right - ARENA.left;
const ARENA_HEIGHT = ARENA.floor - ARENA.ceiling;

function cloneSurface(surface: SurfaceDefinition, idOverride?: string): SurfaceDefinition {
  switch (surface.kind) {
    case 'hay-platform':
      return {
        ...surface,
        id: idOverride ?? surface.id,
        rect: { ...surface.rect },
        pivot: surface.pivot ? { ...surface.pivot } : undefined,
        collisionRect: surface.collisionRect ? { ...surface.collisionRect } : undefined,
      } satisfies SurfaceDefinition;
    case 'wood-slant':
      return {
        ...surface,
        id: idOverride ?? surface.id,
      } satisfies SurfaceDefinition;
    case 'brick-gate':
      return {
        ...surface,
        id: idOverride ?? surface.id,
        rect: { ...surface.rect },
      } satisfies SurfaceDefinition;
    case 'floor-pad':
      return {
        ...surface,
        id: idOverride ?? surface.id,
        rect: { ...surface.rect },
      } satisfies SurfaceDefinition;
    default:
      return surface;
  }
}

function cloneSurfacesWithCenterId(
  base: LevelDefinition,
  baseCenterId: string,
  newCenterId: string,
): { surfaces: SurfaceDefinition[]; center: Extract<SurfaceDefinition, { kind: 'hay-platform' } | undefined> } {
  const surfaces = base.surfaces.map((surface) =>
    surface.kind === 'hay-platform' && surface.id === baseCenterId
      ? cloneSurface(surface, newCenterId)
      : cloneSurface(surface),
  );

  const initialBubbles = base.initialBubbles.map((bubble) => ({ ...bubble }));
  const timedSpawns = base.timedSpawns?.map((spawn) => ({ ...spawn }));

  const center = surfaces.find(
    (surface): surface is Extract<typeof surface, { kind: 'hay-platform'; id: string }> =>
      surface.kind === 'hay-platform' && surface.id === newCenterId,
  );

  return { surfaces, center, initialBubbles, timedSpawns } as const;
}

function createVerticalCenterLevel(
  baseSurfaces: SurfaceDefinition[],
  baseInitialBubbles: LevelDefinition['initialBubbles'],
  baseTimedSpawns: LevelDefinition['timedSpawns'],
  center: Extract<SurfaceDefinition, { kind: 'hay-platform' }> | undefined,
  newId: number,
  newName: string,
  playerSpawn?: { x: number; y?: number },
): LevelDefinition {
  const movingPlatforms: LevelMovingPlatform[] = center
    ? [
        {
          id: center.id,
          speed: ARENA_HEIGHT / 20,
          axis: 'vertical',
          bounds: {
            minY: center.rect.y,
            maxY: ARENA.floor - ARENA_HEIGHT * 0.30,
          },
          rect: {
            x: center.rect.x,
            y: center.rect.y,
            width: center.rect.width,
            height: center.rect.height,
          },
          startX: center.rect.x,
          startY: center.rect.y,
          initialDirection: -1,
        },
      ]
    : [];

  return {
    id: newId,
    name: newName,
    surfaces: baseSurfaces,
    initialBubbles: baseInitialBubbles,
    timedSpawns: baseTimedSpawns,
    movingPlatforms,
    playerSpawn,
  } satisfies LevelDefinition;
}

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
  extraTime?: number;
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
const gateGauntletGateWidth = ARENA_WIDTH * 0.1;
const gateGauntletLeftGateX = ARENA.left + ARENA_WIDTH * 0.25 - gateGauntletGateWidth / 2;
const gateGauntletRightGateX = ARENA.left + ARENA_WIDTH * 0.75 - gateGauntletGateWidth / 2;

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
  surfaces: [
    ...gateGauntletSurfaces,
    {
      kind: 'hay-platform',
      id: 'gate-channel-left-cap-34',
      rect: {
        x: ARENA.left,
        y: ARENA.ceiling,
        width: (ARENA_WIDTH * 0.5 - gateGauntletGateWidth) / 2,
        height: (ARENA_HEIGHT * 0.06) / 2,
      },
    },
    {
      kind: 'hay-platform',
      id: 'gate-channel-center-cap-34',
      rect: {
        x: gateGauntletLeftGateX + gateGauntletGateWidth,
        y: ARENA.ceiling,
        width: gateGauntletRightGateX - (gateGauntletLeftGateX + gateGauntletGateWidth),
        height: (ARENA_HEIGHT * 0.06) / 2,
      },
    },
    {
      kind: 'hay-platform',
      id: 'gate-channel-right-cap-34',
      rect: {
        x: gateGauntletRightGateX + gateGauntletGateWidth,
        y: ARENA.ceiling,
        width: ARENA.right - (gateGauntletRightGateX + gateGauntletGateWidth),
        height: (ARENA_HEIGHT * 0.06) / 2,
      },
    },
  ],
  initialBubbles: [
    { size: 'XL', x: 0.2, y: 0.25, direction: -1 },
  ],
  playerSpawn: {
    x: 0.5,
    y: gateGauntletSpawnY,
  },
};

const levelThirtyFive: LevelDefinition = (() => {
  const platformWidth = ARENA_WIDTH * 0.25;
  const platformHeight = ARENA_HEIGHT * 0.06;

  const createPlatform = (id: string, centerRatio: number, heightRatio: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatio - platformWidth / 2,
      y: ARENA.ceiling + ARENA_HEIGHT * heightRatio,
      width: platformWidth,
      height: platformHeight,
    },
  });

  const spawnDefinitions = [
    { id: 'hay-left', center: 1 / 6, heightRatio: 0.6 },
    { id: 'hay-center', center: 0.5, heightRatio: 0.425 },
    { id: 'hay-right', center: 5 / 6, heightRatio: 0.25 },
  ] as const;

  const surfaces = spawnDefinitions.map((def) => createPlatform(def.id, def.center, def.heightRatio));

  return {
    id: 35,
    name: 'Triple Hay Dash',
    surfaces,
    extraTime: 5,
    initialBubbles: [],
    timedSpawns: [
      {
        time: 5,
        size: 'XS',
        x: spawnDefinitions[2].center,
        y: spawnDefinitions[2].heightRatio - 0.05,
        direction: -1,
        speedScale: 1.2,
      },
      {
        time: 6,
        size: 'XS',
        x: spawnDefinitions[1].center,
        y: spawnDefinitions[1].heightRatio - 0.05,
        direction: -1,
        speedScale: 1.2,
      },
      {
        time: 7,
        size: 'XS',
        x: spawnDefinitions[0].center,
        y: spawnDefinitions[0].heightRatio - 0.05,
        direction: -1,
        speedScale: 1.2,
      },
    ],
  } satisfies LevelDefinition;
})();

const levelThirtySix: LevelDefinition = (() => {
  const platformWidth = ARENA_WIDTH * 0.25;
  const platformHeight = ARENA_HEIGHT * 0.06;

  const createPlatform = (id: string, centerRatio: number, heightRatio: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatio - platformWidth / 2,
      y: ARENA.ceiling + ARENA_HEIGHT * heightRatio,
      width: platformWidth,
      height: platformHeight,
    },
  });

  const spawnDefinitions = [
    { id: 'hay-left-36', center: 1 / 6, heightRatio: 0.6 },
    { id: 'hay-center-36', center: 0.5, heightRatio: 0.425 },
    { id: 'hay-right-36', center: 5 / 6, heightRatio: 0.25 },
  ] as const;

  const surfaces = spawnDefinitions.map((def) => createPlatform(def.id, def.center, def.heightRatio));

  return {
    id: 36,
    name: 'Triple Hay Encore',
    surfaces,
    extraTime: 3,
    initialBubbles: [],
    timedSpawns: [
      { time: 5, size: 'XS', x: spawnDefinitions[2].center, y: spawnDefinitions[2].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
      { time: 6, size: 'XS', x: spawnDefinitions[1].center, y: spawnDefinitions[1].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
      { time: 7, size: 'XS', x: spawnDefinitions[0].center, y: spawnDefinitions[0].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
      { time: 10, size: 'XS', x: spawnDefinitions[2].center, y: spawnDefinitions[2].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
      { time: 11, size: 'XS', x: spawnDefinitions[1].center, y: spawnDefinitions[1].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
      { time: 12, size: 'XS', x: spawnDefinitions[0].center, y: spawnDefinitions[0].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
    ],
  } satisfies LevelDefinition;
})();

const levelThirtySeven: LevelDefinition = (() => {
  const platformWidth = ARENA_WIDTH * 0.25;
  const platformHeight = ARENA_HEIGHT * 0.06;

  const createPlatform = (id: string, centerRatio: number, heightRatio: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatio - platformWidth / 2,
      y: ARENA.ceiling + ARENA_HEIGHT * heightRatio,
      width: platformWidth,
      height: platformHeight,
    },
  });

  const spawnDefinitions = [
    { id: 'hay-left-low-37', center: 1 / 6, heightRatio: 0.6 },
    { id: 'hay-center-mid-37', center: 0.5, heightRatio: 0.425 },
    { id: 'hay-right-high-37', center: 5 / 6, heightRatio: 0.25 },
    { id: 'hay-left-high-37', center: 1 / 6, heightRatio: 0.25 },
    { id: 'hay-right-low-37', center: 5 / 6, heightRatio: 0.6 },
  ] as const;

  const surfaces = spawnDefinitions.map((def) => createPlatform(def.id, def.center, def.heightRatio));

  return {
    id: 37,
    name: 'Triple Hay Array',
    surfaces,
    initialBubbles: [
      { size: 'S', x: spawnDefinitions[3].center, y: spawnDefinitions[3].heightRatio - 0.05, direction: 1, speedScale: 1.2 },
      { size: 'S', x: spawnDefinitions[2].center, y: spawnDefinitions[2].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
      { size: 'M', x: spawnDefinitions[1].center, y: spawnDefinitions[1].heightRatio - 0.05, direction: 1, speedScale: 1 },
    ],
    timedSpawns: [
      { time: 15, size: 'S', x: spawnDefinitions[0].center, y: spawnDefinitions[0].heightRatio - 0.05, direction: 1, speedScale: 1.2 },
      { time: 15, size: 'S', x: spawnDefinitions[4].center, y: spawnDefinitions[4].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
    ],
  } satisfies LevelDefinition;
})();

const levelThirtyEight: LevelDefinition = (() => {
  const platformWidth = ARENA_WIDTH * 0.25;
  const platformHeight = ARENA_HEIGHT * 0.06;
  const edgeMargin = ARENA_WIDTH * 0.02;
  const movingSpeed = ARENA_WIDTH / 12;

  const leftOuterCenterRatio = (edgeMargin + platformWidth / 2) / ARENA_WIDTH;
  const rightOuterCenterRatio = (ARENA_WIDTH - edgeMargin - platformWidth / 2) / ARENA_WIDTH;

  const createPlatform = (id: string, centerRatio: number, heightRatio: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatio - platformWidth / 2,
      y: ARENA.ceiling + ARENA_HEIGHT * heightRatio,
      width: platformWidth,
      height: platformHeight,
    },
  });

  const platformDefinitions = [
    { id: 'hay-left-low-38', center: leftOuterCenterRatio, heightRatio: 0.6, direction: 1 as const, movable: true, side: 'left' as const },
    { id: 'hay-center-mid-38', center: 0.5, heightRatio: 0.425, direction: 1 as const, movable: false, side: 'center' as const },
    { id: 'hay-right-high-38', center: rightOuterCenterRatio, heightRatio: 0.25, direction: -1 as const, movable: true, side: 'right' as const },
    { id: 'hay-left-high-38', center: leftOuterCenterRatio, heightRatio: 0.25, direction: 1 as const, movable: true, side: 'left' as const },
    { id: 'hay-right-low-38', center: rightOuterCenterRatio, heightRatio: 0.6, direction: -1 as const, movable: true, side: 'right' as const },
  ] as const;

  const surfaces = platformDefinitions.map((def) => createPlatform(def.id, def.center, def.heightRatio));

  const leftBounds = {
    minX: ARENA.left + edgeMargin,
    maxX: ARENA.left + ARENA_WIDTH * 0.5 - platformWidth,
  } satisfies { minX: number; maxX: number };

  const rightBounds = {
    minX: ARENA.left + ARENA_WIDTH * 0.5,
    maxX: ARENA.right - edgeMargin - platformWidth,
  } satisfies { minX: number; maxX: number };

  const movingPlatforms = platformDefinitions
    .filter((def) => def.movable)
    .map((def) => {
      const bounds = def.side === 'left' ? leftBounds : rightBounds;
      const y = ARENA.ceiling + ARENA_HEIGHT * def.heightRatio;
      const startX = def.side === 'left' ? bounds.minX : bounds.maxX;
      const initialDirection: 1 | -1 = def.side === 'left' ? 1 : -1;
      return {
        id: def.id,
        speed: movingSpeed,
        bounds,
        rect: {
          y,
          width: platformWidth,
          height: platformHeight,
        },
        startX,
        initialDirection,
      } satisfies LevelMovingPlatform;
    });

  const initialBubbles = [
    { size: 'L' as const, x: 0.5, y: 0.425 - 0.05, direction: 1, speedScale: 1 },
  ];

  const timedSpawns = [
    { time: 20, size: 'XS' as const, x: platformDefinitions[3].center, y: platformDefinitions[3].heightRatio - 0.05, direction: 1, speedScale: 1.2 },
    { time: 20, size: 'XS' as const, x: platformDefinitions[2].center, y: platformDefinitions[2].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
    { time: 20, size: 'XS' as const, x: platformDefinitions[0].center, y: platformDefinitions[0].heightRatio - 0.05, direction: 1, speedScale: 1.2 },
    { time: 20, size: 'XS' as const, x: platformDefinitions[4].center, y: platformDefinitions[4].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
  ];

  return {
    id: 38,
    name: 'Hay Convergence',
    surfaces,
    initialBubbles,
    timedSpawns,
    movingPlatforms,
  } satisfies LevelDefinition;
})();

const levelThirtyNine: LevelDefinition = (() => {
  const platformWidth = ARENA_WIDTH * 0.25;
  const platformHeight = ARENA_HEIGHT * 0.06;
  const edgeMargin = ARENA_WIDTH * 0.02;
  const movingSpeed = ARENA_WIDTH / 12;

  const leftOuterCenterRatio = (edgeMargin + platformWidth / 2) / ARENA_WIDTH;
  const rightOuterCenterRatio = (ARENA_WIDTH - edgeMargin - platformWidth / 2) / ARENA_WIDTH;

  const platformDefinitions = [
    { id: 'hay-left-low-39', center: leftOuterCenterRatio, heightRatio: 0.6, movable: true, side: 'left' as const },
    { id: 'hay-center-mid-39', center: 0.5, heightRatio: 0.425, movable: false, side: 'center' as const },
    { id: 'hay-right-high-39', center: rightOuterCenterRatio, heightRatio: 0.25, movable: true, side: 'right' as const },
    { id: 'hay-left-high-39', center: leftOuterCenterRatio, heightRatio: 0.25, movable: true, side: 'left' as const },
    { id: 'hay-right-low-39', center: rightOuterCenterRatio, heightRatio: 0.6, movable: true, side: 'right' as const },
  ] as const;

  const createPlatform = (id: string, centerRatio: number, heightRatio: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatio - platformWidth / 2,
      y: ARENA.ceiling + ARENA_HEIGHT * heightRatio,
      width: platformWidth,
      height: platformHeight,
    },
  });

  const surfaces = platformDefinitions.map((def) => createPlatform(def.id, def.center, def.heightRatio));

  const leftBounds = {
    minX: ARENA.left + edgeMargin,
    maxX: ARENA.left + ARENA_WIDTH * 0.5 - platformWidth,
  } satisfies { minX: number; maxX: number };

  const rightBounds = {
    minX: ARENA.left + ARENA_WIDTH * 0.5,
    maxX: ARENA.right - edgeMargin - platformWidth,
  } satisfies { minX: number; maxX: number };

  const movingPlatforms = platformDefinitions
    .filter((def) => def.movable)
    .map((def) => {
      const bounds = def.side === 'left' ? leftBounds : rightBounds;
      const y = ARENA.ceiling + ARENA_HEIGHT * def.heightRatio;
      const startX = def.side === 'left' ? bounds.minX : bounds.maxX;
      const initialDirection: 1 | -1 = def.side === 'left' ? 1 : -1;
      return {
        id: def.id,
        speed: movingSpeed,
        bounds,
        rect: {
          y,
          width: platformWidth,
          height: platformHeight,
        },
        startX,
        initialDirection,
      } satisfies LevelMovingPlatform;
    });

  return {
    id: 39,
    name: 'Hay Convergence II',
    surfaces,
    initialBubbles: [
      { size: 'XL', x: 0.5, y: platformDefinitions[1].heightRatio - 0.1, direction: -1, speedScale: 1 },
    ],
    timedSpawns: [
      { time: 30, size: 'S', x: platformDefinitions[3].center, y: platformDefinitions[3].heightRatio - 0.05, direction: 1, speedScale: 1.2 },
      { time: 30, size: 'S', x: platformDefinitions[2].center, y: platformDefinitions[2].heightRatio - 0.05, direction: -1, speedScale: 1.2 },
    ],
    movingPlatforms,
  } satisfies LevelDefinition;
})();

const levelForty: LevelDefinition = (() => {
  const centerPlatformWidth = ARENA_WIDTH * 0.5;
  const centerPlatformHeight = ARENA_HEIGHT * 0.06;
  const centerPlatformY = ARENA.floor - ARENA_HEIGHT * 0.50;
  const centerPlatformNormalized = (centerPlatformY - ARENA.ceiling) / ARENA_HEIGHT;
  const centerPlatform: SurfaceDefinition = {
    kind: 'hay-platform',
    id: 'hay-center-40',
    rect: {
      x: ARENA.left + ARENA_WIDTH * 0.5 - centerPlatformWidth / 2,
      y: centerPlatformY,
      width: centerPlatformWidth,
      height: centerPlatformHeight,
    },
  };

  const sideWidth = ARENA_WIDTH * 0.25;
  const sideHeight = ARENA_WIDTH * 0.25;

  const sideY = ARENA.floor - sideHeight + ARENA_HEIGHT * 0.10;

  const leftSlope: SurfaceDefinition = {
    kind: 'hay-platform',
    id: 'hay-left-platform-40',
    rect: {
      x: ARENA.left,
      y: sideY,
      width: sideWidth,
      height: centerPlatformHeight,
    },
  } satisfies SurfaceDefinition;

  const rightSlope: SurfaceDefinition = {
    kind: 'hay-platform',
    id: 'hay-right-platform-40',
    rect: {
      x: ARENA.right - sideWidth,
      y: sideY,
      width: sideWidth,
      height: centerPlatformHeight,
    },
  } satisfies SurfaceDefinition;

  return {
    id: 40,
    name: 'Hay Terrace',
    surfaces: [centerPlatform, leftSlope, rightSlope],
    initialBubbles: [
      {
        size: 'L',
        x: 0.5,
        y: centerPlatformNormalized + centerPlatformHeight / ARENA_HEIGHT + 0.05,
        direction: 1,
      },
    ],
  } satisfies LevelDefinition;
})();

const { surfaces: levelFortyOneSurfaces, center: levelFortyOneCenter, initialBubbles: levelFortyOneBubbles, timedSpawns: levelFortyOneTimed } =
  cloneSurfacesWithCenterId(levelForty, 'hay-center-40', 'hay-center-41');

const levelFortyOneCenterRect = levelFortyOneCenter?.rect ?? levelFortyOneSurfaces.find(
  (surface): surface is Extract<typeof surface, { kind: 'hay-platform'; id: string; rect: Rect }> =>
    surface.kind === 'hay-platform' && surface.id === 'hay-center-41',
)?.rect;

const levelFortyOneCenterNormalized = levelFortyOneCenterRect
  ? (levelFortyOneCenterRect.y - ARENA.ceiling) / ARENA_HEIGHT
  : 0.45;
const levelFortyOneCenterHeight = levelFortyOneCenterRect?.height ?? ARENA_HEIGHT * 0.06;

const levelFortyOne: LevelDefinition = createVerticalCenterLevel(
  levelFortyOneSurfaces,
  [...levelFortyOneBubbles],
  levelFortyOneTimed,
  levelFortyOneCenter ?? undefined,
  41,
  'Hay Terrace II',
  undefined,
);

const levelFortyTwo: LevelDefinition = (() => {
  const centerPlatformWidth = ARENA_WIDTH * 0.5 * 1.25;
  const centerPlatformHeight = ARENA_HEIGHT * 0.06;
  const centerPlatformY = ARENA.floor - ARENA_HEIGHT * 0.60;
  const centerPlatform: SurfaceDefinition = {
    kind: 'hay-platform',
    id: 'hay-center-42',
    rect: {
      x: ARENA.left + ARENA_WIDTH * 0.5 - centerPlatformWidth / 2,
      y: centerPlatformY,
      width: centerPlatformWidth,
      height: centerPlatformHeight,
    },
  } satisfies SurfaceDefinition;

  const slopeExtent = ARENA_WIDTH * 0.18;
  const slopeHeight = ARENA_WIDTH * 0.25;
  const slopeOffset = ARENA_WIDTH * 0.2;

  const leftSlope: SurfaceDefinition = {
    kind: 'hay-platform',
    id: 'hay-left-slope-42',
    rect: {
      x: ARENA.left + slopeOffset,
      y: ARENA.floor - slopeHeight,
      width: slopeExtent,
      height: centerPlatformHeight,
    },
    pivot: {
      x: ARENA.left + slopeOffset,
      y: ARENA.floor,
    },
    rotationDeg: -45,
  } satisfies SurfaceDefinition;

  const rightSlope: SurfaceDefinition = {
    kind: 'hay-platform',
    id: 'hay-right-slope-42',
    rect: {
      x: ARENA.right - slopeExtent - slopeOffset,
      y: ARENA.floor - slopeHeight,
      width: slopeExtent,
      height: centerPlatformHeight,
    },
    pivot: {
      x: ARENA.right - slopeOffset,
      y: ARENA.floor,
    },
    rotationDeg: 45,
  } satisfies SurfaceDefinition;

  const adjustedSurfaces = [centerPlatform, leftSlope, rightSlope].map((surface) => {
    if (surface.kind === 'hay-platform') {
      if (surface.id === 'hay-center-42') {
        const addedWidth = ARENA_WIDTH * 0.05;
        const newWidth = surface.rect.width + addedWidth;
        const newX = surface.rect.x - addedWidth / 2;
        return cloneSurface({
          ...surface,
          rect: {
            ...surface.rect,
            x: newX,
            width: newWidth,
            y: surface.rect.y + ARENA_HEIGHT * 0.14 - ARENA_HEIGHT * 0.10,
          },
        });
      }
      if (surface.id === 'hay-left-slope-42') {
        const desiredCenterX = ARENA.left + ARENA_WIDTH * 0.24;
        const desiredCenterY = ARENA.floor - ARENA_HEIGHT * 0.25 - ARENA_HEIGHT * 0.10;
        const currentCenterX = surface.rect.x + surface.rect.width / 2;
        const currentCenterY = surface.rect.y + surface.rect.height / 2;
        const dx = desiredCenterX - currentCenterX;
        const dy = desiredCenterY - currentCenterY;
        return cloneSurface({
          ...surface,
          rect: {
            ...surface.rect,
            x: surface.rect.x + dx,
            y: surface.rect.y + dy,
          },
          pivot: surface.pivot
            ? {
                x: surface.pivot.x + dx,
                y: surface.pivot.y + dy,
              }
            : undefined,
          collisionRect: surface.collisionRect
            ? {
                ...surface.collisionRect,
                x: surface.collisionRect.x + dx,
                y: surface.collisionRect.y + dy,
              }
            : undefined,
        });
      }
      if (surface.id === 'hay-right-slope-42') {
        const desiredCenterX = ARENA.left + ARENA_WIDTH * 0.76;
        const desiredCenterY = ARENA.floor - ARENA_HEIGHT * 0.25 - ARENA_HEIGHT * 0.10;
        const currentCenterX = surface.rect.x + surface.rect.width / 2;
        const currentCenterY = surface.rect.y + surface.rect.height / 2;
        const dx = desiredCenterX - currentCenterX;
        const dy = desiredCenterY - currentCenterY;
        return cloneSurface({
          ...surface,
          rect: {
            ...surface.rect,
            x: surface.rect.x + dx,
            y: surface.rect.y + dy,
          },
          pivot: surface.pivot
            ? {
                x: surface.pivot.x + dx,
                y: surface.pivot.y + dy,
              }
            : undefined,
          collisionRect: surface.collisionRect
            ? {
                ...surface.collisionRect,
                x: surface.collisionRect.x + dx,
                y: surface.collisionRect.y + dy,
              }
            : undefined,
        });
      }
    }
    return cloneSurface(surface);
  });

  return {
    id: 42,
    name: 'Hay Terrace III',
    surfaces: adjustedSurfaces,
    initialBubbles: [
      { size: 'M', x: 0.4, y: 0.70, direction: -1 },
      { size: 'M', x: 0.6, y: 0.70, direction: 1 },
    ],
  } satisfies LevelDefinition;
})();

const levelFortyTwoStatic: LevelDefinition = levelFortyTwo;

const levelFortyThreeBase: LevelDefinition = {
  ...levelFortyTwo,
  id: 43,
  name: 'Hay Terrace IV',
  surfaces: [
    ...levelFortyTwo.surfaces,
    {
      kind: 'wood-slant',
      id: 'floor-left-slope-43',
      leftX: ARENA.left + ARENA_WIDTH * 0.25,
      rightX: ARENA.left + ARENA_WIDTH * 0.5,
      angleDeg: 8,
      raiseSide: 'right',
      baseY: ARENA.floor,
      material: 'hay',
    },
    {
      kind: 'wood-slant',
      id: 'floor-right-slope-43',
      leftX: ARENA.left + ARENA_WIDTH * 0.5,
      rightX: ARENA.left + ARENA_WIDTH * 0.75,
      angleDeg: 8,
      raiseSide: 'left',
      baseY: ARENA.floor,
      material: 'hay',
    },
  ],
};

const { surfaces: levelFortyThreeSurfacesRaw, initialBubbles: levelFortyThreeBubbles, timedSpawns: levelFortyThreeTimed } =
  cloneSurfacesWithCenterId(levelFortyThreeBase, 'hay-center-42', 'hay-center-43');

const levelFortyThreeSurfaces = levelFortyThreeSurfacesRaw
  .filter(
    (surface) =>
      !(
        surface.kind === 'wood-slant' &&
        (surface.id === 'floor-left-slope-43' || surface.id === 'floor-right-slope-43')
      ),
  )
  .map((surface) => cloneSurface(surface));

const levelFortyThreeCenter = levelFortyThreeSurfaces.find(
  (surface): surface is Extract<typeof surface, { kind: 'hay-platform'; id: string }> =>
    surface.kind === 'hay-platform' && surface.id === 'hay-center-43',
);

const levelFortyThree: LevelDefinition = createVerticalCenterLevel(
  levelFortyThreeSurfaces.map((surface) => {
    if (surface.kind === 'hay-platform') {
      return cloneSurface({
        ...surface,
        rect: {
          ...surface.rect,
          y: surface.rect.y - ARENA_HEIGHT * 0.10,
          x:
            surface.id === 'hay-left-slope-42'
              ? surface.rect.x + ARENA_WIDTH * 0.02
              : surface.id === 'hay-right-slope-42'
                ? surface.rect.x - ARENA_WIDTH * 0.02
                : surface.rect.x,
        },
      });
    }
    return surface;
  }),
  [
    { size: 'L', x: 0.5, y: levelFortyOneCenterNormalized + levelFortyOneCenterHeight / ARENA_HEIGHT + 0.05, direction: 1 },
  ],
  levelFortyThreeTimed,
  levelFortyThreeCenter,
  43,
  'Hay Terrace IV',
  { x: 0.25 },
);

const levelFortyFour: LevelDefinition = {
  id: 44,
  name: 'Hay Terrace V',
  surfaces: levelFortyThreeSurfacesRaw.map((surface) => {
    if (surface.kind === 'hay-platform') {
      if (surface.id === 'hay-center-43') {
        return cloneSurface(
          {
            ...surface,
            rect: { ...surface.rect, y: surface.rect.y - ARENA_HEIGHT * 0.10 },
          },
          'hay-center-44',
        );
      }
      if (surface.id === 'hay-left-slope-42') {
        return cloneSurface(
          {
            ...surface,
            rect: {
              ...surface.rect,
              y: surface.rect.y - ARENA_HEIGHT * 0.10,
              x: surface.rect.x + ARENA_WIDTH * 0.06,
            },
          },
          'hay-left-platform-44',
        );
      }
      if (surface.id === 'hay-right-slope-42') {
        return cloneSurface(
          {
            ...surface,
            rect: {
              ...surface.rect,
              y: surface.rect.y - ARENA_HEIGHT * 0.10,
              x: surface.rect.x - ARENA_WIDTH * 0.06,
            },
          },
          'hay-right-platform-44',
        );
      }
    }
    if (surface.kind === 'wood-slant') {
      if (surface.id === 'floor-left-slope-43') {
        return {
          kind: 'wood-slant',
          id: 'floor-left-slope-44',
          leftX: surface.leftX,
          rightX: surface.rightX,
          angleDeg: 15,
          raiseSide: surface.raiseSide,
          baseY: surface.baseY,
          material: surface.material,
        } satisfies SurfaceDefinition;
      }
      if (surface.id === 'floor-right-slope-43') {
        return {
          kind: 'wood-slant',
          id: 'floor-right-slope-44',
          leftX: surface.leftX,
          rightX: surface.rightX,
          angleDeg: 15,
          raiseSide: surface.raiseSide,
          baseY: surface.baseY,
          material: surface.material,
        } satisfies SurfaceDefinition;
      }
    }
    return cloneSurface(surface);
  }),
  initialBubbles: [
    {
      size: 'XL',
      x: 0.5,
      y: levelFortyOneCenterNormalized + levelFortyOneCenterHeight / ARENA_HEIGHT + 0.02,
      direction: -1,
      speedScale: 1.5,
    },
  ],
  timedSpawns: [],
  playerSpawn: { x: 0.75 },
  movingPlatforms: [],
} satisfies LevelDefinition;

const levelFortyFive: LevelDefinition = (() => {
  const circleDiameter = ARENA_WIDTH * 0.125 * 1.15;
  const radius = circleDiameter / 2;
  const baseCenterY = ARENA.ceiling + ARENA_HEIGHT * 0.5;
  const raisedCenterY = baseCenterY - ARENA_HEIGHT * 0.15;
  const circleHeightRatio = circleDiameter / ARENA_HEIGHT;
  const baseTopRatio = (baseCenterY - radius) / ARENA_HEIGHT;
  const raisedTopRatio = (raisedCenterY - radius) / ARENA_HEIGHT;
  const bubbleOffset = 0.05;
  const baseBubbleY = Math.max(baseTopRatio - bubbleOffset, 0.05);
  const raisedBubbleY = Math.max(raisedTopRatio - bubbleOffset, 0.05);

  const createHayLog = (id: string, centerRatioX: number, centerYOverride?: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatioX - radius,
      y: (centerYOverride ?? baseCenterY) - radius,
      width: circleDiameter,
      height: circleDiameter,
    },
    shape: 'circle',
  });

  const surfaces: SurfaceDefinition[] = [
    createHayLog('hay-log-left-45', 1 / 6),
    createHayLog('hay-log-center-45', 0.5, raisedCenterY),
    createHayLog('hay-log-right-45', 5 / 6),
  ];

  const initialBubbles = [
    { size: 'M', x: (1 / 6 + 0.5) / 2, y: (baseBubbleY + raisedBubbleY) / 2, direction: -1 },
    { size: 'M', x: (0.5 + 5 / 6) / 2, y: (raisedBubbleY + baseBubbleY) / 2, direction: 1 },
  ];

  return {
    id: 45,
    name: 'Hay Log Trio',
    surfaces,
    initialBubbles,
    playerSpawn: { x: 0.5 },
  } satisfies LevelDefinition;
})();

const levelFortySix: LevelDefinition = (() => {
  const logDiameter = ARENA_WIDTH * 0.15 * 0.85 * 0.8;
  const radius = logDiameter / 2;

  const lowerCenterY = ARENA.floor - ARENA_HEIGHT * 0.40;
  const upperCenterY = ARENA.floor - ARENA_HEIGHT * 0.65;

  const createHayLog = (id: string, centerRatioX: number, centerY: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatioX - radius,
      y: centerY - radius,
      width: logDiameter,
      height: logDiameter,
    },
    shape: 'circle',
  });

  const lowerRowRatios = [1 / 8, 3 / 8, 5 / 8, 7 / 8];
  const upperRowRatios = [1 / 4, 0.5, 3 / 4];
  const diameterRatio = logDiameter / ARENA_WIDTH;
  const radiusRatio = diameterRatio / 2;
  const gapRatios = [
    (upperRowRatios[0] - radiusRatio) / 2,
    (upperRowRatios[0] + upperRowRatios[1]) / 2,
    (upperRowRatios[1] + upperRowRatios[2]) / 2,
    (upperRowRatios[2] + 1 + radiusRatio) / 2,
  ];

  const surfaces: SurfaceDefinition[] = [
    ...lowerRowRatios.map((ratio, index) => createHayLog(`hay-log-lower-${index + 1}-46`, ratio, lowerCenterY)),
    ...upperRowRatios.map((ratio, index) => createHayLog(`hay-log-upper-${index + 1}-46`, ratio, upperCenterY)),
  ];

  const bubbleOffset = 0.05;
  const upperBubbleY = Math.max((upperCenterY - radius) / ARENA_HEIGHT - bubbleOffset, 0.05);

  const initialBubbles = [
    {
      size: 'S',
      x: gapRatios[0],
      y: upperBubbleY,
      direction: gapRatios[0] <= 0.5 ? 1 : -1,
    },
  ];

  const timedSpawns = gapRatios.slice(1).map((ratio, index) => ({
    time: (index + 1) * 2,
    size: 'S',
    x: ratio,
    y: upperBubbleY,
    direction: ratio <= 0.5 ? 1 : -1,
  }));

  return {
    id: 46,
    name: 'Hay Log Ladder',
    surfaces,
    initialBubbles,
    timedSpawns,
    playerSpawn: { x: 0.5 },
  } satisfies LevelDefinition;
})();

const levelFortySeven: LevelDefinition = (() => {
  const logDiameter = ARENA_WIDTH * 0.15 * 0.85 * 0.9 * 0.85 * 0.8 * 0.8 * 0.7;
  const radius = logDiameter / 2;
  const diameterRatio = logDiameter / ARENA_WIDTH;
  const radiusRatio = diameterRatio / 2;

  const rowCenterRatios = [0.28, 0.42, 0.60, 0.78];
  const centers = rowCenterRatios.map((ratio) => ARENA.floor - ARENA_HEIGHT * ratio);

  const bottomRatios = [1 / 14, 3 / 14, 5 / 14, 7 / 14, 9 / 14, 11 / 14, 13 / 14];
  const lowerMidRatios = [2 / 14, 4 / 14, 6 / 14, 8 / 14, 10 / 14, 12 / 14];
  const upperMidRatios = bottomRatios;
  const topRatios = lowerMidRatios;

  const leftBoundaryGap = (topRatios[0] - radiusRatio) / 2;
  const rightBoundaryGap = (topRatios[topRatios.length - 1] + radiusRatio + 1) / 2;
  const gapBetween = (leftIndex: number, rightIndex: number) => {
    const leftEdge = topRatios[leftIndex] + radiusRatio;
    const rightEdge = topRatios[rightIndex] - radiusRatio;
    return (leftEdge + rightEdge) / 2;
  };

  const gapRatios = [
    leftBoundaryGap,
    gapBetween(0, 1),
    gapBetween(1, 2),
    gapBetween(2, 3),
    gapBetween(3, 4),
    gapBetween(4, 5),
    rightBoundaryGap,
  ];
  const spawnSequence = [...gapRatios].reverse();

  const initialGapRatios = [
    leftBoundaryGap,
    gapBetween(0, 1),
    gapBetween(1, 2),
    gapBetween(2, 3),
    gapBetween(3, 4),
    gapBetween(4, 5),
    rightBoundaryGap,
  ];

  const secondLayerGapRatios = [gapBetween(0, 1), gapBetween(topRatios.length - 2, topRatios.length - 1)];
  const innerGapRatios = [gapBetween(1, 2), gapBetween(2, 3), gapBetween(3, 4)];

  const createHayLog = (id: string, centerRatioX: number, centerY: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatioX - radius,
      y: centerY - radius,
      width: logDiameter,
      height: logDiameter,
    },
    shape: 'circle',
  });

  const surfaces: SurfaceDefinition[] = [
    ...bottomRatios.map((ratio, index) => createHayLog(`hay-log-bottom-${index + 1}-47`, ratio, centers[0])),
    ...lowerMidRatios.map((ratio, index) => createHayLog(`hay-log-lower-mid-${index + 1}-47`, ratio, centers[1])),
    ...upperMidRatios.map((ratio, index) => createHayLog(`hay-log-upper-mid-${index + 1}-47`, ratio, centers[2])),
    ...topRatios.map((ratio, index) => createHayLog(`hay-log-top-${index + 1}-47`, ratio, centers[3])),
  ];

  const bubbleOffset = 0.05;
  const rowBubbleHeights = centers.map((center) => Math.max((center - radius) / ARENA_HEIGHT - bubbleOffset, 0.05));
  const topRowHeight = rowBubbleHeights[3];
  const secondRowHeight = rowBubbleHeights[2];
  const leftTopGap = (topRatios[0] + topRatios[1]) / 2;
  const middleTopGap = (topRatios[2] + topRatios[3]) / 2;
  const rightTopGap = (topRatios[topRatios.length - 2] + topRatios[topRatios.length - 1]) / 2;

  const initialBubbles = [
    { size: 'S', x: rightTopGap, y: topRowHeight, direction: rightTopGap <= 0.5 ? 1 : -1 },
  ];

  const timedSpawns = [
    { time: 1, size: 'M', x: middleTopGap, y: topRowHeight, direction: middleTopGap <= 0.5 ? 1 : -1 },
    { time: 2, size: 'S', x: leftTopGap, y: topRowHeight, direction: 1 },
  ];

  return {
    id: 47,
    name: 'Hay Log Lattice',
    surfaces,
    initialBubbles,
    timedSpawns,
    playerSpawn: { x: 0.4 },
  } satisfies LevelDefinition;
})();

const levelFortyEight: LevelDefinition = (() => {
  const logDiameter = ARENA_WIDTH * 0.15 * 0.85 * 0.9 * 0.85 * 0.8 * 0.8 * 0.7;
  const radius = logDiameter / 2;

  const rowCenterRatios = [0.28, 0.42, 0.60, 0.78];
  const centers = rowCenterRatios.map((ratio) => ARENA.floor - ARENA_HEIGHT * ratio);

  const bottomRatios = [1 / 14, 3 / 14, 11 / 14, 13 / 14];
  const lowerMidRatios = [2 / 14, 4 / 14, 10 / 14, 12 / 14];
  const upperMidRatios = [1 / 14, 3 / 14, 5 / 14, 7 / 14, 9 / 14, 11 / 14, 13 / 14];
  const topRatios = [2 / 14, 4 / 14, 6 / 14, 8 / 14, 10 / 14, 12 / 14];

  const createHayLog = (id: string, centerRatioX: number, centerY: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: ARENA.left + ARENA_WIDTH * centerRatioX - radius,
      y: centerY - radius,
      width: logDiameter,
      height: logDiameter,
    },
    shape: 'circle',
  });

  const surfaces: SurfaceDefinition[] = [
    ...bottomRatios.map((ratio, index) => createHayLog(`hay-log-bottom-${index + 1}-48`, ratio, centers[0])),
    ...lowerMidRatios.map((ratio, index) => createHayLog(`hay-log-lower-mid-${index + 1}-48`, ratio, centers[1])),
    ...upperMidRatios.map((ratio, index) => createHayLog(`hay-log-upper-mid-${index + 1}-48`, ratio, centers[2])),
    ...topRatios.map((ratio, index) => createHayLog(`hay-log-top-${index + 1}-48`, ratio, centers[3])),
    {
      kind: 'wood-slant',
      id: 'floor-dome-left-48',
      leftX: ARENA.left + ARENA_WIDTH * 0.25,
      rightX: ARENA.left + ARENA_WIDTH * 0.5,
      angleDeg: 15,
      raiseSide: 'right',
      baseY: ARENA.floor,
      material: 'hay',
    } satisfies SurfaceDefinition,
    {
      kind: 'wood-slant',
      id: 'floor-dome-right-48',
      leftX: ARENA.left + ARENA_WIDTH * 0.5,
      rightX: ARENA.left + ARENA_WIDTH * 0.75,
      angleDeg: 15,
      raiseSide: 'left',
      baseY: ARENA.floor,
      material: 'hay',
    } satisfies SurfaceDefinition,
  ];

  const bubbleOffset = 0.05;
  const rowBubbleHeights = centers.map((center) => Math.max((center - radius) / ARENA_HEIGHT - bubbleOffset, 0.05));

  const leftTopGap = (topRatios[0] + topRatios[1]) / 2;
  const middleTopGap = (topRatios[2] + topRatios[3]) / 2;
  const rightTopGap = (topRatios[topRatios.length - 2] + topRatios[topRatios.length - 1]) / 2;

  const initialBubbles = [
    { size: 'S', x: rightTopGap, y: rowBubbleHeights[3], direction: rightTopGap <= 0.5 ? 1 : -1 },
  ];

  const timedSpawns = [
    { time: 1, size: 'M', x: middleTopGap, y: rowBubbleHeights[3], direction: middleTopGap <= 0.5 ? 1 : -1 },
    { time: 2, size: 'S', x: leftTopGap, y: rowBubbleHeights[2], direction: 1 },
  ];

  return {
    id: 48,
    name: 'Hay Log Lattice II',
    surfaces,
    initialBubbles,
    timedSpawns,
    playerSpawn: { x: 0.2 },
  } satisfies LevelDefinition;
})();

const levelFortyNine: LevelDefinition = (() => {
  const gateWidthFrac = 0.10;
  const gateCenterX = ARENA.left + ARENA_WIDTH * 0.5;
  const gateWidth = ARENA_WIDTH * gateWidthFrac;
  const gateLeft = gateCenterX - gateWidth / 2;
  const gateRight = gateCenterX + gateWidth / 2;

  const circleDiameter = (ARENA_WIDTH * 0.08) * 0.5;
  const circleRadius = circleDiameter / 2;
  const rowCenterRatios = [0.38, 0.52, 0.70, 0.88];
  const centersY = rowCenterRatios.map((ratio) => ARENA.floor - ARENA_HEIGHT * ratio);

  const createHayLog = (id: string, x: number, y: number): SurfaceDefinition => ({
    kind: 'hay-platform',
    id,
    rect: {
      x: x - circleRadius,
      y: y - circleRadius,
      width: circleDiameter,
      height: circleDiameter,
    },
    shape: 'circle',
  });

  const computeRowPositions = (count: number, start: number, end: number, offset = 0): number[] => {
    if (count === 1) {
      return [(start + end) / 2];
    }
    if (offset === 0) {
      const spacing = (end - start) / (count - 1);
      return Array.from({ length: count }, (_, i) => start + spacing * i);
    }
    const spacing = (end - start) / count;
    return Array.from({ length: count }, (_, i) => start + spacing * (i + offset));
  };

  const leftRowCounts = [4, 3, 4, 3];
  const rightRowCounts = [4, 3, 4, 3];
  const rowOffsets = [0, 0.5, 0, 0.5];

  const leftRowRanges = rowCenterRatios.map(() => ({ start: ARENA.left + circleDiameter, end: gateLeft - circleDiameter }));
  const rightRowRanges = rowCenterRatios.map(() => ({ start: gateRight + circleDiameter, end: ARENA.right - circleDiameter }));

  const surfaces: SurfaceDefinition[] = [];

  leftRowCounts.forEach((count, index) => {
    const { start, end } = leftRowRanges[index];
    const xs = computeRowPositions(count, start, end, rowOffsets[index]);
    xs.forEach((x, circleIndex) => {
      surfaces.push(createHayLog(`hay-left-${index + 1}-${circleIndex + 1}-49`, x, centersY[index]));
    });
  });

  rightRowCounts.forEach((count, index) => {
    const { start, end } = rightRowRanges[index];
    const xs = computeRowPositions(count, start, end, rowOffsets[index]);
    xs.forEach((x, circleIndex) => {
      surfaces.push(createHayLog(`hay-right-${index + 1}-${circleIndex + 1}-49`, x, centersY[index]));
    });
  });

  surfaces.push({
    kind: 'brick-gate',
    id: 'central-gate-49',
    rect: {
      x: gateLeft,
      y: ARENA.ceiling,
      width: gateWidth,
      height: ARENA_HEIGHT,
    },
    openDuration: 2,
    closedDuration: 2,
    openGapHeight: ARENA_HEIGHT * 0.35,
    material: 'hay',
  } satisfies SurfaceDefinition);

  surfaces.push({
    kind: 'wood-slant',
    id: 'left-floor-wedge-49',
      leftX: ARENA.left,
    rightX: gateLeft,
    angleDeg: 10,
    raiseSide: 'left',
    baseY: ARENA.floor,
    material: 'hay',
  } satisfies SurfaceDefinition);

  surfaces.push({
    kind: 'wood-slant',
    id: 'right-floor-wedge-49',
      leftX: gateRight,
      rightX: ARENA.right,
    angleDeg: 10,
    raiseSide: 'right',
    baseY: ARENA.floor,
    material: 'hay',
  } satisfies SurfaceDefinition);

  const bubbleOffset = 0.05;
  const rowBubbleHeights = centersY.map((centerY) => Math.max((centerY - circleRadius) / ARENA_HEIGHT - bubbleOffset, 0.05));
  const secondRowIndex = rowCenterRatios.length - 2;
  const toRatio = (x: number) => (x - ARENA.left) / ARENA_WIDTH;

  const rightSecondRowXs = computeRowPositions(
    rightRowCounts[secondRowIndex],
    rightRowRanges[secondRowIndex].start,
    rightRowRanges[secondRowIndex].end,
    rowOffsets[secondRowIndex],
  );
  const rightCenterIndex = Math.floor(rightSecondRowXs.length / 2);
  const rightCenterX = rightSecondRowXs.length >= 2
    ? (rightSecondRowXs[Math.max(0, rightCenterIndex - 1)] + rightSecondRowXs[Math.min(rightCenterIndex, rightSecondRowXs.length - 1)]) / 2
    : rightSecondRowXs[0];
  const leftMirrorX = ARENA.left + (ARENA.right - rightCenterX);

  const secondRowHeight = rowBubbleHeights[secondRowIndex];

  const initialBubbles: LevelDefinition['initialBubbles'] = [
    { size: 'L', x: toRatio(leftMirrorX), y: secondRowHeight, direction: 1 },
    { size: 'L', x: toRatio(rightCenterX), y: secondRowHeight, direction: -1 },
  ];

  return {
    id: 49,
    name: 'Gate Lattice',
    surfaces,
    initialBubbles,
    playerSpawn: { x: 0.5 },
  } satisfies LevelDefinition;
})();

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
  levelThirtyFive,
  levelThirtySix,
  levelThirtySeven,
  levelThirtyEight,
  levelThirtyNine,
  levelForty,
  levelFortyOne,
  levelFortyTwo,
  levelFortyThree,
  levelFortyFour,
  levelFortyFive,
  levelFortySix,
  levelFortySeven,
  levelFortyEight,
  levelFortyNine,
  // TODO: append levels 43-50.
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
