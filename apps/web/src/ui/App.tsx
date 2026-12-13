import { useCallback, useEffect, useRef, useState } from 'react'
import type Phaser from 'phaser'
import { createGame } from '../game/GameRoot'
import { gameEvents } from '../game/events'
import { Button } from './components/Button'
import { Onboarding } from './onboarding/Onboarding'
import { Armory } from './armory/Armory'
import { Budget, type StartedRental } from './armory/Budget'
import type { FiberSession } from '../fiber/session'
import type { Listing } from '../api/client'

type Screen = 'title' | 'run' | 'armory' | 'budget' | 'stall' | 'onboarding'

/** Phaser canvas + React overlays. Fiber code loads only when Armory, Stall or onboarding opens. */
export function App() {
  const host = useRef<HTMLDivElement>(null)
  const game = useRef<Phaser.Game | null>(null)
  const [screen, setScreen] = useState<Screen>('title')
  const [after, setAfter] = useState<Screen>('armory')
  const [session, setSession] = useState<FiberSession | null>(null)
  const [listing, setListing] = useState<Listing | null>(null)
  const [rental, setRental] = useState<StartedRental | null>(null)

  useEffect(() => {
    const { game: g, dispose } = createGame(host.current!)
    game.current = g
    const onStart = () => setScreen('run')
    const onEnd = () => setScreen('title')
    gameEvents.on('run:start', onStart)
    gameEvents.on('run:end', onEnd)
    return () => { gameEvents.off('run:start', onStart); gameEvents.off('run:end', onEnd); dispose() }
  }, [])

  const play = () => game.current?.scene.start('Run')
  const needFiber = (target: Screen) => { if (session) setScreen(target); else { setAfter(target); setScreen('onboarding') } }
  const onReady = useCallback((s: FiberSession) => { setSession(s); setScreen(after) }, [after])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && screen !== 'run' && screen !== 'title') setScreen('title') }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [screen])

  return (
    <>
      <div id="game" ref={host} />
      {screen === 'title' && (
        <nav className="title-menu" aria-label="Main menu">
          <Button onClick={play} autoFocus>Play</Button>
          <Button variant="secondary" onClick={() => setScreen('armory')}>Armory</Button>
          <Button variant="secondary" onClick={() => needFiber('stall')}>My Stall</Button>
        </nav>
      )}
      {screen === 'onboarding' && (
        <div className="overlay"><Onboarding onReady={onReady} onClose={() => setScreen('title')} /></div>
      )}
      {screen === 'armory' && (
        <div className="overlay"><Armory onRent={(l) => { setListing(l); needFiber('budget') }} onClose={() => setScreen('title')} /></div>
      )}
      {screen === 'budget' && session && listing && (
        <div className="overlay"><Budget listing={listing} session={session} onClose={() => setScreen('armory')}
          onStart={(r) => { setRental(r); play() }} /></div>
      )}
      {screen === 'stall' && session && (
        <div className="overlay"><section className="panel"><p>My Stall: coming in Task 12.</p><Button onClick={() => setScreen('title')}>Back</Button></section></div>
      )}
    </>
  )
}
