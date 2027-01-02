import { ChartNoAxesColumn, Info, MapPinned, Navigation, Route } from 'lucide-react'
import { AppShell } from '../../components/AppShell'
import { ButtonLink } from '../../components/ButtonLink'
import { Cloud } from '../../components/Cloud'
import { GlassPanel } from '../../components/GlassPanel'
import { IconTile } from '../../components/IconTile'
import { MapPin } from '../../components/MapPin'
import { ParkingBadge } from '../../components/ParkingBadge'
import { Reveal } from '../../components/Reveal'
import { AvailabilityBadge } from '../../components/parking/AvailabilityBadge'
import { OccupancyMeter } from '../../components/parking/OccupancyMeter'
import { PhoneMapPreview, PhonePreview } from '../../components/parking/PhonePreview'
import { useCampusMapSource, useParkingOption } from '../../../hooks/useParkingData'
import { availabilityLevel, formatDistance, freeSpaces } from '../../../utils/availability'
import { COURT_BAY } from '../../components/landing/heroGeometry'
import { paths } from './paths'

const features = [
  { icon: MapPinned, title: 'See free spaces', text: 'Compare areas before you set off.' },
  { icon: Route, title: 'Get a match', text: 'Only places your role and vehicle can use.' },
  { icon: Navigation, title: 'Go to the bay', text: 'Drive in, then walk the last stretch.' },
  { icon: ChartNoAxesColumn, title: 'Plan for later', text: 'See how full it may be when you arrive.' },
]

/** The map crop inside the phone, drawn from the same source as the app. */
function MiniMap({ areaId, destinationId }: { areaId: string; destinationId: string }) {
  const source = useCampusMapSource()
  const area = source.parking[areaId]
  const target = source.landmarks[destinationId]
  if (!area || !target) return null
  // Both places with room around them, in the shape of the phone.
  const path = source.driving[areaId]
  const middle = { x: (area.x + target.x) / 2, y: (area.y + target.y) / 2 }
  const width = 560
  const crop = { x: middle.x - width * 0.5, y: middle.y - width * 1.05, width, height: width * 2.163 }
  return (
    <svg viewBox={`${crop.x} ${crop.y} ${crop.width} ${crop.height}`} className="absolute inset-0 size-full" preserveAspectRatio="xMidYMid slice">
      <image href="/images/app/campus-map-1800.webp" width={source.image.width} height={source.image.height} />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d={path?.path} stroke="var(--ps-route)" strokeWidth="34" opacity="0.4" />
        <path d={path?.path} pathLength={1} stroke="var(--ps-royal)" strokeWidth="17" className="ps-route-draw" />
        <path d={path?.path} pathLength={1} stroke="#fff" strokeWidth="6" className="ps-route-flow" />
      </g>
      <image href="/images/landing/pin-destination.webp" x={target.x - 55} y={target.y - 145} width="116" height="156" />
      <image href="/images/landing/pin-parking.webp" x={area.x - 42} y={area.y - 113} width="90" height="121" />
    </svg>
  )
}

/** /app: a short introduction before the parking journey. */
export function IntroPage() {
  const option = useParkingOption('umcentral', 'demo-um-central')
  if (!option) return null
  const { area, walkMetres } = option

  return (
    <AppShell>
      <section className="relative isolate -mt-[calc(var(--ps-nav-height)+var(--ps-nav-offset)+4px)] overflow-hidden pt-[calc(var(--ps-nav-height)+var(--ps-nav-offset)+4px)]">
        <div className="ps-atmosphere absolute inset-0 -z-10 overflow-hidden" aria-hidden="true">
          <div className="absolute top-[6%] left-[34%] h-[70%] w-[56%] rounded-full bg-white/60 blur-[90px]" />
          <svg viewBox="0 0 1672 900" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[62%] w-full">
            <path d="M980 900C1050 560 1330 380 1672 330V900Z" fill="#c3d9fb" opacity="0.7" />
            <path d="M1180 900C1260 700 1440 560 1672 540V900Z" fill="#a9c9fb" opacity="0.65" />
            <path d="M0 780C240 660 520 700 800 770 1100 845 1400 800 1672 690V900H0Z" fill="#f5f8fe" opacity="0.92" />
          </svg>
          <Cloud className="top-[17%] left-[42%] hidden w-[11%] opacity-85 lg:block" offset={6} />
          <Cloud className="top-[24%] right-[2%] w-[34%] opacity-85 lg:w-[14%]" offset={13} distance={-40} />
          <Cloud shape="small" className="right-[34%] bottom-[20%] hidden w-[9%] opacity-85 lg:block" offset={19} />
        </div>

        <div className="ps-page grid items-center gap-4 pb-10 md:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] md:gap-6 lg:pb-4">
          <div className="relative z-10 pt-12 md:pt-6 lg:pl-[clamp(0rem,1.6vw,1.75rem)]">
            <h1 className="ps-rise ps-rise-1 font-heading text-[clamp(2.6rem,4.4vw,4.6rem)] leading-[1.03] font-extrabold tracking-[-0.035em]">
              Your smart <span className="ps-ink-gradient">parking</span> assistant
            </h1>
            <p className="ps-rise ps-rise-2 mt-5 max-w-[31rem] text-lead leading-[1.5] text-ink">
              Tell us where you are going on campus. ParkSync finds an area you can use, shows how full it is, and guides you from the gate to the door.
            </p>
            <div className="ps-rise ps-rise-3 mt-8 flex flex-wrap items-center gap-4">
              <ButtonLink to={paths.start} variant="accent" size="lg" arrow className="w-full max-w-[24.5rem] sm:w-auto sm:min-w-[18rem]">Find parking</ButtonLink>
              <ButtonLink to={paths.map} variant="secondary" size="lg" className="w-full max-w-[24.5rem] sm:w-auto">Open the map</ButtonLink>
            </div>
            <p className="ps-rise ps-rise-4 mt-6 flex max-w-[30rem] gap-2.5 text-[0.95rem] leading-relaxed text-ink-muted">
              <Info size={19} className="mt-0.5 shrink-0 text-royal" aria-hidden="true" />
              Academic prototype. Every space, reading and route is simulated.
            </p>
          </div>

          <div className="ps-rise ps-rise-3 relative mx-auto w-full max-w-[25rem] md:max-w-[clamp(24rem,40vw,37rem)]">
            <div className="ps-float drop-shadow-[0_44px_38px_rgb(60_92_156/0.3)]">
              <PhonePreview>
                <PhoneMapPreview map={<MiniMap areaId={area.id} destinationId="umcentral" />} name={area.name} free={freeSpaces(area)} total={area.totalBays} walk={formatDistance(walkMetres)} />
              </PhonePreview>
            </div>
          </div>
        </div>
      </section>

      <section className="relative bg-[linear-gradient(180deg,#f5f8fe_0%,var(--ps-powder)_100%)] pt-8 pb-[var(--ps-section-gap)]">
        <div className="ps-page">
          <h2 className="sr-only">What the app does</h2>
          <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
            {features.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-center gap-4">
                <IconTile className="size-16! lg:size-[4.6rem]!"><Icon size={32} strokeWidth={2.3} /></IconTile>
                <div>
                  <h3 className="text-[1.12rem] font-bold tracking-tight">{title}</h3>
                  <p className="mt-0.5 leading-snug text-ink">{text}</p>
                </div>
              </li>
            ))}
          </ul>

          <div className="mt-[var(--ps-section-gap)] grid items-center gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16">
            <Reveal className="relative">
              <div className="relative mx-[-4%] lg:ml-[-7%]">
                <img src="/images/landing/parking-court.webp" srcSet="/images/landing/parking-court-900.webp 900w, /images/landing/parking-court.webp 1700w" sizes="(min-width: 64rem) 52vw, 100vw" width={1700} height={1180} loading="lazy" alt="Miniature of Faculty zone A, the car park beside FSKTM. The cars are simulated." className="ps-art-shadow h-auto w-full" />
                <MapPin kind="parking" {...COURT_BAY} width={9} offset={1} />
              </div>
              <GlassPanel className="ps-float-delayed relative mx-auto -mt-10 w-72 p-5 sm:absolute sm:right-0 sm:bottom-[2%] sm:mt-0">
                <div className="flex items-center gap-3">
                  <ParkingBadge className="size-10" />
                  <p className="flex-1 leading-tight font-bold">{area.name}<span className="mt-0.5 block text-sm font-normal text-ink">Simulated</span></p>
                  <AvailabilityBadge level={availabilityLevel(area)} />
                </div>
                <p className="mt-3 mb-3 font-heading text-4xl font-extrabold tracking-tight">{freeSpaces(area)}<span className="ml-2 font-body text-base font-medium tracking-normal text-ink">of {area.totalBays} free</span></p>
                <OccupancyMeter zone={area} />
              </GlassPanel>
            </Reveal>
            <Reveal delay={0.1}>
              <h2 className="font-heading text-title leading-[1.08] font-extrabold tracking-[-0.03em] text-balance">Know before you go</h2>
              <p className="mt-5 max-w-[32rem] text-lead leading-relaxed text-ink">
                See when an area is usually busy and how many spaces are likely when you arrive. If it fills up or a sensor goes quiet, you hear about it and choose what to do next.
              </p>
              <ButtonLink to={paths.start} size="md" arrow className="mt-7">Find parking</ButtonLink>
            </Reveal>
          </div>
        </div>
      </section>
    </AppShell>
  )
}
