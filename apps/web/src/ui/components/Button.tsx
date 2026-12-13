import type { ButtonHTMLAttributes } from 'react'

export function Button({ variant = 'primary', loading, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary'; loading?: boolean }) {
  return (
    <button className={`btn btn-${variant}`} aria-busy={loading || undefined} disabled={rest.disabled || loading} {...rest}>
      {loading ? <span className="dots" aria-hidden>...</span> : children}
    </button>
  )
}
