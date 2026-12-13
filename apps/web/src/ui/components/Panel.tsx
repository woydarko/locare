import type { ReactNode } from 'react'

export function Panel({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  return (
    <section className="panel" role="dialog" aria-label={title}>
      <header className="panel-head">
        <h2>{title}</h2>
        {onClose && <button className="btn btn-secondary" onClick={onClose} aria-label="Close">Esc</button>}
      </header>
      {children}
    </section>
  )
}
