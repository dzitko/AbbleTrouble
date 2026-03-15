const TOTAL_TOOTS_KEY = 'abble-total-toots';
const HIGHEST_LEVEL_KEY = 'abble-highest-level';
const HIGH_SCORE_KEY = 'abble-high-score';
const CHECKPOINT_LEVEL_KEY = 'abble-checkpoint-level';
const RESET_FLAG_KEY = 'abble-reset-v3';
const HARDCORE_CLEAR_KEY = 'abble-hardcore-clear';

let sessionToots = 0;

function readNumber(key: string, fallback = 0): number {
  if (typeof window === 'undefined') return fallback;
  const value = window.localStorage.getItem(key);
  if (!value) return fallback;
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

function writeNumber(key: string, value: number): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(key, String(value));
}

export function initializeStorage(): void {
  if (typeof window === 'undefined') return;
  const alreadyReset = window.localStorage.getItem(RESET_FLAG_KEY);
  if (alreadyReset === 'done') {
    return;
  }

  writeNumber(TOTAL_TOOTS_KEY, 0);
  writeNumber(HIGHEST_LEVEL_KEY, 0);
  writeNumber(HIGH_SCORE_KEY, 0);
  window.localStorage.removeItem(HARDCORE_CLEAR_KEY);
  window.localStorage.removeItem(CHECKPOINT_LEVEL_KEY);
  window.localStorage.setItem(RESET_FLAG_KEY, 'done');
  sessionToots = 0;
}

export function incrementTootCount(): number {
  sessionToots += 1;
  const total = readNumber(TOTAL_TOOTS_KEY) + 1;
  writeNumber(TOTAL_TOOTS_KEY, total);
  return sessionToots;
}

export function getTootCount(): number {
  return sessionToots;
}

export function getTotalTootCount(): number {
  return readNumber(TOTAL_TOOTS_KEY);
}

export function recordRun(level: number, points: number): void {
  const highestLevel = Math.max(level, readNumber(HIGHEST_LEVEL_KEY, 0));
  const highScore = Math.max(points, readNumber(HIGH_SCORE_KEY, 0));
  writeNumber(HIGHEST_LEVEL_KEY, highestLevel);
  writeNumber(HIGH_SCORE_KEY, highScore);
}

export function recordHardcoreClear(): void {
  writeNumber(HARDCORE_CLEAR_KEY, 1);
}

export function hasHardcoreClear(): boolean {
  return readNumber(HARDCORE_CLEAR_KEY, 0) > 0;
}

export function getStats(): { highScore: number; highestLevel: number; totalToots: number } {
  return {
    highScore: readNumber(HIGH_SCORE_KEY, 0),
    highestLevel: readNumber(HIGHEST_LEVEL_KEY, 0),
    totalToots: readNumber(TOTAL_TOOTS_KEY, 0),
  };
}

export interface CheckpointState {
  level: number;
}

export function saveCheckpoint(level: number): void {
  writeNumber(CHECKPOINT_LEVEL_KEY, level);
}

export function getCheckpoint(): CheckpointState | null {
  const level = readNumber(CHECKPOINT_LEVEL_KEY, 0);
  if (level <= 0) {
    return null;
  }
  return { level };
}

export function clearCheckpoint(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(CHECKPOINT_LEVEL_KEY);
}
