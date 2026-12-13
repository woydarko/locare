import type { HexString } from '@locare/shared/amounts'

export type Profile = { fiberKey: HexString; ckbKey: HexString; identifier: string }

export const toHex = (bytes: Uint8Array): HexString =>
  `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`

export function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/^0x/, '')
  return Uint8Array.from(clean.match(/../g) ?? [], (b) => parseInt(b, 16))
}

/** Burner identity kept in localStorage (testnet only, see SECURITY.md). */
export function loadOrCreateProfile(storageKey: string): Profile {
  const saved = localStorage.getItem(storageKey)
  if (saved) {
    // Never silently replace a damaged profile: it may own a funded channel.
    let p: Partial<Profile>
    try { p = JSON.parse(saved) } catch { throw new Error('PROFILE_CORRUPT') }
    const key = /^0x[0-9a-f]{64}$/
    if (!key.test(String(p.fiberKey)) || !key.test(String(p.ckbKey)) || typeof p.identifier !== 'string') throw new Error('PROFILE_CORRUPT')
    return p as Profile
  }
  const profile: Profile = {
    fiberKey: toHex(crypto.getRandomValues(new Uint8Array(32))),
    ckbKey: toHex(crypto.getRandomValues(new Uint8Array(32))),
    identifier: crypto.randomUUID(),
  }
  localStorage.setItem(storageKey, JSON.stringify(profile))
  return profile
}
