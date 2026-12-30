import { useEffect, useRef } from 'react'
import type { CampusViewMode } from '../types'
import { viewModes } from '../viewModes'

/** Switches between the seven ways of looking at the campus. */
export function ViewDock({ value, onChange, className = '' }: { value: CampusViewMode; onChange: (mode: CampusViewMode) => void; className?: string }) {
  const dock = useRef<HTMLDivElement>(null)
  // On narrow screens the row scrolls, so bring the current view into sight.
  useEffect(() => {
    const row = dock.current
    const active = row?.querySelector<HTMLElement>('label:has(:checked)')
    if (row && active) row.scrollTo({ left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2 })
  }, [value])
  return (
    <div ref={dock} role="radiogroup" aria-label="Campus view" className={`ps-panel relative ps-scroll-none flex max-w-full overflow-x-auto rounded-full p-1.5 ${className}`}>
      {viewModes.map(({ id, label, Icon }) => {
        const active = id === value
        return (
          <label key={id} className={`relative flex min-h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[0.95rem] font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-royal lg:px-4 ${active ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft' : 'text-navy hover:bg-white'}`}>
            <input type="radio" name="campus-view" value={id} checked={active} onChange={() => onChange(id)} className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none!" />
            <Icon size={18} strokeWidth={2.4} aria-hidden="true" />
            {label}
          </label>
        )
      })}
    </div>
  )
}
