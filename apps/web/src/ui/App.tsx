import { useCallback, useEffect, useRef, useState } from 'react'
import type Phaser from 'phaser'
import { createGame } from '../game/GameRoot'
import { gameEvents } from '../game/events'
import { Button } from './components/Button'
import { Onboarding } from './onboarding/Onboarding'
import type { FiberSession } from '../fiber/session'

type Screen = 'title' | 'run' | 'armory' | 'stall' | 'onboarding'

/** Phaser canvas + React overlays. Fiber code loads only when Armory, Stall or onboarding opens. */
export function App() {
  const host = useRef<HTMLDivElement>(null)
  const game = useRef<Phaser.Game | null>(null)
  const [screen, setScreen] = useState<Screen>('title')
  const [after, setAfter] = useState<Screen>('armory')
  const [session, setSession] = useState<FiberSession | null>(null)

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
          <Button variant="secondary" onClick={() => needFiber('armory')}>Armory</Button>
          <Button variant="secondary" onClick={() => needFiber('stall')}>My Stall</Button>
        </nav>
      )}
      {screen === 'onboarding' && (
        <div className="overlay"><Onboarding onReady={onReady} onClose={() => setScreen('title')} /></div>
      )}
      {(screen === 'armory' || screen === 'stall') && session && (
        <div className="overlay">
          <section className="panel"><p>{screen === 'armory' ? 'Armory' : 'My Stall'}: coming in Task 11/12.</p><Button onClick={() => setScreen('title')}>Back</Button></section>
        </div>
      )}
    </>
  )
}
