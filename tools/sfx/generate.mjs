// Makes every sound effect and ambience of Locare. This list is the record of how each sound was made.
// Run:  node --env-file=<path to tools/sfx/.env> tools/sfx/generate.mjs [--dry] [--plan] [--audition] [--only=name,name]
//   1. Downloads TAKES takes of each sound that has none from the ElevenLabs sound-effects API into tools/sfx/raw/ (gitignored).
//      `take` in the list is the one chosen by listening (earshot) and used in the game; the others stay in raw/.
//   2. Trims, levels and encodes it with ffmpeg into apps/web/public/assets/audio/.
// Nothing is bought for a sound whose finished OGG exists: to buy new takes, delete its OGG and its raw files.
// --plan only prints the credits a run would cost. --dry skips buying and only re-encodes the raw files that exist.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RAW = fileURLToPath(new URL('./raw/', import.meta.url))
const OUT = fileURLToPath(new URL('../../apps/web/public/assets/audio/', import.meta.url))
const CREDITS_PER_SECOND = 5.5 // measured 2026-12-15 from the character-cost header
const TAKES = 4
const MAX_CREDITS = 8_000 // of the 10,000 on the key
const DRY = 'recorded foley, medieval fantasy, dry, no music, no voice'

// seconds: length bought. max: longest finished length (faded out). loud: loudest 400 ms in LUFS (for loops: the average), the mix balance of the game.
// cuts: [start, length] pieces of one take, written as name-1, name-2... so that variants share one room and one shoe.
const SOUNDS = [
  // Loops: never trimmed. layer.db: how much louder or softer it is than the bed.
  { name: 'amb-village-night', take: 2, loop: true, seconds: 20, influence: 0.4, loud: -25, prompt: 'A few crickets chirping slowly on a calm warm summer night, gentle, quiet, soft wind, distant and natural' },
  { name: 'amb-cellar', loop: true, seconds: 20, influence: 0.4, loud: -23, prompt: 'Deep stone cellar room tone, low dark air rumble, sparse water drips echoing in a vaulted dungeon, no music, no voices',
    layer: { db: -2, prompt: 'Single water drops falling into a puddle in a stone cave, sparse, long echo, no other sound', take: 4 } },
  { name: 'amb-forge', loop: true, seconds: 20, influence: 0.4, loud: -23, prompt: 'Underground forge ambience, low steady furnace roar, slow heavy metal creaks and distant chain rattle, warm rumble, no music, no voices' },
  { name: 'amb-reliquary', take: 2, loop: true, seconds: 20, influence: 0.4, loud: -24, prompt: 'Ancient sacred crypt ambience, soft airy choir-like drone far away, quiet glass crystal resonance hum, still cold air, mysterious and calm' },
  { name: 'fire-crackle', take: 4, loop: true, seconds: 8, influence: 0.5, loud: -23, prompt: 'Close campfire and wall torch flame, steady soft burning with gentle wood crackles and pops, no wind, no voices' },
  { name: 'portal-hum', loop: true, seconds: 8, influence: 0.5, loud: -23, prompt: 'Magic stone portal humming, deep steady energy drone with slow shimmering swirl of air, seamless, no melody' },

  // Combat
  { name: 'sfx-swing-1', seconds: 0.8, max: 0.45, loud: -19, prompt: `Single fast sword swing through air, sharp steel whoosh, no impact, ${DRY}` },
  { name: 'sfx-swing-2', take: 2, seconds: 0.8, max: 0.45, loud: -19, prompt: `Single heavy longsword swing, deep short air whoosh, no impact, ${DRY}` },
  { name: 'sfx-hit-1', take: 4, seconds: 0.8, max: 0.5, loud: -15, prompt: `One heavy fist punch into a thick leather sack full of meat, deep dull body thump, no metal, ${DRY}` },
  { name: 'sfx-hit-2', take: 2, seconds: 0.8, max: 0.5, loud: -15, prompt: `Single blade chop into a wet mossy creature, short crunchy organic impact, ${DRY}` },
  { name: 'sfx-hit-stone-1', take: 4, seconds: 0.8, max: 0.55, loud: -15, prompt: `Heavy hammer hits a stone wall, solid rock thud and crumbling rubble, ${DRY}` },
  { name: 'sfx-hit-stone-2', take: 3, seconds: 0.8, max: 0.55, loud: -15, prompt: `Single heavy steel blow on thick iron plate armor, short dull metallic clank with weight, ${DRY}` },
  { name: 'sfx-kill', take: 2, seconds: 1.5, max: 1.4, loud: -15, prompt: 'Creature defeated, heavy final impact, then its soul releases as a breathy ghostly airy exhale that rises and fades, dark fantasy game sound, no music' },
  { name: 'sfx-hurt', take: 4, seconds: 1, max: 0.6, loud: -14, prompt: 'A man grunts in pain, one short low "ugh!", hit hard in the stomach with a dull body thud, close, dry' },
  { name: 'sfx-dodge', seconds: 0.8, max: 0.5, loud: -20, prompt: `Quick combat roll, heavy cloak cloth whoosh with a soft leather scuff on the floor, ${DRY}` },
  { name: 'sfx-lightning', take: 2, seconds: 1.5, max: 1.2, loud: -14, prompt: 'Lightning strikes very close, one sharp natural thunder crack with sizzling electric sparks in the air, outdoor recording, no music' },
  { name: 'sfx-reflect', seconds: 1, max: 0.6, loud: -17, prompt: `Metal projectile bounces off a tough woven rattan shield, woody knock with a short bright metal ring, ${DRY}` },
  { name: 'sfx-telegraph', take: 4, seconds: 1, max: 0.6, loud: -20, prompt: 'Short ominous warning before an attack, low tense metal scrape that swells quickly and stops, dark fantasy, dry, no music' },
  { name: 'sfx-crawler-skitter', take: 3, seconds: 1, max: 0.7, loud: -21, prompt: 'Crab legs clicking quickly on a rock, fast little taps of a crawling creature, close, dry' },
  { name: 'sfx-wisp-cast', seconds: 1.2, max: 0.9, loud: -19, prompt: 'Ghost lantern spirit casts a slow magic orb, soft flame puff with an airy eerie shimmer release, dry, no music' },
  { name: 'sfx-hound-growl', take: 4, seconds: 1, max: 0.8, loud: -18, prompt: 'Vicious large hound, one short low snarling growl before a bite, rough throat, close, dry' },
  { name: 'sfx-golem-slam', take: 4, seconds: 1.5, max: 1.2, loud: -13, prompt: 'Huge stone golem slams both fists on a stone floor, massive low boom with cracking rock and falling debris, dry' },
  { name: 'sfx-bat-flap', seconds: 0.8, max: 0.6, loud: -21, prompt: 'Pigeon takes off, fast flapping wings, close, dry, no voice' },
  { name: 'sfx-warden-roar', seconds: 3, max: 2.8, loud: -12, prompt: 'Giant living suit of armor roars from inside its hollow iron helmet, deep monstrous metallic bellow with rattling plates, huge boss monster, dark fantasy, no music' },
  { name: 'sfx-warden-slam', take: 2, seconds: 1.5, max: 1.3, loud: -12, prompt: 'Giant iron greatsword smashes into a stone floor, enormous metal and rock impact with deep sub boom and short debris, dry' },
  { name: 'sfx-warden-death', take: 3, seconds: 3, max: 3, loud: -13, prompt: 'Giant empty suit of iron armor collapses in pieces on a stone floor, heavy plates crash and clatter, then a long ghostly breath escapes, no music' },

  // World
  { name: 'sfx-footstep-stone', take: 4, seconds: 3, loud: -27, prompt: `Slow walk in leather boots on a dry stone dungeon floor, separate clear footsteps with silence between, close, ${DRY}`, cuts: [[0.37, 0.18], [1.3, 0.16], [2.26, 0.2]] },
  { name: 'sfx-footstep-grass', take: 2, seconds: 3, loud: -27, prompt: `Slow footsteps through tall grass in a meadow, soft swishing rustle on every step, separate steps with silence between, close, ${DRY}`, cuts: [[0.87, 0.36], [1.71, 0.42], [2.45, 0.36]] },
  { name: 'sfx-door-lock', take: 4, seconds: 1.5, max: 1.2, loud: -16, prompt: `Heavy iron dungeon door slams shut and a thick bolt drops into place, massive metal clunk, ${DRY}` },
  { name: 'sfx-door-open', take: 4, seconds: 1.5, max: 1.5, loud: -17, prompt: `Heavy stone dungeon door grinds open, stone sliding on stone with iron chains rattling, ${DRY}` },
  { name: 'sfx-pickup', take: 4, seconds: 1, max: 0.9, loud: -19, prompt: 'Gentle magical sparkle, soft wind chimes and a small warm glass bell shimmering once, pleasant fantasy item pickup' },
  { name: 'sfx-coin', take: 4, seconds: 0.8, max: 0.6, loud: -25, prompt: `One small gold coin dropped softly into a leather purse, gentle muted clink, quiet and pleasant, ${DRY}` },
  { name: 'sfx-rental-start', seconds: 1.5, max: 1.4, loud: -18, prompt: 'Legendary weapon awakens in the hand, blade drawn from a scabbard followed by a warm rising magical resonance, noble, no melody' },
  { name: 'sfx-rental-end', take: 3, seconds: 1.5, max: 1.3, loud: -20, prompt: 'A magical energy field powers down, low warm hum falling in pitch and fading into soft air, short fantasy sound' },
  { name: 'sfx-room-clear', seconds: 1.5, max: 1.5, loud: -19, prompt: 'Short triumphant low drum hit with a soft bronze bell ring and settling dust, medieval, calm reward, no melody' },
  { name: 'sfx-victory', take: 3, seconds: 3, max: 3, loud: -14, prompt: 'Short grand medieval victory fanfare, war horns and deep drums with one bright bronze bell, orchestral, resolved ending' },
  { name: 'sfx-defeat', take: 2, seconds: 3, max: 3, loud: -16, prompt: 'Somber defeat sting, one deep low war drum and a slow falling dark horn note fading into cold empty air, medieval' },

  // Interface and village
  { name: 'sfx-ui-move', take: 2, seconds: 0.5, max: 0.12, loud: -31, prompt: `One tiny soft tick of a fingertip on a wooden box, very short, ${DRY}` },
  { name: 'sfx-ui-confirm', seconds: 0.5, max: 0.35, loud: -23, prompt: `One firm wooden latch click with a small iron tap, satisfying, short, ${DRY}` },
  { name: 'sfx-ui-back', take: 3, seconds: 0.5, max: 0.3, loud: -25, prompt: `One soft dull knock on a hollow wooden box, low and short, ${DRY}` },
  { name: 'sfx-ui-open', take: 4, seconds: 0.8, max: 0.7, loud: -24, prompt: `Old parchment scroll unrolled quickly on a wooden table, crisp paper rustle, ${DRY}` },
  { name: 'sfx-interact', take: 2, seconds: 0.6, max: 0.4, loud: -23, prompt: `A light double knock of knuckles on a wooden market stall counter, ${DRY}` },
  { name: 'sfx-voice-blacksmith', take: 3, seconds: 1, max: 0.9, loud: -19, prompt: 'Gruff old blacksmith greets with one short friendly deep grunt, "hm!", no words, close, dry' },
  { name: 'sfx-voice-merchant', take: 2, seconds: 1, max: 0.9, loud: -20, prompt: 'A jolly fat man laughs once, short warm "ho ho ho", close, dry' },
  { name: 'sfx-voice-gatekeeper', take: 2, seconds: 1, max: 0.9, loud: -20, prompt: 'Stern tired castle guard acknowledges with a short low "mm-hm", no words, close, dry' },
  { name: 'sfx-voice-tinker', take: 3, seconds: 1, max: 0.9, loud: -20, prompt: 'Curious small inventor reacts with a short quick high "oh? hm!", no words, close, dry' },
  { name: 'sfx-cat-meow', take: 2, seconds: 1, max: 0.9, loud: -22, prompt: 'One short friendly house cat meow, close, dry' },
]

// A bed with a `layer` is two loops of the same length: rare events (water drops) come out cleaner when asked for alone.
const unitsOf = (s) => [s, ...(s.layer ? [{ ...s, layer: undefined, take: undefined, name: `${s.name}+layer`, ...s.layer }] : [])]
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',')
const api = async (path, init = {}) => {
  const r = await fetch(`https://api.elevenlabs.io/v1/${path}`, { ...init, headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json' } })
  if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 300)}`)
  return r
}
const creditsUsed = async () => (await (await api('user/subscription')).json()).character_count

const rawOf = (s, take = s.take ?? 1) => `${RAW}${s.name}@${take}.opus`
const finished = (s) => (s.cuts ? `${OUT}${s.name}-1.ogg` : `${OUT}${s.name}.ogg`)

async function buy(s, take) {
  // Opus: unlike MP3 it keeps the exact length, so loops stay seamless.
  const body = { text: s.prompt, model_id: 'eleven_text_to_sound_v2', duration_seconds: s.seconds, prompt_influence: s.influence ?? 0.5, loop: !!s.loop }
  const r = await api('sound-generation?output_format=opus_48000_128', { method: 'POST', body: JSON.stringify(body) })
  writeFileSync(rawOf(s, take), Buffer.from(await r.arrayBuffer()))
  return Number(r.headers.get('character-cost'))
}

const meter = (file, filters) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', [...filters, 'ebur128'].join(','), '-f', 'null', '-'], { encoding: 'utf8' }).stderr
/** Loudest 400 ms in LUFS; short sounds are padded because the meter needs a full window. */
const loudest = (file, filters) => Math.max(...[...meter(file, [...filters, 'apad=pad_dur=1']).matchAll(/ M:\s*(-?[\d.]+)/g)].map((m) => Number(m[1])))
/** Average loudness in LUFS, for loops. */
const average = (file, filters) => Number(meter(file, filters).match(/ I:\s*(-?[\d.]+) LUFS\s+Threshold/)[1])

const LIMIT = 'alimiter=limit=0.84:attack=1:release=40:level=false' // -1.5 dB peak
const vorbis = (q) => ['-ar', '44100', '-c:a', 'libvorbis', '-q:a', `${q}`, '-map_metadata', '-1']

/** Trim level 30 dB under the peak: what is softer than that before the attack is heard as input lag. */
function startLevel(raw, filters) {
  const { stderr } = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', raw, '-af', [...filters, 'volumedetect'].join(','), '-f', 'null', '-'], { encoding: 'utf8' })
  return Number(stderr.match(/max_volume: (-?[\d.]+)/)[1]) - 30
}

function encode(s, out, cut, raw = rawOf(s)) {
  if (s.loop) return encodeLoop(s, out, raw)
  const piece = ['aformat=channel_layouts=mono', 'highpass=f=30', // one-shots sit on the player
    ...(cut ? [`atrim=${cut[0]}:${cut[0] + cut[1]}`, 'asetpts=PTS-STARTPTS'] : [])]
  const base = [...piece,
    `silenceremove=start_periods=1:start_threshold=${startLevel(raw, piece)}dB:start_silence=0.004`,
    'areverse', 'silenceremove=start_periods=1:start_threshold=-50dB:start_silence=0.03',
    ...(s.max ? ['areverse', `atrim=0:${s.max}`, 'asetpts=PTS-STARTPTS', 'areverse'] : []),
    `afade=t=in:d=${cut ? 0.03 : s.max <= 0.2 ? 0.03 : Math.min(0.25, (s.max ?? 1) * 0.25)}`, 'areverse', 'afade=t=in:d=0.002',
  ]
  const gain = s.loud - loudest(raw, base)
  // Blows are all peak: the limiter takes their loudness away again. Push once more, by at most 8 dB, so they keep their weight.
  const lost = s.loud - loudest(raw, [...base, `volume=${gain}dB`, LIMIT])
  const push = gain + Math.min(8, Math.max(0, lost) * 1.5)
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', [...base, `volume=${push.toFixed(2)}dB`, LIMIT].join(','), ...vorbis(4), out])
}

/** The API's loops jump a little at the loop point: fade the last half second into the first, so the end runs on into the start. */
function encodeLoop(s, out, raw) {
  const X = 0.5
  const cut = s.seconds - X
  const parts = s.layer ? [raw, rawOf(unitsOf(s)[1])] : [raw]
  const loud = parts.map((f) => average(f, ['highpass=f=30']))
  const soft = LIMIT.replace('0.84', '0.35') // a fire pop or a drop must never be louder than the fight
  const graph = [
    // The splice comes last: limiter and resampler smear the edges.
    ...parts.map((_, i) => `[${i}:a]highpass=f=30,atrim=0:${s.seconds},volume=${(s.loud - loud[i] + (i ? s.layer.db : 0)).toFixed(2)}dB[p${i}]`),
    `${parts.map((_, i) => `[p${i}]`).join('')}amix=inputs=${parts.length}:normalize=0,${soft},aresample=44100,asplit[a][b]`,
    `[a]atrim=${cut}:${s.seconds},asetpts=PTS-STARTPTS[tail]`, `[b]atrim=0:${cut},asetpts=PTS-STARTPTS[head]`,
    `[tail][head]acrossfade=d=${X}:c1=qsin:c2=qsin[out]`,
  ].join(';')
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...parts.flatMap((f) => ['-i', f]), '-filter_complex', graph, '-map', '[out]', ...vorbis(3), out])
}

mkdirSync(RAW, { recursive: true })
const todo = SOUNDS.filter((s) => !only || only.includes(s.name))
const missing = todo.filter((s) => !existsSync(finished(s))).flatMap(unitsOf).flatMap((s) => Array.from({ length: TAKES }, (_, i) => ({ s, take: i + 1 })).filter((m) => !existsSync(rawOf(s, m.take))))
const cost = missing.reduce((n, m) => n + m.s.seconds * CREDITS_PER_SECOND, 0)
console.log(`${missing.length} takes to buy, about ${Math.round(cost)} credits`)
if (process.argv.includes('--plan')) process.exit(0)
if (missing.length && !process.argv.includes('--dry')) {
  const used = await creditsUsed()
  if (used + cost > MAX_CREDITS) throw new Error(`${used} credits used + ${cost} planned is over the ${MAX_CREDITS} limit`)
  for (const { s, take } of missing) console.log('bought', s.name, take, await buy(s, take), 'credits')
  console.log('credits used on this key:', await creditsUsed())
}
// --audition: every take, finished, into raw/audition/ to compare them before setting `take`.
if (process.argv.includes('--audition')) {
  mkdirSync(`${RAW}audition`, { recursive: true })
  for (const s of todo.flatMap(unitsOf)) for (let take = 1; take <= TAKES; take++) if (existsSync(rawOf(s, take))) encode({ ...s, layer: undefined }, `${RAW}audition/${s.name}@${take}.ogg`, undefined, rawOf(s, take))
  process.exit(0)
}
for (const s of todo.filter((x) => existsSync(rawOf(x)))) {
  if (s.cuts) s.cuts.forEach((c, i) => encode(s, `${OUT}${s.name}-${i + 1}.ogg`, c))
  else encode(s, finished(s))
}
const made = readdirSync(OUT).filter((f) => !f.startsWith('music-'))
console.log(`${made.length} files, ${Math.round(made.reduce((n, f) => n + statSync(OUT + f).size, 0) / 1024)} KB`)
