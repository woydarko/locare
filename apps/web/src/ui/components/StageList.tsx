import type { ReactNode } from 'react'

export type Stage = { label: string; state: 'done' | 'current' | 'pending'; detail?: ReactNode }

/** Steps as a path: a mark per step; the details open under the current one. */
export function StageList({ stages }: { stages: Stage[] }) {
  return (
    <ol>
      {stages.map((s) => (
        <li key={s.label} className={`stage stage-${s.state}`} aria-current={s.state === 'current' ? 'step' : undefined}>
          <span className="stage-mark" aria-hidden />
          <span>{s.label}</span>
          {s.detail && <div className="stage-detail">{s.detail}</div>}
        </li>
      ))}
    </ol>
  )
}
