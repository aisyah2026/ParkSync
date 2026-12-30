interface CloudProps {
  shape?: 'wide' | 'small'
  /** Position, size and opacity utilities. */
  className?: string
  /** Seconds to offset the drift so that clouds do not move in step. */
  offset?: number
  /** Horizontal travel in pixels. Negative values drift left. */
  distance?: number
}

const sources = {
  wide: { src: '/images/landing/cloud-wide.webp', width: 1000, height: 520 },
  small: { src: '/images/landing/cloud-small.webp', width: 760, height: 460 },
} as const

/** Decorative drifting cloud. Place it inside a positioned parent. */
export function Cloud({ shape = 'wide', className = '', offset = 0, distance = 34 }: CloudProps) {
  return (
    <div className={`pointer-events-none absolute ${className}`} aria-hidden="true">
      <img
        {...sources[shape]}
        alt=""
        className="ps-cloud ps-drift block h-auto w-full"
        style={
          { animationDelay: `${-offset}s`, '--ps-drift-distance': `${distance}px` } as React.CSSProperties
        }
      />
    </div>
  )
}
