import type { ButtonHTMLAttributes } from 'react'

export function Button({ variant = 'primary', wide, loading, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary'; wide?: boolean; loading?: boolean }) {
  return (
    <button {...rest} className={`btn btn-${variant}${wide ? ' btn-wide' : ''}`} aria-busy={loading || undefined} disabled={rest.disabled || loading}>
      {/* The label stays in place while loading, so the button keeps its width and its name. */}
      {loading ? <><span className="btn-busy">{children}</span><span className="dots" aria-hidden /></> : children}
    </button>
  )
}
