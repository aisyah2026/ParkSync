import type { HTMLAttributes } from 'react'

/** Frosted floating surface for widgets, cards and control panels. */
export function GlassPanel({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`ps-glass rounded-card ${className}`} {...rest} />
}
