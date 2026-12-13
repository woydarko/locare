export type Stage = { label: string; state: 'done' | 'current' | 'pending'; detail?: string }

export function StageList({ stages }: { stages: Stage[] }) {
  return (
    <ol className="stages">
      {stages.map((s) => (
        <li key={s.label} className={`stage stage-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className="stage-mark" aria-hidden>{s.state === 'done' ? '[x]' : s.state === 'current' ? '[>]' : '[ ]'}</span>
          <span>{s.label}</span>
          {s.detail && <span className="stage-detail">{s.detail}</span>}
        </li>
      ))}
    </ol>
  )
}
