export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export type Direction = -1 | 0 | 1;

export type GamePhase = 'menu' | 'countdown' | 'playing' | 'won' | 'lost';
export type PauseState = 'running' | 'paused';

export interface OverlayMessage {
  text: string;
  duration: number;
}
