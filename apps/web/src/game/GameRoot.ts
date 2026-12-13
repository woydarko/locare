import Phaser from 'phaser'
import { computeScale, GAME_HEIGHT, GAME_WIDTH } from './scale'
import { BootScene } from './scenes/BootScene'
import { RunScene } from './scenes/RunScene'
import { SummaryScene } from './scenes/SummaryScene'
import { TitleScene } from './scenes/TitleScene'

export function createGame(parent: HTMLElement): { game: Phaser.Game; dispose: () => void } {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#14121A',
    pixelArt: true,
    roundPixels: true,
    physics: { default: 'arcade', arcade: { debug: false } },
    scale: { mode: Phaser.Scale.NONE, zoom: computeScale(innerWidth, innerHeight) },
    scene: [BootScene, TitleScene, RunScene, SummaryScene],
  })
  const onResize = () => game.scale.setZoom(computeScale(innerWidth, innerHeight))
  const noMenu = (e: Event) => e.preventDefault()
  addEventListener('resize', onResize)
  parent.addEventListener('contextmenu', noMenu)
  if (import.meta.env.DEV) (window as unknown as { __game: Phaser.Game }).__game = game // dev-only hook for automated play tests
  return {
    game,
    dispose: () => {
      removeEventListener('resize', onResize)
      parent.removeEventListener('contextmenu', noMenu)
      game.destroy(true)
    },
  }
}
