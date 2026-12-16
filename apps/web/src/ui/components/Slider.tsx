import type { CSSProperties, InputHTMLAttributes } from 'react'

/** A native range input over the kit groove. */
export function Slider({ min, max, value, ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { min: number; max: number; value: number }) {
  return (
    <span className="slider" style={{ '--at': max > min ? (value - min) / (max - min) : 0 } as CSSProperties}>
      <input type="range" min={min} max={max} value={value} {...rest} />
    </span>
  )
}
