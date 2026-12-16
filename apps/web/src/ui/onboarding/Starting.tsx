import { Button } from '../components/Button'
import { Panel } from '../components/Panel'

/** Shown while the first minute is paid. No Esc here: "Play without gear" is the way out. */
export const Starting = ({ onSkip }: { onSkip: () => void }) => (
  <Panel title="Paying minute 1..." person="gatekeeper" width={36}>
    <div className="paying">
      <span className="hourglass" aria-hidden />
      <p>Your gear unlocks as soon as the first minute is paid over Fiber (a few seconds).</p>
      <Button variant="secondary" onClick={onSkip}>Play without gear</Button>
    </div>
  </Panel>
)
