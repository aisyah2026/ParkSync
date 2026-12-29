import { X } from 'lucide-react'
import { layerOptions } from '../layerOptions'
import type { CampusLayerId, CampusLayers } from '../types'

interface LayerPanelProps {
  layers: CampusLayers
  /** Layers with nothing to show in the current view. */
  idle: CampusLayerId[]
  onChange: (id: CampusLayerId, on: boolean) => void
  onClose: () => void
}

/** Switches for what is drawn over the campus. */
export function LayerPanel({ layers, idle, onChange, onClose }: LayerPanelProps) {
  return (
    <section aria-label="Map layers" className="ps-panel ps-enter flex max-h-full w-[min(19.5rem,calc(100vw-5rem))] flex-col overflow-hidden rounded-card">
      <header className="flex items-center justify-between pt-3 pr-3 pl-5">
        <h2 className="font-heading text-lg font-extrabold tracking-tight">Layers</h2>
        <button type="button" aria-label="Close layers" onClick={onClose} className="grid size-11 place-items-center rounded-full text-ink hover:bg-white"><X size={20} aria-hidden="true" /></button>
      </header>
      <ul className="ps-scroll min-h-0 flex-1 overflow-y-auto px-2.5 pb-3">
        {layerOptions.map(({ id, label, note, Icon }) => (
          <li key={id}>
            <label className="flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl px-2.5 py-1.5 hover:bg-white has-focus-visible:outline-3 has-focus-visible:outline-royal">
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl transition-colors ${layers[id] ? 'bg-[image:var(--ps-gradient-royal)] text-white' : 'bg-powder text-ink'}`} aria-hidden="true"><Icon size={18} strokeWidth={2.4} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.95rem] leading-tight font-semibold">{label}</span>
                <span className="block text-[0.8rem] leading-snug text-ink-muted">{idle.includes(id) ? 'Nothing to show in this view' : note}</span>
              </span>
              <input type="checkbox" role="switch" checked={layers[id]} onChange={(event) => onChange(id, event.target.checked)} className="ps-switch" />
            </label>
          </li>
        ))}
      </ul>
    </section>
  )
}
