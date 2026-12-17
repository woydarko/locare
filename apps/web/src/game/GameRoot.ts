import Phaser from 'phaser'
import { HudScene } from './hud/HudScene'
import { BootScene } from './scenes/BootScene'
import { MapScene } from './scenes/MapScene'
import { RunScene } from './scenes/RunScene'
import { VillageScene } from './scenes/VillageScene'
import { computeView, view } from './view'
import { VillageUi } from './village/VillageUi'

export function createGame(parent: HTMLElement): { game: Phaser.Game; dispose: () => void } {
  const measure = () => Object.assign(view, computeView(innerWidth, innerHeight, devicePixelRatio))
  measure()
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: view.width,
    height: view.height,
    backgroundColor: '#14121A',
    pixelArt: true,
    roundPixels: true,
    physics: { default: 'arcade', arcade: { debug: false } },
    scale: { mode: Phaser.Scale.NONE, zoom: view.zoom },
    scene: [BootScene, VillageScene, VillageUi, RunScene, HudScene, MapScene],
  })
  const onResize = () => {
    measure()
    game.scale.setZoom(view.zoom)
    game.scale.resize(view.width, view.height)
    // Phaser keeps the old CSS size when the zoom becomes exactly 1.
    Object.assign(game.canvas.style, { width: `${view.width * view.zoom}px`, height: `${view.height * view.zoom}px` })
    // Resizing clears the canvas; a sleeping game (menu open) must draw its backdrop again.
    if (!game.loop.running) { game.loop.wake(); setTimeout(() => { if (document.querySelector('.overlay')) game.loop.sleep() }, 200) }
  }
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
