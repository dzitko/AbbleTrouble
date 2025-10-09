export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const SIMULATION_STEP = 1 / 120; // seconds
export const RENDER_STEP = 1 / 60; // seconds

export const LEVEL_TIME_LIMIT = 35; // seconds (temporary for testing)
export const TIMER_WARNING_THRESHOLD = 30; // seconds

export const POINTS_PER_POP = 300;
export const POINTS_LEVEL_CLEAR = 1000;
export const POINTS_PER_REMAINING_SECOND = 10;

export const GRAVITY = 2400; // px/s^2 (positive downward)

export const ARENA = {
  left: 64,
  right: CANVAS_WIDTH - 64,
  ceiling: 64,
  floor: CANVAS_HEIGHT - 64,
};

export const PLAYER_CONFIG = {
  width: 48,
  height: 72,
  hopVy: -480,
  hopVx: 260,
  landingLock: SIMULATION_STEP,
  fireBufferWindow: 0.12,
  directionBufferWindow: 0.12,
  hurtboxShrinkFast: 2,
  hurtboxGrowthSlow: 2,
};

export const PLAYER_HOP_HEIGHT = (PLAYER_CONFIG.hopVy ** 2) / (2 * GRAVITY);
export const PLAYER_HEAD_APEX_Y = ARENA.floor - PLAYER_CONFIG.height - PLAYER_HOP_HEIGHT;

export const BUBBLE_MIN_BOTTOM = PLAYER_HEAD_APEX_Y + Math.max(8, PLAYER_CONFIG.height * 0.05);

export const HARPOON_CONFIG = {
  growthSpeed: 900,
  maxDuration: 0.8,
  maxConcurrent: 1,
};

export type BubbleSize = "XL" | "L" | "M" | "S" | "XS";

export const BUBBLE_CONFIG: Record<BubbleSize, {
  radius: number;
  speed: number;
  apexFraction: number;
  child?: BubbleSize;
}> = {
  XL: { radius: 44, speed: 170, apexFraction: 0.55, child: "L" },
  L: { radius: 32, speed: 210, apexFraction: 0.48, child: "M" },
  M: { radius: 22, speed: 260, apexFraction: 0.4, child: "S" },
  S: { radius: 14, speed: 320, apexFraction: 0.33, child: "XS" },
  XS: { radius: 9, speed: 360, apexFraction: 0.28 },
};

export const POWER_UP_SPAWN_INVULN = {
  min: 0.08,
  max: 0.12,
};

export const POWER_UP_DROP_RATE = 0.3;
export const POWER_UP_DURATION = 10; // seconds on ground before despawn
export const POWER_UP_WARN_THRESHOLD = 3; // seconds before despawn to blink
