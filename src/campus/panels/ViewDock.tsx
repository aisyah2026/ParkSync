import { useEffect, useRef } from 'react'
import type { CampusViewMode } from '../types'
import { viewModes } from '../viewModes'

/** How much room there is: a small icon over a small label, labels alone, or both side by side. */
export type DockSize = 'stacked' | 'labels' | 'compact' | 'full'

const itemClass: Record<DockSize, string> = {
  stacked: 'min-h-13 min-w-0 flex-1 flex-col justify-center gap-0.5 rounded-2xl text-[0.66rem] tracking-tight',
  labels: 'min-h-11 shrink-0 gap-2 rounded-full px-2.5 text-[0.9rem]',
  compact: 'min-h-11 shrink-0 gap-1.5 rounded-full px-2.5 text-[0.9rem]',
  full: 'min-h-11 shrink-0 gap-2 rounded-full px-4 text-[0.95rem]',
}

/** Switches between the seven ways of looking at the campus. */
export function ViewDock({ value, onChange, size = 'full', className = '' }: { size?: DockSize; value: CampusViewMode; onChange: (mode: CampusViewMode) => void; className?: string }) {
  const dock = useRef<HTMLDivElement>(null)
  // On narrow screens the row scrolls, so bring the current view into sight.
  useEffect(() => {
    const row = dock.current
    const active = row?.querySelector<HTMLElement>('label:has(:checked)')
    if (row && active) row.scrollTo({ left: active.offsetLeft - (row.clientWidth - active.offsetWidth) / 2 })
  }, [value])
  return (
    <div ref={dock} role="radiogroup" aria-label="Campus view" className={`ps-panel relative ps-scroll-none flex max-w-full overflow-x-auto p-1.5 ${size === 'stacked' ? 'w-full rounded-3xl' : 'min-w-0 rounded-full'} ${className}`}>
      {viewModes.map(({ id, label, Icon }) => {
        const active = id === value
        return (
          <label key={id} className={`relative flex cursor-pointer items-center font-semibold transition-colors has-focus-visible:outline-3 has-focus-visible:outline-royal ${itemClass[size]} ${active ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft' : 'text-navy hover:bg-white'}`}>
            <input type="radio" name="campus-view" value={id} checked={active} onChange={() => onChange(id)} className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none!" />
            {size !== 'labels' && <Icon size={18} strokeWidth={2.4} aria-hidden="true" />}
            {label}
          </label>
        )
      })}
    </div>
  )
}
