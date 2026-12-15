import { useCallback, useEffect, useRef, useState } from 'react'
import type Phaser from 'phaser'
import { createGame } from '../game/GameRoot'
import { gameEvents } from '../game/events'
import { firstPad, readPad } from '../game/logic/gamepad'
import { startRun } from '../game/start-run'
import { Button } from './components/Button'
import { Onboarding } from './onboarding/Onboarding'
import { Armory } from './armory/Armory'
import { Budget, type StartedRental } from './armory/Budget'
import { Stall } from './stall/Stall'
import { Summary } from './summary/Summary'
import { Settings } from './settings/Settings'
import { createLiveRental } from '../rental/live'
import type { RentalSession, ReceiptRow } from '../rental/session'
import { resetRentalState } from '../game/rental-state'
import type { GearId } from '@locare/shared/gear'
import type { Asset } from '@locare/shared/cwbtc'
import type { FiberSession } from '../fiber/session'
import type { Listing } from '../api/client'

type Screen = 'title' | 'run' | 'armory' | 'budget' | 'stall' | 'onboarding' | 'starting' | 'summary' | 'settings'

/** Phaser canvas + React overlays. Fiber code loads only when Armory, Stall or onboarding opens. */
export function App() {
  const host = useRef<HTMLDivElement>(null)
  const game = useRef<Phaser.Game | null>(null)
  const [screen, setScreen] = useState<Screen>('title')
  const [ready, setReady] = useState(false)
  const [after, setAfter] = useState<Screen>('armory')
  const [session, setSession] = useState<FiberSession | null>(null)
  const [listing, setListing] = useState<Listing | null>(null)
  const [rental, setRental] = useState<StartedRental | null>(null)
  const runtime = useRef<RentalSession | null>(null)
  const [receipt, setReceipt] = useState<{ gearId: GearId | null; pricePerMin: bigint; asset?: Asset; rows: ReceiptRow[]; pending?: boolean } | null>(null)

  useEffect(() => {
    const { game: g, dispose } = createGame(host.current!)
    game.current = g
    const onStart = () => setScreen('run')
    const onEnd = async () => {
      const r = runtime.current
      runtime.current = null
      // Show the summary at once; an in-flight minute (up to ~2 min worst case) fills in when it settles.
      setReceipt((prev) => (prev ? { ...prev, pending: !!r } : { gearId: null, pricePerMin: 0n, rows: [] }))
      setScreen('summary')
      const rows = r ? await r.end() : null
      setReceipt((prev) => ({ gearId: prev?.gearId ?? null, pricePerMin: prev?.pricePerMin ?? 0n, asset: prev?.asset, rows: rows ?? prev?.rows ?? [], pending: false }))
      resetRentalState()
    }
    const onFrame = (delta: number, playing: boolean) => { void runtime.current?.frame(delta, playing) }
    const onRoom = () => runtime.current?.onRoomCleared()
    const onReady = () => setReady(true)
    gameEvents.on('title:ready', onReady)
    gameEvents.on('run:start', onStart)
    gameEvents.on('run:end', onEnd)
    gameEvents.on('frame', onFrame)
    gameEvents.on('room:cleared', onRoom)
    return () => { gameEvents.off('title:ready', onReady); gameEvents.off('run:start', onStart); gameEvents.off('run:end', onEnd); gameEvents.off('frame', onFrame); gameEvents.off('room:cleared', onRoom); dispose() }
  }, [])

  const run = () => { if (game.current) { game.current.loop.wake(); startRun(game.current.scene) } }

  // Behind a menu the canvas is only a backdrop: stop drawing it (the demo stall stays in a menu for days). The delay lets the scene behind finish its first frames.
  useEffect(() => {
    if (!ready || screen === 'title' || screen === 'run') return
    const loop = game.current!.loop
    const id = setTimeout(() => loop.sleep(), 600)
    return () => { clearTimeout(id); loop.wake() }
  }, [screen, ready])

  const play = () => { setReceipt((r) => (runtime.current ? r : { gearId: null, pricePerMin: 0n, rows: [] })); run() }
  const startRental = async (r: StartedRental) => {
    if (!session) return
    setRental(r)
    setScreen('starting')
    const rt = createLiveRental(session, { rentalId: r.rentalId, gearId: r.listing.gearId as GearId, maxMinutes: r.maxMinutes, pricePerMin: r.pricePerMin, asset: r.asset }, r.listing.ownerFiberPubkey)
    runtime.current = rt
    setReceipt({ gearId: r.listing.gearId as GearId, pricePerMin: r.pricePerMin, asset: r.asset, rows: [] })
    await rt.start()
    // Skipped by "Play without gear" meanwhile: the run already started.
    if (runtime.current === rt) run()
  }
  const playWithoutGear = () => {
    const rt = runtime.current
    runtime.current = null
    void rt?.end().then((rows) => setReceipt((r) => (r ? { ...r, rows } : r)))
    resetRentalState()
    run()
  }
  const needFiber = (target: Screen) => { if (session) setScreen(target); else { setAfter(target); setScreen('onboarding') } }
  const openers = { play, armory: () => setScreen('armory'), stall: () => needFiber('stall'), settings: () => setScreen('settings') }
  // The people in the village open the same screens as the quick menu. The ref keeps one listener on the current session.
  const village = useRef(openers)
  useEffect(() => { village.current = openers })
  useEffect(() => {
    const onOpen = (what: keyof typeof openers) => village.current[what]()
    gameEvents.on('village:open', onOpen)
    return () => { gameEvents.off('village:open', onOpen) }
  }, [])
  const onReady = useCallback((s: FiberSession) => { setSession(s); setScreen(after) }, [after])

  useEffect(() => {
    // Not while minute 1 is being paid: the run would start over whatever screen comes next. "Play without gear" is the way out.
    if (screen === 'run' || screen === 'title' || screen === 'starting') return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setScreen('title') }
    // Button B on a gamepad closes the panel too. It must go down while the panel is open.
    let held = true
    const pad = setInterval(() => {
      const raw = firstPad()
      const b = raw !== null && readPad(raw).held.skill
      if (b && !held) setScreen('title')
      held = b
    }, 100)
    addEventListener('keydown', onKey)
    return () => { removeEventListener('keydown', onKey); clearInterval(pad) }
  }, [screen])

  return (
    <>
      <div id="game" ref={host} />
      {/* The menu waits for the assets: starting a run before they are loaded breaks the scene until a reload. */}
      {screen === 'title' && !ready && <p className="title-menu">Loading...</p>}
      {screen === 'title' && ready && (
        <nav className="title-menu" aria-label="Quick menu">
          <Button variant="secondary" onClick={openers.play}>Play</Button>
          <Button variant="secondary" onClick={openers.armory}>Armory</Button>
          <Button variant="secondary" onClick={openers.stall}>My Stall</Button>
          <Button variant="secondary" onClick={openers.settings}>Settings</Button>
        </nav>
      )}
      {screen === 'settings' && <div className="overlay"><Settings session={session} onClose={() => setScreen('title')} /></div>}
      {screen === 'onboarding' && (
        <div className="overlay"><Onboarding onReady={onReady} onClose={() => setScreen('title')} /></div>
      )}
      {screen === 'armory' && (
        <div className="overlay"><Armory onRent={(l) => { setListing(l); needFiber('budget') }} onClose={() => setScreen('title')} /></div>
      )}
      {screen === 'budget' && session && listing && (
        <div className="overlay"><Budget listing={listing} session={session} onClose={() => setScreen('armory')}
          onStart={(r) => void startRental(r)} /></div>
      )}
      {screen === 'starting' && (
        <div className="overlay"><section className="panel"><h2>Paying minute 1...</h2><p className="muted">Your gear unlocks as soon as the first minute is paid over Fiber (a few seconds).</p><Button variant="secondary" onClick={playWithoutGear}>Play without gear</Button></section></div>
      )}
      {screen === 'summary' && receipt && (
        <div className="overlay"><Summary gearId={receipt.gearId} pricePerMin={receipt.pricePerMin} asset={receipt.asset} rows={receipt.rows} pending={receipt.pending} onAgain={play} onArmory={() => setScreen('armory')} /></div>
      )}
      {screen === 'stall' && session && (
        <div className="overlay"><Stall session={session} onClose={() => setScreen('title')} /></div>
      )}
    </>
  )
}
