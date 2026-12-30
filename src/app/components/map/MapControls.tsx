import { LocateFixed, LocateOff, Maximize, Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'

interface MapControlsProps {
  bottom: number
  onZoomIn: () => void
  onZoomOut: () => void
  onRefit: () => void
  onLocate: () => void
  locationOff: boolean
}

function ControlButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="grid size-11 place-items-center rounded-full text-navy transition-colors hover:bg-white hover:text-royal"
    >
      {children}
    </button>
  )
}

export function MapControls({ bottom, onZoomIn, onZoomOut, onRefit, onLocate, locationOff }: MapControlsProps) {
  return (
    <div className="absolute right-3 z-20 flex flex-col gap-2.5 transition-[bottom] duration-300 md:right-4" style={{ bottom: bottom + 14 }}>
      <div className="ps-panel hidden flex-col rounded-full p-1 md:flex">
        <ControlButton label="Zoom in" onClick={onZoomIn}><Plus size={21} strokeWidth={2.5} /></ControlButton>
        <ControlButton label="Zoom out" onClick={onZoomOut}><Minus size={21} strokeWidth={2.5} /></ControlButton>
      </div>
      <div className="ps-panel flex flex-col rounded-full p-1">
        <span className="contents md:hidden">
          <ControlButton label="Zoom in" onClick={onZoomIn}><Plus size={21} strokeWidth={2.5} /></ControlButton>
          <ControlButton label="Zoom out" onClick={onZoomOut}><Minus size={21} strokeWidth={2.5} /></ControlButton>
        </span>
        <span className="hidden md:contents">
          <ControlButton label="Reset map view" onClick={onRefit}><Maximize size={19} strokeWidth={2.5} /></ControlButton>
        </span>
        <ControlButton label={locationOff ? 'Location is off' : 'Recenter on my location'} onClick={onLocate}>
          {locationOff ? <LocateOff size={21} strokeWidth={2.4} className="text-rose-deep" /> : <LocateFixed size={21} strokeWidth={2.4} className="text-royal" />}
        </ControlButton>
      </div>
    </div>
  )
}
