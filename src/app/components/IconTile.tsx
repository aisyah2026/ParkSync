import type { ReactNode } from 'react'

/** Softly raised square that carries a feature icon. */
export function IconTile({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={`ps-tile grid size-[clamp(4rem,5.5vw,5.8rem)] shrink-0 place-items-center rounded-[28%] text-royal ${className}`}
      aria-hidden="true"
    >
      {children}
    </span>
  )
}
