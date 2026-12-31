import { ArrowLeft, Check, CircleHelp, Lock, Navigation, Star } from 'lucide-react'
import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { Button } from '../../components/Button'
import { ButtonLink } from '../../components/ButtonLink'
import { EmptyState } from '../../components/EmptyState'
import { AggregateAreaView } from '../../components/parking/AggregateAreaView'
import { AppBar } from '../../components/parking/AppBar'
import { BayMap } from '../../components/parking/BayMap'
import { PreviewMenu } from '../../components/parking/PreviewMenu'
import { StatusLegend, type LegendItem } from '../../components/parking/StatusLegend'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { useParkSyncStore } from '../../../stores/useParkSyncStore'
import { recommendBay } from '../../../simulation/recommendation'
import type { ParkingStatus } from '../../../types'
import { availabilityLevel, freeSpaces } from '../../../utils/availability'
import { paths } from './paths'
import { useJourney } from './useJourney'

const swatch = 'grid h-8 w-7 place-items-center rounded-lg'
const bayLegend: LegendItem[] = [
  { id: 'recommended', label: 'Recommended', symbol: <span className={`${swatch} bg-[image:var(--ps-gradient-royal)] text-white`}><Star size={14} fill="currentColor" /></span> },
  { id: 'selected', label: 'Your choice', symbol: <span className={`${swatch} bg-[image:var(--ps-gradient-action)] text-white`}><Check size={16} strokeWidth={3.4} /></span> },
  { id: 'available', label: 'Available', symbol: <span className={`${swatch} border-2 border-sky-soft bg-white font-heading text-xs font-extrabold text-royal-deep`}>A1</span> },
  { id: 'occupied', label: 'Occupied', symbol: <span className={`${swatch} ps-asphalt`}><img src="/images/app/top-white.webp" alt="" className="h-6 w-auto" /></span> },
  { id: 'restricted', label: 'Restricted', symbol: <span className={`${swatch} border-2 border-dashed border-white bg-[#5b6b94] text-white`}><Lock size={13} strokeWidth={2.8} /></span> },
  { id: 'unverified', label: 'Not verified', symbol: <span className={`${swatch} border-2 border-dashed border-[var(--ps-status-unverified)] bg-[#e6e1f5] text-[var(--ps-unverified-text)]`}><CircleHelp size={15} strokeWidth={2.6} /></span> },
]

/** Screen 5: pick a bay, or see the total where bays are not reported. */
export function BaysScreen() {
  const navigate = useNavigate()
  const portrait = !useMediaQuery('(min-width: 64rem)')
  const { destination, area, bay } = useJourney()
  const setParkingBay = useParkSyncStore((state) => state.setParkingBay)
  const userRole = useParkSyncStore((state) => state.userRole)
  const vehicleType = useParkSyncStore((state) => state.vehicleType)
  const layout = area?.layout
  const allBays = layout?.sections.flatMap((section) => section.rows.flat()) ?? []
  // Phase 6D.1 §3: the recommended bay is role-aware and vehicle-aware
  // through the shared engine, never the layout's legacy recommendedBayId.
  // The driver's explicit choice is passed back so it is kept when valid and
  // never silently replaced when invalid (recommendBay returns null then).
  const engineBay = area ? recommendBay(area, userRole, vehicleType, bay?.id ?? null) : null
  const recommended = engineBay ? allBays.find((item) => item.id === engineBay.bayId) ?? null : null
  const chosen = bay ?? recommended
  const [sectionId, setSectionId] = useState(() => chosen?.label.charAt(0) ?? 'A')

  if (!destination || !area) return <Navigate to={paths.map} replace />

  const back = paths.details(destination.id, area.id)
  const level = availabilityLevel(area)
  const section = layout?.sections.find((item) => item.id === sectionId) ?? layout?.sections[0]
  const count = (status: ParkingStatus) => allBays.filter((item) => item.status === status).length
  const legend = bayLegend.map((item) => (['available', 'occupied', 'restricted', 'unverified'].includes(item.id) ? { ...item, note: String(count(item.id as ParkingStatus)) } : item))
  const start = () => {
    if (chosen) setParkingBay(chosen)
    navigate(paths.drive(destination.id, area.id))
  }

  const confirm = (
    <div className="flex items-center gap-4">
      <span className={`grid h-15 w-13 shrink-0 place-items-center rounded-xl font-heading text-lg font-extrabold text-white ${bay ? 'bg-[image:var(--ps-gradient-action)]' : 'bg-[image:var(--ps-gradient-royal)]'}`}>{chosen?.label ?? '–'}</span>
      <div className="min-w-0 flex-1" aria-live="polite">
        <p className="leading-tight font-bold">{!chosen ? 'No bay available' : bay ? 'Your choice' : 'Recommended bay'}</p>
        <p className="text-sm leading-snug text-ink">Not reserved. It may be taken before you arrive.</p>
      </div>
    </div>
  )

  return (
    <div className="ps-atmosphere relative flex min-h-dvh flex-col">
      <AppBar actions={<PreviewMenu allowScreenStates={false} />} />
      <main className="mx-auto flex w-full max-w-[96rem] flex-1 flex-col gap-5 px-4 pt-[calc(var(--ps-appbar)+1.75rem)] pb-6 lg:flex-row lg:gap-6 lg:pb-4">
        <div className="flex min-w-0 flex-1 flex-col lg:order-2">
          <div className="flex items-start gap-2">
            <Link to={back} aria-label="Back to parking details" className="ps-panel grid size-11 shrink-0 place-items-center rounded-full text-royal-deep"><ArrowLeft size={22} strokeWidth={2.5} aria-hidden="true" /></Link>
            <div className="pl-1">
              <h1 className="font-heading text-2xl leading-tight font-extrabold tracking-tight text-balance md:text-3xl">{layout ? 'Choose your bay' : area.name}</h1>
              <p className="mt-0.5 text-ink">{layout ? `${area.name}, ${level === 'unverified' ? 'not verified' : `${freeSpaces(area)} of ${area.totalBays} free`}` : 'Total count only'}</p>
            </div>
          </div>

          {layout && section ? (
            <>
              {layout.sections.length > 1 && (
                <div role="group" aria-label="Sections" className="ps-scroll-none -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pt-1.5 pb-5 -mb-3.5 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
                  {layout.sections.map((item) => {
                    const free = item.rows.flat().filter((entry) => entry.status === 'available').length
                    return (
                      <button key={item.id} type="button" aria-pressed={item.id === section.id} onClick={() => setSectionId(item.id)} className="group ps-panel min-h-12 shrink-0 rounded-full px-5 text-[0.95rem] font-bold transition" style={item.id === section.id ? { background: 'var(--ps-gradient-royal)', color: '#fff' } : undefined}>
                        {item.label}
                        <span className={`ml-2 font-medium ${item.id === section.id ? 'text-white' : 'text-ink'}`}>{free} free</span>
                      </button>
                    )
                  })}
                </div>
              )}
              <div className="mt-4 flex flex-1 items-center">
                <div className="w-full"><BayMap key={section.id} layout={layout} section={section} selectedBayId={bay?.id ?? null} onSelect={setParkingBay} portrait={portrait} /></div>
              </div>
              <p className="mt-4 text-center text-sm text-ink">Conceptual layout with simulated bays. The real layout may differ.</p>
            </>
          ) : (
            <div className="mt-4 flex flex-1 items-center justify-center"><AggregateAreaView area={area} /></div>
          )}
        </div>

        <aside className={`ps-panel flex flex-col gap-5 rounded-card p-5 lg:order-1 lg:w-[20rem] lg:shrink-0 ${layout ? '' : 'lg:self-start'}`}>
          {layout ? (
            <>
              <section>
                <h2 className="font-heading text-lg font-extrabold">Bay key</h2>
                <StatusLegend items={legend} className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 lg:grid-cols-1" />
              </section>
              <p className="border-t border-line pt-4 text-sm leading-relaxed text-ink">Pick any available bay, or keep the recommended one. Restricted, occupied and unverified bays can’t be chosen.</p>
              <div className="hidden space-y-4 lg:mt-auto lg:block">
                {confirm}
                <Button variant="accent" fullWidth disabled={!chosen} onClick={start}><Navigation size={19} fill="currentColor" aria-hidden="true" />Confirm {chosen && `bay ${chosen.label}`}</Button>
              </div>
            </>
          ) : level === 'full' ? (
            <EmptyState compact illustration="full" title="This area is full" action={<ButtonLink to={paths.results(destination.id)}>See alternatives</ButtonLink>} />
          ) : (
            <>
              <section>
                <h2 className="font-heading text-lg font-extrabold">Before you go</h2>
                <ul className="mt-3 space-y-3 text-[0.95rem] leading-relaxed text-ink">
                  <li>Follow the directions to the entrance.</li>
                  <li>Look for a free space that suits your vehicle.</li>
                  <li>If it fills up on the way, ParkSync suggests other areas.</li>
                </ul>
              </section>
              <Button variant="accent" fullWidth className="lg:mt-auto" onClick={start}><Navigation size={19} fill="currentColor" aria-hidden="true" />Navigate to entrance</Button>
            </>
          )}
        </aside>
      </main>

      {layout && (
        <section aria-label="Your bay" className="sticky bottom-0 z-30 border-t border-line bg-[#f8fbff]/95 px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
          <div className="mx-auto max-w-xl space-y-3">
            {confirm}
            <Button variant="accent" fullWidth disabled={!chosen} onClick={start}><Navigation size={19} fill="currentColor" aria-hidden="true" />Confirm {chosen && `bay ${chosen.label}`}</Button>
          </div>
        </section>
      )}
    </div>
  )
}
