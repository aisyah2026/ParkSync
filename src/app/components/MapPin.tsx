interface MapPinProps {
  kind: 'destination' | 'parking'
  /** Where the tip touches, as percentages of the positioned parent. */
  x: number
  y: number
  /** Width as a percentage of the parent. */
  width: number
  /** Seconds to offset the hover motion. */
  offset?: number
}

/** Floating 3D map marker, anchored by its tip. */
export function MapPin({ kind, x, y, width, offset = 0 }: MapPinProps) {
  return (
    <span
      className="pointer-events-none absolute"
      style={{ left: `${x}%`, top: `${y}%`, width: `${width}%`, transform: 'translate(-47.2%, -95%)' }}
      aria-hidden="true"
    >
      <img
        src={`/images/landing/pin-${kind}.webp`}
        width={360}
        height={484}
        alt=""
        className="ps-pin block h-auto w-full"
        style={{ animationDelay: `${-offset}s` }}
      />
    </span>
  )
}
