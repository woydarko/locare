import { useState } from 'react'
import { getSettings, saveSettings, type Settings as S } from '../../settings'
import { Panel } from '../components/Panel'

const VOLUMES: [keyof S, string][] = [['master', 'Master volume'], ['music', 'Music'], ['sfx', 'Sound effects']]

/** Settings (F-03, F-12): volumes, screen shake, flashes, key prompts. Saved on every change. */
export function Settings({ onClose }: { onClose: () => void }) {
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
      <p className="muted">Controls: WASD move, J or left click attack, K or Space dodge, L or right click gear skill, Esc or P pause.</p>
    </Panel>
  )
}
