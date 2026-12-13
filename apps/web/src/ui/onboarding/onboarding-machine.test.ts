import { describe, expect, it } from 'vitest'
import { FUNDS_NEEDED, initialOnboarding, onboardingReducer, type OnboardingEvent, type OnboardingState } from './onboarding-machine'

const run = (events: OnboardingEvent[], s: OnboardingState = initialOnboarding) => events.reduce(onboardingReducer, s)

describe('onboardingReducer', () => {
  it('needs 501 CKB (500 channel + 1 fee buffer) before connecting', () => {
    expect(FUNDS_NEEDED).toBe(50_100_000_000n)
    let s = run([{ type: 'NODE_STARTED', hasReadyChannel: false, hasPendingChannel: false, registered: false }])
    expect(s.step).toBe('funds')
    s = onboardingReducer(s, { type: 'BALANCE', shannons: 50_099_999_999n })
    expect(s.step).toBe('funds')
    s = onboardingReducer(s, { type: 'BALANCE', shannons: 50_100_000_000n })
    expect(s.step).toBe('connect')
  })

  it('maps channel states to progress and reaches register when ready', () => {
    let s = run([{ type: 'NODE_STARTED', hasReadyChannel: false, hasPendingChannel: false, registered: false }, { type: 'BALANCE', shannons: 60_000_000_000n }, { type: 'CONNECTED' }])
    expect(s.step).toBe('channel')
    s = onboardingReducer(s, { type: 'CHANNEL_STATE', state: 'SIGNING_COMMITMENT' })
    expect(s.channelProgress).toBe(3)
    s = onboardingReducer(s, { type: 'CHANNEL_STATE', state: 'CHANNEL_READY' })
    expect(s.step).toBe('register')
    expect(s.channelProgress).toBe(6)
  })

  it('keeps earlier steps done and offers retry on an error', () => {
    let s = run([{ type: 'NODE_STARTED', hasReadyChannel: false, hasPendingChannel: false, registered: false }, { type: 'BALANCE', shannons: 60_000_000_000n }])
    s = onboardingReducer(s, { type: 'ERROR', code: 'PEER_UNREACHABLE' })
    expect(s).toMatchObject({ step: 'connect', error: 'PEER_UNREACHABLE' })
    s = onboardingReducer(s, { type: 'RETRY' })
    expect(s).toMatchObject({ step: 'connect', error: null })
  })

  it('jumps straight to register or ready for a restored profile', () => {
    expect(run([{ type: 'NODE_STARTED', hasReadyChannel: true, hasPendingChannel: false, registered: false }]).step).toBe('register')
    expect(run([{ type: 'NODE_STARTED', hasReadyChannel: true, hasPendingChannel: false, registered: true }]).step).toBe('ready')
  })

  it('resumes at the channel step when a channel is still opening (reload mid-open)', () => {
    const s = run([{ type: 'NODE_STARTED', hasReadyChannel: false, hasPendingChannel: true, registered: false }])
    expect(s.step).toBe('channel')
  })

  it('finishes at ready after registration', () => {
    const s = run([{ type: 'NODE_STARTED', hasReadyChannel: true, hasPendingChannel: false, registered: false }, { type: 'REGISTERED' }])
    expect(s.step).toBe('ready')
  })
})
