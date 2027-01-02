import { viewpoint } from '../../campus/data/viewpoints'
import { DEFAULT_SCENARIO, scenarios } from '../data/scenarios'
import type { ScenarioId } from '../types'

interface ScenarioRailProps {
  value: ScenarioId
  onChange: (id: ScenarioId) => void
  /** A row for small screens. */
  row?: boolean
}

/** The main presentation comes first, then the seven demonstrations in their order. */
const ordered = [...scenarios].sort((a, b) => Number(b.id === DEFAULT_SCENARIO) - Number(a.id === DEFAULT_SCENARIO))

/** Picks what the production demonstrates. */
export function ScenarioRail({ value, onChange, row = false }: ScenarioRailProps) {
  return (
    <div role="radiogroup" aria-label="Scenario" className={`ps-panel flex rounded-card p-2 ${row ? 'ps-scroll-none gap-1.5 overflow-x-auto' : 'ps-scroll max-h-full w-[7.6rem] flex-col gap-1 overflow-y-auto'}`}>
      {ordered.map((item) => {
        const active = item.id === value
        return (
          <label key={item.id} title={item.summary} className={`relative block shrink-0 cursor-pointer rounded-[1.25rem] p-1.5 transition-colors has-focus-visible:outline-3 has-focus-visible:-outline-offset-2 has-focus-visible:outline-royal ${row ? 'w-26' : ''} ${active ? 'bg-[image:var(--ps-gradient-royal)] text-white shadow-soft' : 'hover:bg-white'}`}>
            <input type="radio" name={row ? 'scenario-row' : 'scenario'} value={item.id} checked={active} onChange={() => onChange(item.id)} className="absolute inset-0 cursor-pointer appearance-none outline-none!" />
            <img src={viewpoint(item.thumb).image.thumb} width={320} height={200} alt="" className={`w-full rounded-[0.9rem] object-cover ${row ? 'h-11' : 'h-[clamp(1.9rem,5.4dvh,3.4rem)]'}`} />
            {item.id === DEFAULT_SCENARIO && <span className="absolute top-2.5 left-2.5 rounded-full bg-white px-2 py-0.5 text-[0.7rem] leading-none font-extrabold text-royal shadow-soft">3D</span>}
            <span className="mt-1 block px-0.5 text-center text-[0.82rem] leading-[1.15] font-bold text-balance">{item.name}</span>
          </label>
        )
      })}
    </div>
  )
}
