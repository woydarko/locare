// Lazy-loaded (dynamic import) so Play never downloads the Fiber WASM.
import type { Channel } from '@fiber-pay/sdk/browser'
import { getCapacity } from './balance'
import { BOTTLE } from './bottle'
import { ensureChannel, findReusableChannel, type ChannelStage } from './channel'
import { apiKeyStorageKey, identityName, profileStorageKey } from './identity'
import { startNode, type StartedNode } from './node'
import { loadOrCreateProfile } from './profile'
import { holdTabLock } from './tab-lock'
import { api, setApiKey, setReRegister } from '../api/client'

export type FiberSession = StartedNode & { identity: string; apiKey: string | null; channel: Channel | null; pendingChannel: boolean; ckbKey: `0x${string}` }
let current: Promise<FiberSession> | null = null

/** Start (once per tab) the browser Fiber node for this identity. */
export function startSession(): Promise<FiberSession> {
  current ??= (async () => {
    const identity = identityName()
    if (!(await holdTabLock(identity))) throw new Error('TAB_LOCKED')
    const profile = loadOrCreateProfile(profileStorageKey(identity))
    const started = await startNode(profile)
    const channels = (await started.node.listChannels()).channels
    const ready = findReusableChannel(channels, BOTTLE.pubkey)
    const apiKey = localStorage.getItem(apiKeyStorageKey(identity))
    setApiKey(apiKey)
    const session: FiberSession = { ...started, identity, apiKey, ckbKey: profile.ckbKey, channel: ready && String(ready.state.state_name) === 'CHANNEL_READY' ? ready : null, pendingChannel: !!ready && String(ready.state.state_name) !== 'CHANNEL_READY' }
    // A dead stored key (DB reset, lost row) silently re-registers once.
    setReRegister(() => register(session))
    return session
  })()
  current.catch(() => { current = null })
  return current
}

export const balanceOf = (s: FiberSession) => getCapacity(s.fundingLock)

export async function openChannel(s: FiberSession, onState: (state: ChannelStage) => void): Promise<Channel> {
  s.channel = await ensureChannel(s.node, onState)
  return s.channel
}

export async function register(s: FiberSession): Promise<string> {
  const { apiKey } = await api.registerDevice(s.pubkey)
  localStorage.setItem(apiKeyStorageKey(s.identity), apiKey)
  setApiKey(apiKey)
  s.apiKey = apiKey
  return apiKey
}
