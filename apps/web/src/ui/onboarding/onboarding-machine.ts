export type OnboardingStep = 'wallet' | 'funds' | 'connect' | 'channel' | 'register' | 'ready'
export type OnboardingState = { step: OnboardingStep; channelProgress: number; balance: bigint | null; error: string | null }
export type OnboardingEvent =
  | { type: 'NODE_STARTED'; hasReadyChannel: boolean; hasPendingChannel: boolean; registered: boolean }
  | { type: 'BALANCE'; shannons: bigint }
  | { type: 'CONNECTED' }
  | { type: 'CHANNEL_STATE'; state: string }
  | { type: 'REGISTERED' }
  | { type: 'ERROR'; code: string }
  | { type: 'RETRY' }

/** 500 CKB channel funding + 1 CKB for the funding transaction fee. */
export const FUNDS_NEEDED = 50_100_000_000n
export const CHANNEL_STAGES = ['NEGOTIATING_FUNDING', 'COLLABORATING_FUNDING_TX', 'SIGNING_COMMITMENT', 'AWAITING_TX_SIGNATURES', 'AWAITING_CHANNEL_READY', 'CHANNEL_READY'] as const
export const initialOnboarding: OnboardingState = { step: 'wallet', channelProgress: 0, balance: null, error: null }

export function onboardingReducer(s: OnboardingState, e: OnboardingEvent): OnboardingState {
  switch (e.type) {
    case 'NODE_STARTED':
      if (e.hasReadyChannel) return { ...s, error: null, step: e.registered ? 'ready' : 'register', channelProgress: 6 }
      // A channel still opening (reload mid-open) already locked its 500 CKB: resume watching it, never ask for funds again.
      return { ...s, error: null, step: e.hasPendingChannel ? 'channel' : 'funds', channelProgress: 0 }
    case 'BALANCE':
      return { ...s, balance: e.shannons, step: s.step === 'funds' && e.shannons >= FUNDS_NEEDED ? 'connect' : s.step }
    case 'CONNECTED':
      return s.step === 'connect' ? { ...s, step: 'channel', error: null } : s
    case 'CHANNEL_STATE': {
      const progress = CHANNEL_STAGES.indexOf(e.state as (typeof CHANNEL_STAGES)[number]) + 1
      if (progress === 0) return s
      return { ...s, channelProgress: progress, step: progress === 6 ? 'register' : 'channel' }
    }
    case 'REGISTERED':
      return { ...s, step: 'ready', error: null }
    case 'ERROR':
      return { ...s, error: e.code }
    case 'RETRY':
      return { ...s, error: null }
  }
}
