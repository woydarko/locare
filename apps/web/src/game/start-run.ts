import type Phaser from 'phaser'

/** SceneManager.start() leaves other scenes running, so stop the title first or it stays behind the run. */
export function startRun(scenes: { stop: (key: string) => unknown; start: (key: string) => unknown } | Phaser.Scenes.SceneManager) {
  scenes.stop('Title')
  scenes.start('Run')
}
