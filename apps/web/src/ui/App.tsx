import { useEffect, useRef } from 'react'
import { createGame } from '../game/GameRoot'

/** Hosts the Phaser canvas; React overlays (Armory, Stall, Onboarding) mount above it in later tasks. */
export function App() {
  const host = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const game = createGame(host.current!)
    return () => game.destroy(true)
  }, [])
  return <div id="game" ref={host} />
}
