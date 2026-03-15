import characterUrl from './Character.png';
import sideViewUrl from './Side view character.png';
import fallenUrl from './Fallen down.png';
import successUrl from './Success.png';
import menuBackgroundUrl from './Main menu background.png';
import heartUrl from './heart.png';
import barbedUrl from '../../../Visual assets/barbed.png';
import lightningUrl from '../../../Visual assets/lightning.png';
import shieldUrl from '../../../Visual assets/blue shield.png';
import clockUrl from '../../../Visual assets/clock.png';
import chiliUrl from '../../../Visual assets/chili icon.png';
import crownUrl from '../../../Visual assets/Crown icon.jpg';

export interface PlayerSprites {
  front: HTMLImageElement;
  side: HTMLImageElement;
  fallen: HTMLImageElement;
  success: HTMLImageElement;
}

export interface Backgrounds {
  mainMenu: HTMLImageElement;
}

type PowerupSpriteKey = 'barbed' | 'electric' | 'shield' | 'heart' | 'clock';

export interface GameUi {
  heart: HTMLImageElement;
  hardcoreChili: HTMLImageElement;
  hardcoreCrown: HTMLImageElement;
  powerups: Record<PowerupSpriteKey, HTMLImageElement>;
}

export interface GameAssets {
  player: PlayerSprites;
  backgrounds: Backgrounds;
  ui: GameUi;
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.src = url;
    image.onload = () => resolve(image);
    image.onerror = (event) => reject(event);
  });
}

export async function loadGameAssets(): Promise<GameAssets> {
  const [front, side, fallen, success, mainMenu, heart, barbed, lightning, shield, clock, chili, crown] = await Promise.all([
    loadImage(characterUrl),
    loadImage(sideViewUrl),
    loadImage(fallenUrl),
    loadImage(successUrl),
    loadImage(menuBackgroundUrl),
    loadImage(heartUrl),
    loadImage(barbedUrl),
    loadImage(lightningUrl),
    loadImage(shieldUrl),
    loadImage(clockUrl),
    loadImage(chiliUrl),
    loadImage(crownUrl),
  ]);

  return {
    player: {
      front,
      side,
      fallen,
      success,
    },
    backgrounds: {
      mainMenu,
    },
    ui: {
      heart,
      hardcoreChili: chili,
      hardcoreCrown: crown,
      powerups: {
        barbed,
        electric: lightning,
        shield,
        heart,
        clock,
      },
    },
  };
}
