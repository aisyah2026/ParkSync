import { useState } from 'react'
import { freeBays } from '../../../data/demoZones'
import { useFeaturedZones } from '../../../hooks/useParkingData'
import type { ParkingZone } from '../../../types'
import { availabilityLevel, kindLabel } from '../../../utils/availability'
import { Badge } from '../Badge'
import { ButtonLink } from '../ButtonLink'
import { Cloud } from '../Cloud'
import { GlassPanel } from '../GlassPanel'
import { MapPin } from '../MapPin'
import { ParkingBadge } from '../ParkingBadge'
import { availabilityStyle } from '../parking/availabilityStyle'
import { Reveal } from '../Reveal'
import { COURT_BAY } from './heroGeometry'

const level = (zone: ParkingZone) => availabilityStyle[availabilityLevel(zone)]

/** Illustrated car park with a selectable list of simulated zones. */
export function AvailabilitySection() {
  const zones = useFeaturedZones()
  const [selectedId, setSelectedId] = useState(zones[0]!.id)
  const selected = zones.find((zone) => zone.id === selectedId) ?? zones[0]!
  const selectedLevel = level(selected)

  return (
    <section className="relative overflow-hidden bg-[linear-gradient(180deg,#f5f8fe_0%,var(--ps-powder)_100%)] pt-[var(--ps-section-gap)] pb-[calc(var(--ps-section-gap)*0.8)]">
      <Cloud className="top-[8%] left-[-5%] hidden w-[20%] opacity-70 lg:block" offset={12} />
      <Cloud shape="small" className="right-[-3%] bottom-[4%] w-[24%] opacity-80 lg:w-[12%]" offset={5} distance={-30} />

      <div className="ps-page relative grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-14">
        <Reveal className="relative order-2 mx-[-4%] lg:order-1 lg:ml-[-7%]">
          <div className="relative">
          <img
            src="/images/landing/parking-court.webp"
            srcSet="/images/landing/parking-court-900.webp 900w, /images/landing/parking-court.webp 1700w"
            sizes="(min-width: 64rem) 55vw, 100vw"
            width={1700}
            height={1180}
            loading="lazy"
            alt="Miniature of Faculty zone A, the car park beside FSKTM, with parked cars, marked bays and trees. The cars are simulated."
            className="h-auto w-full drop-shadow-[0_34px_36px_rgb(74_112_178/0.24)]"
          />
          <MapPin kind="parking" {...COURT_BAY} width={9} offset={1} />
          </div>
          <div className="ps-float relative z-10 mx-auto -mt-10 w-fit sm:absolute sm:right-[3%] sm:bottom-[5%] sm:mt-0 lg:max-xl:bottom-[-30%]">
            <GlassPanel className="w-72 p-5 sm:p-6" aria-live="polite">
              <div className="flex items-center gap-3">
                <ParkingBadge className="size-10" />
                <p className="leading-tight font-bold">
                  {selected.name}
                  <span className="mt-0.5 block text-sm font-normal text-ink">Simulated</span>
                </p>
              </div>
              <p className="mt-3 font-heading text-4xl font-extrabold tracking-tight sm:text-5xl">
                {selectedLevel.label === 'Not verified' ? (
                  <span className="ps-ink-gradient">Not verified</span>
                ) : (
                  <>
                    <span className="ps-ink-gradient">{freeBays(selected)}</span>
                    <span className="ml-2 font-body text-base font-medium tracking-normal text-ink">
                      of {selected.totalBays} free
                    </span>
                  </>
                )}
              </p>
              <span className="mt-3 block h-2 overflow-hidden rounded-full bg-sky-soft/50" aria-hidden="true">
                <span
                  className="block h-full rounded-full transition-[width] duration-700 ease-[var(--ps-ease-out)] motion-reduce:transition-none"
                  style={{
                    width: selectedLevel.label === 'Not verified' ? '100%' : `${(freeBays(selected) / selected.totalBays) * 100}%`,
                    backgroundColor: selectedLevel.color,
                  }}
                />
              </span>
            </GlassPanel>
          </div>
        </Reveal>

        <Reveal className="order-1 lg:order-2" delay={0.1}>
          <Badge tone="info">Preview with simulated data</Badge>
          <h2 className="mt-5 font-heading text-title leading-[1.08] font-extrabold tracking-[-0.03em] text-balance">
            Parking across campus, at a glance
          </h2>
          <p className="mt-5 max-w-[34rem] text-lead leading-relaxed text-ink">
            Know where the free bays are before you set off. Pick a zone to see how full it is.
          </p>

          <div className="mt-8 divide-y divide-line border-y border-line" role="group" aria-label="Demo parking zones">
            {zones.map((zone) => {
              const zoneLevel = level(zone)
              const active = zone.id === selected.id
              return (
                <button
                  key={zone.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedId(zone.id)}
                  className="group relative flex w-full items-center gap-4 py-4 text-left"
                >
                  <span
                    className={`absolute inset-x-[-1rem] inset-y-1 rounded-3xl transition duration-300 ${active ? 'ps-glass' : 'opacity-0 group-hover:bg-white/60 group-hover:opacity-100'}`}
                    aria-hidden="true"
                  />
                  <span className="relative flex-1">
                    <span className="block font-bold sm:text-lg">{zone.name}</span>
                    <span className="block text-sm text-ink">{kindLabel[zone.kind]}</span>
                  </span>
                  <span className="relative">
                    <Badge tone={zoneLevel.tone}>{zoneLevel.label}</Badge>
                  </span>
                  <span className="relative w-12 text-right font-heading text-2xl font-extrabold tabular-nums">
                    {zoneLevel.label === 'Not verified' ? '?' : freeBays(zone)}
                    <span className="sr-only">{zoneLevel.label === 'Not verified' ? ' not verified' : ' free'}</span>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-4 text-sm text-ink-muted">
            Zone names and numbers are simulated for demonstration, not official UM data.
          </p>
          <ButtonLink to="/app" size="md" arrow className="mt-7">
            Open the parking app
          </ButtonLink>
        </Reveal>
      </div>
    </section>
  )
}
