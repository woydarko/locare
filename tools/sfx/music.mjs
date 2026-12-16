// Makes the village music. This file is the record of how it was made; generate.mjs does the same for the sounds.
// Run:  node --env-file=<path to tools/sfx/.env> tools/sfx/music.mjs [--buy=a,b] [--listen=<folder>]
//   --buy     composes these candidates with the ElevenLabs Music API into tools/sfx/raw/ (gitignored). Never buys twice.
//   --listen  also writes every candidate alone and mixed with the village at the levels of the game, as MP3 (the mixes 6 dB louder, for easy listening).
// Then it builds the finished loops as raw/village-a.ogg, -b, -c and copies CHOSEN to apps/web/public/assets/audio/music-village.ogg.
// To use another one, copy that file or change CHOSEN.
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const RAW = fileURLToPath(new URL('./raw/', import.meta.url))
const AUDIO = fileURLToPath(new URL('../../apps/web/public/assets/audio/', import.meta.url))
const CHOSEN = 'a' // of PIECES
const NOT = ['vocals', 'choir', 'synthesizer pad', 'chiptune', 'epic trailer drums', 'shakers', 'cymbals', 'hi-hats', 'big cathedral reverb', 'tape hiss', 'crickets and fire sounds', 'fade out', 'big ending']

/** One chunk per phrase group, cut on whole 4/4 bars. No intro or ending: the end has to run on into the start. */
const plan = (bpm, styles, parts) => ({
  chunks: parts.map(([title, bars, ...extra]) => ({
    text: `[${title}]`, duration_ms: Math.round((bars * 4 * 60_000) / bpm),
    positive_styles: [`${bpm} BPM`, '4/4', 'D Dorian', 'instrumental', 'dry intimate small room recording', 'quiet, warm, lots of space between phrases', ...styles, ...extra],
    negative_styles: NOT, context_adherence: 'high',
  })),
})

const CANDIDATES = {
  a: plan(76, ['cosy medieval night village by a campfire', 'soft fingerplucked lute lead', 'low warm solo viola da gamba underneath', 'very distant soft frame drum'], [
    ['Theme', 8, 'short simple hummable lute melody, two bars of melody then two bars of rest'],
    ['Answer', 8, 'the viola da gamba answers with a slow hopeful line, the lute only plucks sparse chords'],
    ['Theme again', 9, 'the same lute melody returns, softer, steady, no ending'],
  ]),
  b: plan(84, ['small sleepy village at night with dry humour', 'gentle thumb-played wooden kalimba lead', 'soft low wooden flute', 'quiet pizzicato double bass'], [
    ['Theme', 8, 'a short sly tiptoeing kalimba tune with a wink, two bars of tune then two bars of rest'],
    ['Answer', 8, 'the low wooden flute answers with a warm hopeful phrase, kalimba only drops single notes'],
    ['Walk', 4, 'only pizzicato bass and a few kalimba notes, almost empty'],
    ['Theme again', 9, 'the same kalimba tune returns, steady, no ending'],
  ]),
  c: plan(70, ['quiet adventure, standing at a glowing gate at night', 'small folk harp lead in the middle register', 'low warm clarinet', 'soft bowed cello'], [
    ['Theme', 8, 'slow simple wistful harp melody, each phrase followed by a long pause'],
    ['Answer', 8, 'low clarinet and cello carry a slow hopeful turn, harp rests on single low notes'],
    ['Theme again', 9, 'the same harp melody returns with soft cello underneath, steady, no ending'],
  ]),
  // Drafted with the free music/plan endpoint, then cut to whole bars. Chords per part, and no words about loops or rests: those made the others repeat one phrase.
  f: {
    chunks: [
      [8, 'lyrical singable lute lead melody in long phrases', 'chords moving on Dm C G Am', 'solo viola da gamba playing a soft counter-melody in long notes', 'very faint hand drum far away', 'whimsical folk character', 'cosy village at night'],
      [8, 'contrasting middle section with a new melody', 'chords shifting to F C G Dm', 'higher hopeful lute melody', 'soft low wooden flute playing warm phrases', 'expressive bowed viola da gamba support', 'nostalgic game melody'],
      [9, 'varied return of the first melody', 'chords Dm C G Am Dm', 'dialogue between low wooden flute and lute', 'viola da gamba counter-melody', 'steady tempo to the end', 'the last phrase comes to rest on D'],
    ].map(([bars, ...styles], i) => ({
      text: ['[Verse]', '[Middle Part]', '[Verse]'][i], duration_ms: Math.round((bars * 4 * 60_000) / 76),
      positive_styles: ['76 BPM', '4/4 time signature', 'D Dorian mode', 'fingerpicked lute', 'warm close dry small room', 'quiet and intimate', ...styles],
      negative_styles: ['vocals', 'synthesizer', 'chiptune', 'epic drums', 'shakers', 'cymbals', 'cathedral reverb', 'repeated one-bar pattern'], context_adherence: 'high',
    })),
  },
}

// The chunk plans gave one phrase repeated over a drone; a plain prompt with chords leaves room for a tune that develops.
const FREE = 'Very quiet, dry and close, small wooden room, no reverb wash. Space between phrases. Instrumental only, no vocals, no synthesizers, no cymbals, no shakers, no big drums. Steady from the first note to the last, no intro, no build-up, no fade-out, no final chord: it plays as a loop.'
const PROMPTS = {
  d: { ms: 79_000, prompt: `Background music for a cosy little medieval village at night in an adventure game, next to a campfire. 76 BPM, 4/4, D Dorian. A fingerpicked lute plays a warm, simple, singable eight-bar tune with a question and an answer, over slowly changing chords Dm, C, G, Am, then F, C, G, Dm with a hopeful lift. A viola da gamba holds long soft low notes underneath all the time. The second time a low wooden flute softly carries the tune while the lute accompanies. Third time the lute alone again, with a small variation. ${FREE}` },
  e: { ms: 80_000, prompt: `Background music for a sleepy little village at night in a fantasy game with dry humour. 84 BPM, 4/4, D Dorian. A wooden kalimba plays a short sly, tiptoeing, singable tune with long rests, answered by a low wooden flute, over plucked double bass walking slowly through Dm, G, C, Am, then Bb, F, G, Dm. The tune changes a little every time it returns; the middle part is warmer and more hopeful with a bowed cello. Not an arpeggio pattern, few notes. ${FREE}` },
}

const api = async (path, body) => {
  const r = await fetch(`https://api.elevenlabs.io/v1/${path}`, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': process.env.ELEVENLABS_API_KEY, 'content-type': 'application/json' }, body: body && JSON.stringify(body) })
  if (!r.ok) throw new Error(`${path}: ${r.status} ${(await r.text()).slice(0, 300)}`)
  return r
}
const loopOf = (id) => `${RAW}village-${id}.ogg`
const rawOf = (id) => `${RAW}music-village-${id}.opus`


// Every take is one good phrase played over and over. So the pieces are arranged from them, like a song: theme, a hopeful middle, theme.
// parts: [take, start, end, tempo] in seconds. Each cut sits in the rest just before a phrase, so the seams, and the loop point, are breaths.
const PIECES = {
  a: { about: 'lute tune in D dorian, harp middle on C and G', parts: [['a', 0.24, 26.02], ['c', 0.86, 28.28, 1.066], ['a', 45.2, 70.88]], rest: 0.6 },
  b: { about: 'fingerpicked guitar, D minor, the middle turns to D major', parts: [['d', 0.2, 25.34], ['f', 13.05, 38.19], ['d', 44.26, 69.52]], rest: 0.6 },
  c: { about: 'kalimba in D major, steady', parts: [['b', 0.69, 80.7]], rest: 0.12 },
}
// The portal hums around D and the night bed has a faint tone at 200 Hz (G), both 35 cents above concert pitch: play along with them.
const TUNE = 2 ** (35 / 1200)
const LOUD = -15 // LUFS; the game plays music at 0.3 of that with the default sliders
const average = (file, filters) => Number(spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', [...filters, 'ebur128'].join(','), '-f', 'null', '-'], { encoding: 'utf8' }).stderr.match(/ I:\s*(-?[\d.]+) LUFS\s+Threshold/)[1])
const ffmpeg = (...args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args])

function build(id, out) {
  const { parts, rest } = PIECES[id]
  const loud = parts.map(([take, from, to]) => average(rawOf(take), [`atrim=${from}:${to}`]))
  const cut = parts.map(([, from, to, tempo = 1], i) => `[${i}:a]atrim=${from}:${to},asetpts=PTS-STARTPTS,volume=${(LOUD - loud[i]).toFixed(2)}dB,atempo=${tempo},afade=t=in:d=0.02,afade=t=out:st=${((to - from) / tempo - rest).toFixed(3)}:d=${rest}[p${i}]`)
  const graph = `${cut.join(';')};${parts.map((_, i) => `[p${i}]`).join('')}concat=n=${parts.length}:v=0:a=1,asetrate=${Math.round(48_000 * TUNE)},aresample=44100,highpass=f=55,lowpass=f=7000,alimiter=limit=0.84:attack=2:release=80:level=false[out]`
  ffmpeg(...parts.flatMap(([take]) => ['-i', rawOf(take)]), '-filter_complex', graph, '-map', '[out]', '-c:a', 'libvorbis', '-q:a', '4.5', '-map_metadata', '-1', out)
}

mkdirSync(RAW, { recursive: true })
for (const id of process.argv.find((a) => a.startsWith('--buy='))?.slice(6).split(',') ?? []) {
  if (existsSync(rawOf(id))) continue
  const r = await api('music?output_format=opus_48000_192', { ...(CANDIDATES[id] ? { composition_plan: CANDIDATES[id] } : { prompt: PROMPTS[id].prompt, music_length_ms: PROMPTS[id].ms, force_instrumental: true }), model_id: 'music_v2_5' })
  writeFileSync(rawOf(id), Buffer.from(await r.arrayBuffer()))
  console.log('bought', id, '- credits used on this key:', (await (await api('user/subscription')).json()).character_count)
}

for (const id of Object.keys(PIECES)) if (PIECES[id].parts.every(([take]) => existsSync(rawOf(take)))) build(id, loopOf(id))
const listen = process.argv.find((a) => a.startsWith('--listen='))?.slice(9)
if (listen) {
  mkdirSync(listen, { recursive: true })
  // Default sliders, standing where the player first appears: night bed 0.8, campfire 0.61, portal 0.31, music 0.3.
  const bed = [['music', 0.3], ['amb-village-night', 0.8], ['fire-crackle', 0.61], ['portal-hum', 0.31]]
  for (const id of Object.keys(PIECES)) {
    const solo = loopOf(id)
    ffmpeg('-i', solo, '-b:a', '192k', `${listen}/${id}-solo.mp3`)
    ffmpeg(...bed.flatMap(([f]) => ['-stream_loop', '-1', '-i', f === 'music' ? solo : `${AUDIO}${f}.ogg`]), '-filter_complex',
      `${bed.map(([, v], i) => `[${i}:a]aformat=channel_layouts=stereo,volume=${v}[b${i}]`).join(';')};${bed.map((_, i) => `[b${i}]`).join('')}amix=inputs=4:normalize=0,volume=2,atrim=0:60,afade=t=out:st=58:d=2[out]`,
      '-map', '[out]', '-b:a', '192k', `${listen}/${id}-mix.mp3`)
  }
}
copyFileSync(loopOf(CHOSEN), `${AUDIO}music-village.ogg`)
