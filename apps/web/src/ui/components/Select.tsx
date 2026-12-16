import type { SelectHTMLAttributes } from 'react'

/** A native select in the kit frame. Esc on an open list closes the list only; without this the page would close the whole panel. */
export const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...props} className="field select" onKeyDown={(e) => { if (e.key === 'Escape' && CSS.supports('selector(:open)') && e.currentTarget.matches(':open')) e.stopPropagation() }} />
)
