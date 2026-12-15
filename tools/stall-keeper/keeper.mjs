// Keeps one owner stall online: headless Chrome on the live site, "My Stall" open, restarted when it dies.
// Testnet only. The Chrome profile folder holds the owner's keys and channel state:
// never copy it or run it in two places at once, or the channel funds can be lost.
// Usage: node keeper.mjs   (env: STALL_PROFILE, STALL_AS, STALL_URL, CHROME_PATH, CHROME_ARGS, STALL_PORT)
import { spawn } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'

const { env } = process
const CHROME = env.CHROME_PATH ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : 'google-chrome')
const PROFILE = env.STALL_PROFILE ?? join(homedir(), '.locare-stall')
const URL_ = `${env.STALL_URL ?? 'https://locare-2mm.pages.dev'}/?as=${env.STALL_AS ?? 'demo-stall'}`
const PORT = Number(env.STALL_PORT ?? 9334)
const TICK_MS = 10_000
const UNHEALTHY_TICKS = 6 // about 1 min of errors before a restart

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const log = (...a) => console.log(new Date().toISOString(), ...a)

// Runs in the page: walks title -> My Stall -> Open, and reports what is on screen.
const STEP = `(() => {
  const press = (label) => {
    const b = [...document.querySelectorAll('button')].find((b) => b.innerText.trim() === label && !b.disabled)
    b?.click()
    return !!b
  }
  const clicked = ['Retry', 'My Stall', 'Open'].find(press) ?? null
  const text = document.querySelector('.overlay')?.innerText ?? ''
  return { clicked, text, alert: document.querySelector('[role=alert]')?.innerText ?? null }
})()`

async function connect() {
  for (let i = 0; i < 60; i++) {
    try {
      const page = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page')
      if (page) {
        const ws = new WebSocket(page.webSocketDebuggerUrl)
        await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
        return ws
      }
    } catch { /* Chrome is still starting */ }
    await sleep(500)
  }
  throw new Error('Chrome did not start')
}

let stopping = false
let closeChrome = async () => {}

async function session() {
  const args = ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${PROFILE}`, '--no-first-run', '--mute-audio', ...(env.CHROME_ARGS?.split(' ') ?? []), 'about:blank']
  const chrome = spawn(CHROME, args, { stdio: 'ignore' })
  const exited = new Promise((r) => { chrome.once('exit', r); chrome.once('error', r) })
  try {
    const ws = await connect()
    let id = 0
    const waiting = new Map()
    ws.onmessage = (e) => { const m = JSON.parse(e.data); waiting.get(m.id)?.(m); waiting.delete(m.id) }
    const send = (method, params = {}) => Promise.race([
      new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })) }),
      sleep(30_000).then(() => { throw new Error(`${method} timed out`) }),
      exited.then(() => { throw new Error('Chrome exited') }),
    ])
    // Browser.close lets Chrome flush the channel state to disk; a kill may not.
    closeChrome = async () => { await send('Browser.close').catch(() => {}); await Promise.race([exited, sleep(10_000)]) }
    await send('Page.navigate', { url: URL_ })
    let last = ''
    let bad = 0
    while (!stopping) {
      await Promise.race([sleep(TICK_MS), exited])
      const r = await send('Runtime.evaluate', { expression: STEP, returnByValue: true })
      const s = r.result?.result?.value
      if (!s) throw new Error('Page did not answer')
      const line = JSON.stringify({ alert: s.alert, text: s.text.replace(/\s+/g, ' ').slice(0, 600) })
      if (line !== last || s.clicked) log(s.clicked ? `clicked "${s.clicked}"` : 'state', line)
      last = line
      bad = s.alert ? bad + 1 : 0
      if (bad >= UNHEALTHY_TICKS) throw new Error(`Unhealthy: ${s.alert}`)
    }
  } finally {
    await closeChrome()
    if (chrome.exitCode === null) chrome.kill()
  }
}

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { stopping = true; await closeChrome(); process.exit(0) })

log('stall keeper', URL_, 'profile', PROFILE)
while (!stopping) {
  try { await session() } catch (e) { log('restart:', e.message) }
  if (!stopping) await sleep(5_000)
}
