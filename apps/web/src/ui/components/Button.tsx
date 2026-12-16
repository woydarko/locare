import { useRef, type ButtonHTMLAttributes, type MouseEvent } from 'react'
import { runOnce } from './run-once'

type Props = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'> & {
  variant?: 'primary' | 'secondary'
  wide?: boolean
  loading?: boolean
  /** Return the promise of slow work (payments!): further clicks are ignored until it settles. */
  onClick?: (e: MouseEvent<HTMLButtonElement>) => unknown
}

export function Button({ variant = 'primary', wide, loading, children, onClick, ...rest }: Props) {
  const running = useRef(false)
  return (
    <button {...rest} onClick={onClick && ((e) => void runOnce(running, () => onClick(e)))} className={`btn btn-${variant}${wide ? ' btn-wide' : ''}`} aria-busy={loading || undefined} disabled={rest.disabled || loading}>
      {/* The label stays in place while loading, so the button keeps its width and its name. */}
      {loading ? <><span className="btn-busy">{children}</span><span className="dots" aria-hidden /></> : children}
    </button>
  )
}
