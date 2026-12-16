import type { CSSProperties, ReactNode } from 'react'

export type Person = 'blacksmith' | 'merchant' | 'tinker' | 'gatekeeper'

/** The common frame: a sign with the title and the person the panel belongs to. `width` is in em (10 kit pixels). */
export function Panel({ title, person, width, onClose, children }: { title: string; person: Person; width?: number; onClose?: () => void; children: ReactNode }) {
  return (
    <section className="panel" role="dialog" aria-label={title} style={width ? { '--panel-width': `${width}em` } as CSSProperties : undefined}>
      <header className="panel-head">
        <span className="portrait" style={{ '--face': `url('/assets/ui/kit/face-${person}.png')` } as CSSProperties} aria-hidden />
        <div className="sign"><h2>{title}</h2></div>
        {onClose && <button className="btn-esc" onClick={onClose} aria-label="Close">Esc</button>}
      </header>
      <div className="panel-body">{children}</div>
    </section>
  )
}
