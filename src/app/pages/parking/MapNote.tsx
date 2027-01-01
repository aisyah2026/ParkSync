import { Info } from 'lucide-react'
import { MapCredit } from '../../../campus/MapCredit'

/** What the map is, what it is not, and whose data it uses. */
export function MapNote({ className = '' }: { className?: string }) {
  return (
    <div className={`ps-panel pointer-events-auto flex min-h-11 items-center gap-2 rounded-3xl px-4 py-1.5 text-sm leading-tight text-ink max-md:absolute max-md:bottom-0 max-md:left-36 max-md:px-3 max-md:text-[0.68rem] ${className}`}>
      <Info size={16} className="shrink-0 text-royal max-md:hidden" aria-hidden="true" />
      <p>
        <span className="font-semibold md:hidden">UM campus, stylised. Simulated. </span>
        <span className="hidden md:inline">Stylised UM campus with simulated parking. Not GPS. </span>
        <MapCredit />
      </p>
    </div>
  )
}
