import { useState } from 'react'
import { api } from '../../api/client'
import { CloseTimeout, closeChannel, waitClosed } from '../../fiber/close'
import type { FiberSession } from '../../fiber/session'
import { rentalState } from '../../game/rental-state'
import { Button } from '../components/Button'
import { getSettings, saveSettings, type Settings as S } from '../../settings'
import { Panel } from '../components/Panel'

const VOLUMES: [keyof S, string][] = [['master', 'Master volume'], ['music', 'Music'], ['sfx', 'Sound effects']]

/** Settings (F-03, F-12): volumes, screen shake, flashes, key prompts. Saved on every change. */
export function Settings({ session, onClose }: { session?: FiberSession | null; onClose: () => void }) {
  const [s, setS] = useState(getSettings)
  const set = (patch: Partial<S>) => { const next = { ...s, ...patch }; setS(next); saveSettings(next) }
  return (
    <Panel title="Settings" onClose={onClose}>
      {VOLUMES.map(([key, label]) => (
        <label key={key} className="row">
          {label} {Math.round((s[key] as number) * 100)}%
          <input type="range" min={0} max={100} value={Math.round((s[key] as number) * 100)} onChange={(e) => set({ [key]: Number(e.target.value) / 100 })} />
        </label>
      ))}
      <label className="row">
        Screen shake
        <select value={s.shake} onChange={(e) => set({ shake: e.target.value as S['shake'] })}>
          <option value="full">Full</option>
          <option value="low">Low</option>
          <option value="off">Off</option>
        </select>
      </label>
      <label className="row"><input type="checkbox" checked={s.flashes} onChange={(e) => set({ flashes: e.target.checked })} /> Screen flashes</label>
      <label className="row"><input type="checkbox" checked={s.alwaysShowPrompts} onChange={(e) => set({ alwaysShowPrompts: e.target.checked })} /> Always show key prompts</label>
      {session && <CloseChannel session={session} />}
      <p className="muted">Controls: WASD move, J or left click attack, K or Space dodge, L or right click gear skill, Esc or P pause.</p>
    </Panel>
  )
}

const CLOSE_ERRORS: Record<string, string> = {
  RENTAL_ACTIVE: 'Finish your current rental first.',
  STALL_OPEN: 'Close your listings in My Stall first, so renters are not left paying a stall that cannot receive.',
  NO_CHANNEL: 'You have no open channel.',
  CLOSE_TIMEOUT: 'Bottle has not confirmed the close yet. Check again in a few minutes.',
}

/** F-14: cooperative channel close; the refund lands on the player's own CKB address. */
function CloseChannel({ session }: { session: FiberSession }) {
  const [state, setState] = useState<'idle' | 'confirm' | 'closing' | { tx: string | null } | { error: string; retryId?: string }>('idle')
  const [chState, setChState] = useState<string | null>(null)
  const clock = { now: Date.now, sleep: (ms: number) => new Promise<void>((r) => setTimeout(r, ms)), onState: setChState }
  const run = async (op: () => Promise<{ txHash: string | null }>) => {
    setState('closing')
    try {
      setState({ tx: (await op()).txHash })
    } catch (e) {
      const code = (e as Error).message
      setState({ error: CLOSE_ERRORS[code] ?? `Close failed: ${code}`, retryId: e instanceof CloseTimeout ? e.channelId : undefined })
    }
  }
  const close = () => run(async () => {
    const mine = session.pubkey.replace(/^0x/, '').toLowerCase()
    if ((await api.listGear()).some((l) => l.status === 'open' && l.ownerFiberPubkey.replace(/^0x/, '').toLowerCase() === mine)) throw new Error('STALL_OPEN')
    return closeChannel(session.node, { rentalActive: rentalState.active, ...clock })
  })
  const recheck = (id: string) => run(() => waitClosed(session.node, id, { ...clock, deadlineMs: 120_000 }))
  return (
    <section aria-label="Channel">
      <h3>Channel</h3>
      {state === 'idle' && <Button variant="secondary" onClick={() => setState('confirm')}>Close channel and get CKB back</Button>}
      {state === 'confirm' && (
        <>
          <p>This closes your Bottle channel cooperatively. Your balance returns to your CKB address on chain within a few minutes. You cannot rent or earn until you open a new channel (reload the page).</p>
          <div className="row"><Button onClick={() => void close()}>Close channel</Button><Button variant="secondary" onClick={() => setState('idle')}>Keep it open</Button></div>
        </>
      )}
      {state === 'closing' && <p className="muted">Closing with Bottle... this can take a few minutes.{chState ? ` Channel state: ${chState}.` : ''}</p>}
      {typeof state === 'object' && 'tx' in state && (
        <p>Closed. Refund: {state.tx
          ? <a href={`https://testnet.explorer.nervos.org/transaction/${state.tx}`} target="_blank" rel="noreferrer">{state.tx.slice(0, 10)}...{state.tx.slice(-6)}</a>
          : <a href={`https://testnet.explorer.nervos.org/address/${session.fundingAddress}`} target="_blank" rel="noreferrer">see your address on the explorer</a>}</p>
      )}
      {typeof state === 'object' && 'error' in state && (
        <>
          <p className="error" role="alert">{state.error}{chState ? ` Last state: ${chState}.` : ''}</p>
          {state.retryId && <Button variant="secondary" onClick={() => void recheck(state.retryId!)}>Check again</Button>}
        </>
      )}
    </section>
  )
}
