import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { formatCkb } from '@locare/shared/amounts'
import { Button } from '../components/Button'
import { Panel } from '../components/Panel'
import { StageList, type Stage } from '../components/StageList'
import { CHANNEL_STAGES, FUNDS_NEEDED, initialOnboarding, onboardingReducer, type OnboardingState, type OnboardingStep } from './onboarding-machine'
import type { FiberSession } from '../../fiber/session'

const ORDER: OnboardingStep[] = ['wallet', 'funds', 'connect', 'channel', 'register', 'ready']
const ERRORS: Record<string, string> = {
  TAB_LOCKED: 'Locare is open in another tab. Close it, then retry.',
  NOT_ISOLATED: 'This page is not cross-origin isolated, so the Fiber node cannot start.',
  CHANNEL_TIMEOUT: 'The channel took too long to open. Your funds are safe; retry to check again.',
  CHANNEL_FAILED: 'Opening the channel failed. Your funds stay in your game wallet; retry.',
}

/** Guided join: game wallet -> test CKB -> connect to Bottle -> 500 CKB channel -> register (PRD F-04). */
export function Onboarding({ onReady, onClose }: { onReady: (s: FiberSession) => void; onClose: () => void }) {
  const [state, dispatch] = useReducer(onboardingReducer, initialOnboarding)
  const [session, setSession] = useState<FiberSession | null>(null)
  const busy = useRef(false)
  const lib = useRef<typeof import('../../fiber/session') | null>(null)

  const fail = (e: unknown) => dispatch({ type: 'ERROR', code: (e as Error).message || 'UNKNOWN' })

  const start = useCallback(async () => {
    try {
      lib.current ??= await import('../../fiber/session')
      const s = await lib.current.startSession()
      setSession(s)
      dispatch({ type: 'NODE_STARTED', hasReadyChannel: !!s.channel, hasPendingChannel: s.pendingChannel, registered: !!s.apiKey })
    } catch (e) { fail(e) }
  }, [])

  useEffect(() => { void start() }, [start])

  // Poll on-chain balance while waiting for faucet funds (every 5 s, visible tab only).
  useEffect(() => {
    if (state.step !== 'funds' || !session || !lib.current) return
    let stop = false
    const tick = async () => {
      if (stop || document.hidden) return
      try { dispatch({ type: 'BALANCE', shannons: await lib.current!.balanceOf(session) }) } catch { /* keep polling */ }
    }
    void tick()
    const id = setInterval(tick, 5_000)
    return () => { stop = true; clearInterval(id) }
  }, [state.step, session])

  // Drive the automatic steps once.
  useEffect(() => {
    if (!session || !lib.current || state.error || busy.current) return
    const l = lib.current
    const step = async (fn: () => Promise<void>) => { busy.current = true; try { await fn() } catch (e) { fail(e) } finally { busy.current = false } }
    if (state.step === 'connect') void step(async () => { dispatch({ type: 'CONNECTED' }) })
    if (state.step === 'channel') void step(async () => { await l.openChannel(session, (st) => dispatch({ type: 'CHANNEL_STATE', state: st })) })
    if (state.step === 'register') void step(async () => { await l.register(session); dispatch({ type: 'REGISTERED' }) })
    if (state.step === 'ready') onReady(session)
  }, [state.step, state.error, session, onReady])

  return <OnboardingView state={state} address={session?.fundingAddress} onClose={onClose} onRetry={() => { dispatch({ type: 'RETRY' }); if (!session) void start() }} />
}

/** What the player sees for one state of the join. */
export function OnboardingView({ state, address, onRetry, onClose }: { state: OnboardingState; address?: string; onRetry: () => void; onClose: () => void }) {
  const at = ORDER.indexOf(state.step)
  const mark = (i: number): Stage['state'] => (i < at ? 'done' : i === at ? 'current' : 'pending')
  const stages: Stage[] = [
    { label: 'Create game wallet (test network only)', state: mark(0), detail: state.step === 'wallet' && !state.error ? <p className="muted">Downloading and starting your browser Fiber node (about 7 MB, first time only)...</p> : undefined },
    { label: `Get test CKB (need ${formatCkb(FUNDS_NEEDED)} CKB)`, state: mark(1), detail: state.step === 'funds' ? (
      <>
        <p>Balance: {state.balance === null ? 'checking...' : formatCkb(state.balance)} CKB</p>
        {address && (
          <>
            <p>Send test CKB to your game wallet, then wait here:</p>
            <code className="inset address">{address}</code>
            <div className="row">
              <Button variant="secondary" onClick={() => navigator.clipboard.writeText(address)}>Copy address</Button>
              <a className="btn btn-secondary" href="https://faucet.nervos.org/" target="_blank" rel="noreferrer">Open faucet</a>
            </div>
            <p className="muted">Waiting for funds... (the faucet can take about 30 s)</p>
          </>
        )}
      </>
    ) : undefined },
    { label: 'Connect to the Fiber network (Bottle)', state: mark(2) },
    { label: 'Open payment channel (500 CKB locked, 400 spendable, refundable on close)', state: mark(3), detail: state.step === 'channel' ? (
      <>
        <span className="pips" aria-hidden>{CHANNEL_STAGES.map((c, i) => <i key={c} className={i < state.channelProgress ? 'on' : undefined} />)}</span>
        <p className="muted">{CHANNEL_STAGES[Math.max(0, state.channelProgress - 1)] ?? 'starting'} ({state.channelProgress}/6, about 1 min)</p>
      </>
    ) : undefined },
    { label: 'Register with Locare', state: mark(4) },
  ]

  return (
    <Panel title="Join Fiber (about 2 min)" person="gatekeeper" width={44} onClose={onClose}>
      <StageList stages={stages} />
      {state.error && (
        <div className="alert" role="alert">
          <p>{ERRORS[state.error] ?? `Something went wrong (${state.error}).`}</p>
          <Button onClick={onRetry}>Retry</Button>
        </div>
      )}
    </Panel>
  )
}
