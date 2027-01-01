import { ChevronLeft, ChevronRight, Layers, LocateFixed, Maximize, Minimize, Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'

function Round({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} aria-pressed={pressed} onClick={onClick} className={`grid size-11 place-items-center rounded-full transition-colors ${pressed ? 'bg-[image:var(--ps-gradient-royal)] text-white' : 'text-navy hover:bg-white hover:text-royal'}`}>
      {children}
    </button>
  )
}

interface ViewControlsProps {
  onZoomIn: () => void
  onZoomOut: () => void
  onRecenter: () => void
  /** Moves to the camera before or after this one. Null where there is only one. */
  onTurn: ((step: 1 | -1) => void) | null
  turnLabel: string
  fullscreen: { active: boolean; supported: boolean; toggle: () => void }
  layersOpen: boolean
  /** Null where the layers do not apply. */
  onLayers: (() => void) | null
}

export function ViewControls({ onZoomIn, onZoomOut, onRecenter, onTurn, turnLabel, fullscreen, layersOpen, onLayers }: ViewControlsProps) {
  const group = 'ps-panel flex flex-col rounded-full p-1'
  return (
    <div role="group" aria-label="Camera controls" className="flex flex-col items-end gap-2.5">
      {onLayers && <div className={group}>
        <Round label={layersOpen ? 'Hide layers' : 'Show layers'} pressed={layersOpen} onClick={onLayers}><Layers size={20} strokeWidth={2.4} aria-hidden="true" /></Round>
      </div>}
      <div className={group}>
        <Round label="Zoom in" onClick={onZoomIn}><Plus size={21} strokeWidth={2.5} aria-hidden="true" /></Round>
        <Round label="Zoom out" onClick={onZoomOut}><Minus size={21} strokeWidth={2.5} aria-hidden="true" /></Round>
        <Round label="Recenter the view" onClick={onRecenter}><LocateFixed size={20} strokeWidth={2.4} aria-hidden="true" /></Round>
      </div>
      {onTurn && (
        <div className="ps-panel flex rounded-full p-1">
          <Round label={`Previous ${turnLabel}`} onClick={() => onTurn(-1)}><ChevronLeft size={21} strokeWidth={2.6} aria-hidden="true" /></Round>
          <Round label={`Next ${turnLabel}`} onClick={() => onTurn(1)}><ChevronRight size={21} strokeWidth={2.6} aria-hidden="true" /></Round>
        </div>
      )}
      {fullscreen.supported && (
        <div className={group}>
          <Round label={fullscreen.active ? 'Exit fullscreen' : 'Fullscreen'} pressed={fullscreen.active} onClick={fullscreen.toggle}>
            {fullscreen.active ? <Minimize size={19} strokeWidth={2.5} aria-hidden="true" /> : <Maximize size={19} strokeWidth={2.5} aria-hidden="true" />}
          </Round>
        </div>
      )}
    </div>
  )
}
