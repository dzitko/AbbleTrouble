import { Game } from './systems/game';
import { loadGameAssets } from './assets';

async function bootstrap() {
  const container = document.querySelector<HTMLDivElement>('#app');
  if (!container) {
    throw new Error('Missing application container');
  }

  const canvas = document.createElement('canvas');
  canvas.width = Game.CANVAS_WIDTH;
  canvas.height = Game.CANVAS_HEIGHT;
  canvas.id = 'playfield';
  container.append(canvas);

  const assets = await loadGameAssets();

  const game = new Game(canvas, assets);
  game.start();
}

document.addEventListener('DOMContentLoaded', () => {
  bootstrap().catch((error) => {
    console.error('Failed to bootstrap game', error);
  });
});
