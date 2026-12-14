// Every tunable number from docs/GDD.md lives here (*tune* values are starting points).
export const TUNING = {
  player: {
    hearts: 6, // 12 half-hearts
    speed: 90, // px/s at 320x180
    hurtInvulnMs: 800,
    inputBufferMs: 120,
    dodge: { durationMs: 300, distance: 70, iFramesStartMs: 50, iFramesEndMs: 250, cooldownMs: 450 },
    vaultBlade: { damages: [1, 1, 2] as const, swingMs: 280, comboResetMs: 500, arcDeg: 100, range: 22, lunge: 6 },
  },
  juice: { hitStopMs: 50, killStopMs: 90, flashMs: 60, knockback: 40, pitchJitter: 0.05 },
  enemies: {
    mossCrawler: { hp: 3, damage: 1, telegraphMs: 500, speed: 40 },
    lanternWisp: { hp: 2, damage: 1, telegraphMs: 600, fireCooldownMs: 3_000, keepDistance: 70 },
    rustHound: { hp: 4, damage: 1, telegraphMs: 450, speed: 80 },
    shieldGolem: { hp: 8, damage: 2, telegraphMs: 600, blockArcDeg: 90 },
  },
  floors: { roomsPerFloor: [[4, 5], [5, 5], [5, 6]], enemiesPerRoom: [[3, 5], [4, 7], [5, 8]], heartDropChance: 0.25 },
  boss: { hp: 60, phase2Below: 0.6, phase3Below: 0.25, minWindUpMs: 400, ringProjectiles: 8 },
  gear: {
    emberKeris: { swingMs: 200, damage: 1, comboHits: 4, trailMs: 1_500, trailTickMs: 500 },
    stormSpear: { range: 34, damage: 2, swingMs: 350, chainEvery: 3, chainTargets: 3, chainRadius: 60, chainDamage: 2 },
    rattanWard: { blockArcDeg: 120, reflectDamage: 2, blockSpeedMultiplier: 0.6 },
  },
  rental: { minuteActiveMs: 60_000, invoiceWaitMs: 15_000, graceMs: 20_000, maxDeltaMs: 1_000 },
} as const
