import { Check, Footprints, Map as MapIcon } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { BrandLogo } from '../../components/BrandLogo'
import { ButtonLink } from '../../components/ButtonLink'
import { Cloud } from '../../components/Cloud'
import { ParkingBadge } from '../../components/ParkingBadge'
import { destinationImage } from '../../../data/demo/destinations'
import { formatDistance } from '../../../utils/availability'
import { paths } from './paths'
import { useJourney } from './useJourney'

/** Screen 7: parked, then arrived at the destination. */
export function ArrivalScreen({ stage }: { stage: 'parked' | 'arrived' }) {
  const { destination, option, area, bay } = useJourney()
  if (!destination || !option || !area) return <Navigate to={paths.map} replace />
  const parked = stage === 'parked'

  return (
    <main className="ps-atmosphere relative isolate flex min-h-dvh flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
        <div className="absolute top-[5%] left-[18%] h-[60%] w-[64%] rounded-full bg-white/65 blur-[80px]" />
        <Cloud className="top-[16%] left-[-8%] w-[52%] opacity-85 md:left-[4%] md:w-[20%]" />
        <Cloud className="top-[34%] right-[-14%] w-[50%] opacity-85 md:right-[3%] md:w-[19%]" offset={12} distance={-34} />
        <Cloud shape="small" className="bottom-[8%] left-[10%] hidden w-[12%] opacity-80 lg:block" offset={20} />
      </div>
      <header className="ps-page pt-5 md:pt-7"><BrandLogo size="sm" /></header>

      <div className="mx-auto flex w-full max-w-[34rem] flex-1 flex-col items-center justify-center px-4 pt-2 pb-8 text-center">
        <div className="ps-rise ps-rise-1 relative w-full max-w-[25rem]">
          <img {...(parked ? area.image : destinationImage(destination.id))} sizes="25rem" alt={parked ? `Stylised miniature of ${area.name}` : `Stylised miniature of ${destination.name}`} className="ps-art-shadow h-auto w-full" />
          <span className="absolute right-[6%] bottom-[8%] grid size-16 place-items-center rounded-full border-4 border-white bg-[var(--ps-status-success)] text-white shadow-float" aria-hidden="true"><Check size={34} strokeWidth={3.4} /></span>
        </div>
        <h1 className="ps-rise ps-rise-2 mt-4 font-heading text-[clamp(2.1rem,5vw,3rem)] leading-[1.05] font-extrabold tracking-[-0.03em] text-balance">{parked ? 'You’ve parked' : 'You’ve arrived'}</h1>
        <p className="ps-rise ps-rise-2 mt-2 text-lg text-ink text-balance">{parked ? 'Nice and easy. Just a short walk to go.' : 'Have a good day on campus.'}</p>

        <dl className="ps-panel ps-rise ps-rise-3 mt-6 w-full rounded-card p-5 text-left">
          <div className={`relative min-h-12 content-center pl-16 ${bay ? 'pr-16' : ''}`}>
            <dt className="text-sm text-ink"><span className="absolute top-1/2 left-0 -translate-y-1/2" aria-hidden="true"><ParkingBadge className="size-12" /></span>Parked at</dt>
            <dd className="text-lg leading-snug font-bold">{area.name}</dd>
            {bay && <dd className="absolute top-1/2 right-0 -translate-y-1/2 rounded-xl bg-[image:var(--ps-gradient-royal)] px-3 py-2 font-heading text-lg font-extrabold text-white"><span className="sr-only">Bay </span>{bay.label}</dd>}
          </div>
          <div className="my-2 ml-[1.4rem] h-6 border-l-[3px] border-dotted border-rose" aria-hidden="true" />
          <div className="relative min-h-12 content-center pl-16">
            <dt className="text-sm text-ink"><span className="absolute top-1/2 left-0 grid size-12 -translate-y-1/2 place-items-center rounded-[26%] bg-[var(--ps-tint-rose)]" aria-hidden="true"><img src="/images/landing/pin-destination.webp" alt="" width={360} height={484} className="h-9 w-auto" /></span>{parked ? 'Going to' : 'You are at'}</dt>
            <dd className="text-lg leading-snug font-bold">{destination.name}</dd>
          </div>
        </dl>

        <div className="ps-rise ps-rise-4 mt-6 flex w-full flex-col gap-3 sm:flex-row">
          {parked && (
            <ButtonLink to={paths.walk(destination.id, area.id)} variant="accent" className="flex-1 whitespace-nowrap">
              <Footprints size={20} aria-hidden="true" />Walk there, {formatDistance(option.walkMetres)}
            </ButtonLink>
          )}
          <ButtonLink to={paths.map} variant={parked ? 'secondary' : 'primary'} className="flex-1 whitespace-nowrap"><MapIcon size={20} aria-hidden="true" />Back to campus map</ButtonLink>
        </div>
      </div>
    </main>
  )
}
