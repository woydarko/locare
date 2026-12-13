import Phaser from 'phaser'

/** Game-wide events (run:start, run:end, room:cleared, pause, resume) shared with React and the rental runtime. */
export const gameEvents = new Phaser.Events.EventEmitter()
