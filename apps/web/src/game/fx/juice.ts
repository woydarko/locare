import type { ShakeSetting } from '../../settings'
import { TUNING } from '../tuning'

export const HIT_STOP_MS = { hit: TUNING.juice.hitStopMs, kill: TUNING.juice.killStopMs }
const SHAKE = { kill: 0.004, hurt: 0.007, boss: 0.012 }

/** Camera shake intensity for an event; 0 when the player turned shake off. */
export const shakeAmplitude = (kind: keyof typeof SHAKE, setting: ShakeSetting) => (setting === 'off' ? 0 : setting === 'low' ? SHAKE[kind] / 2 : SHAKE[kind])

/** Playback rate with +-5% random pitch so repeated sounds do not grate. */
export const pitchJitter = (rng: () => number = Math.random) => 1 - TUNING.juice.pitchJitter + rng() * 2 * TUNING.juice.pitchJitter
