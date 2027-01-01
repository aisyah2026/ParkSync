import { useFeaturedTotalFree, useFeaturedZones } from '../../../hooks/useParkingData'
import { availabilityLevel } from '../../../utils/availability'
import { freeBays } from '../../../data/demoZones'
import { GlassPanel } from '../GlassPanel'
import { MapPin } from '../MapPin'
import { ParkingBadge } from '../ParkingBadge'
import { HERO_FRAME, HERO_HEADING, HERO_POINTS, HERO_ROUTE, HERO_SLAB, HERO_VIEW } from './heroGeometry'

const { width: W, height: H } = HERO_VIEW
const pct = (point: { x: number; y: number }) => ({ x: (point.x / W) * 100, y: (point.y / H) * 100 })

/** Rings that lie flat on the isometric ground plane. */
function GroundPulse({ x, y, r, color }: { x: number; y: number; r: number; color: string }) {
  return (
    <g transform={`translate(${x} ${y}) scale(1 0.577)`} fill={color} stroke={color}>
      <circle r={r * 0.42} opacity="0.5" stroke="none" />
      <circle r={r * 0.7} fillOpacity="0.16" strokeOpacity="0.7" strokeWidth="5" />
      <circle r={r} fillOpacity="0.1" strokeWidth="5" className="ps-pulse-ring" />
      <circle
        r={r}
        fillOpacity="0.06"
        strokeWidth="4"
        className="ps-pulse-ring"
        style={{ animationDelay: '1.6s' }}
      />
    </g>
  )
}

/**
 * The phone and miniature campus. The 3D artwork is a transparent render, and
 * the route, markers and widgets are live layers on top of it. The scene
 * is the stylised UM campus between FSKTM and Faculty zone A, with an
 * illustrative route.
 */
export function HeroIllustration() {
  const { start, destination, ground, parking } = HERO_POINTS
  const zones = useFeaturedZones()
  const totalFree = useFeaturedTotalFree()
  const nearest = zones[0]!

  return (
    <div className="relative w-full" style={{ aspectRatio: `${W} / ${H}` }}>
      {/* Ground: survey frame and contact shadow */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <filter id="hero-shadow" x="-20%" y="-20%" width="140%" height="150%">
            <feGaussianBlur stdDeviation="46" />
          </filter>
        </defs>
        <polygon
          points={HERO_FRAME.map((p) => `${p.x},${p.y}`).join(' ')}
          fill="rgb(255 255 255 / 0.16)"
          stroke="var(--ps-sky)"
          strokeWidth="4"
          className="ps-route-dash"
        />
        {HERO_FRAME.map((p) => (
          <circle key={p.x} cx={p.x} cy={p.y} r="11" fill="#a3c3f3" />
        ))}
        <polygon
          points={HERO_SLAB.map((p) => `${p.x},${p.y + 62}`).join(' ')}
          fill="#4a6db0"
          opacity="0.5"
          filter="url(#hero-shadow)"
        />
      </svg>

      <img
        src="/images/landing/hero-phone-campus.webp"
        srcSet="/images/landing/hero-phone-campus-1100.webp 1100w, /images/landing/hero-phone-campus.webp 2200w"
        sizes="(min-width: 64rem) 60vw, 100vw"
        width={W}
        height={H}
        fetchPriority="high"
        alt="A smartphone lying flat with a miniature of the Universiti Malaya campus on its screen. A glowing route leads to the car park beside FSKTM, which a pink pin marks."
        className="absolute inset-0 size-full"
      />

      {/* Live route */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <filter id="hero-glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="13" />
          </filter>
        </defs>
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path
            d={HERO_ROUTE}
            pathLength={1}
            stroke="var(--ps-route)"
            strokeWidth="44"
            opacity="0.75"
            filter="url(#hero-glow)"
            className="ps-route-draw"
          />
          <path
            d={HERO_ROUTE}
            pathLength={1}
            stroke="var(--ps-route)"
            strokeWidth="23"
            className="ps-route-draw"
          />
          <path
            d={HERO_ROUTE}
            pathLength={1}
            stroke="var(--ps-route-core)"
            strokeWidth="11"
            className="ps-route-draw"
          />
          <path
            d={HERO_ROUTE}
            pathLength={1}
            stroke="#7fd4ff"
            strokeWidth="11"
            className="ps-route-flow"
          />
        </g>

        {/* You are here */}
        <g transform={`translate(${start.x} ${start.y}) scale(1 0.577)`}>
          <circle r="112" fill="var(--ps-route)" opacity="0.55" filter="url(#hero-glow)" />
          <circle r="98" fill="#4fb8ff" stroke="var(--ps-route-core)" strokeWidth="8" />
          <circle r="76" fill="#2f74ea" />
        </g>
        <path
          transform={HERO_HEADING}
          d="M0.86 0 L-0.52 0.56 Q-0.62 0.58 -0.58 0.46 L-0.36 0 L-0.58 -0.46 Q-0.62 -0.58 -0.52 -0.56 Z"
          fill="#fff"
        />

        <GroundPulse {...ground} r={118} color="var(--ps-rose)" />
      </svg>

      <MapPin kind="parking" {...pct(parking[0]!)} width={7.6} offset={1.4} />
      <MapPin kind="parking" {...pct(parking[1]!)} width={5.8} offset={2.6} />
      <MapPin kind="destination" {...pct(destination)} width={13} />

      {/* Floating widgets */}
      <div className="ps-parallax absolute top-[-15%] left-[1%] z-10 sm:top-[-1%] lg:top-[2.5%] lg:left-[4%]" style={{ '--ps-depth': -12 } as React.CSSProperties}>
        <div className="ps-float">
          <GlassPanel className="flex items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6 sm:py-4 2xl:gap-7 2xl:rounded-[2.1rem] 2xl:px-8 2xl:py-5">
            <ParkingBadge className="size-9 sm:size-11 2xl:size-[3.1rem]" />
            <p className="leading-tight">
              <span className="block text-xs font-bold text-navy sm:text-sm xl:text-base 2xl:text-[1.12rem]">
                Featured parking availability
              </span>
              <span className="ps-ink-gradient block font-heading text-3xl leading-[1.1] font-extrabold tracking-tight sm:text-4xl xl:text-5xl 2xl:text-[3.4rem]">
                {totalFree}
              </span>
              <span className="block text-xs text-ink xl:text-sm 2xl:text-[1.02rem]">
                Available spaces · Demo
              </span>
            </p>
          </GlassPanel>
        </div>
      </div>

      <div className="ps-parallax absolute right-[1%] bottom-[-7%] z-10 sm:bottom-[14%] lg:right-[-1.5%] lg:bottom-[21%]" style={{ '--ps-depth': 16 } as React.CSSProperties}>
        <div className="ps-float-delayed">
          <GlassPanel className="flex items-center gap-3 px-4 py-3 xl:gap-4 xl:px-5 xl:py-4 2xl:gap-5 2xl:px-6 2xl:py-5">
            <svg viewBox="0 0 52 48" className="h-8 w-auto xl:h-10 2xl:h-12" aria-hidden="true">
              <rect x="0" y="30" width="13" height="18" rx="3.5" fill="#8fbaf7" />
              <rect x="19" y="16" width="13" height="32" rx="3.5" fill="#5b95ee" />
              <rect x="38" y="0" width="13" height="48" rx="3.5" fill="var(--ps-royal)" />
            </svg>
            <p className="text-xs leading-snug text-ink xl:text-sm 2xl:text-[0.95rem]">
              <span className="block font-bold text-navy">{nearest.name}</span>
              {availabilityLevel(nearest) === 'unverified'
                ? 'Not verified · Demo'
                : `${freeBays(nearest)} of ${nearest.totalBays} free · Demo`}
              <span className="mt-1.5 flex h-1.5 gap-1" aria-hidden="true">
                <span className="flex-[11] rounded-full bg-royal" />
                <span className="flex-[9] rounded-full bg-sky-soft/70" />
              </span>
            </p>
          </GlassPanel>
        </div>
      </div>
    </div>
  )
}
