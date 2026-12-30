import { Footprints, Search } from 'lucide-react'
import type { ReactNode } from 'react'
import frame from '../../../data/demo/geometry/device-phone.json'

const SCREEN = { width: 390, height: 844 }

/**
 * A rendered phone whose screen is a live part of the page. The frame has a
 * transparent screen, and `device-phone.json` says where its corners are, so
 * replacement artwork only needs new corner positions.
 */
export function PhonePreview({ children, tight = false }: { children: ReactNode; /** Trims the empty space around the phone. */ tight?: boolean }) {
  const { topLeft, topRight, bottomLeft, width, height } = frame
  const [x0, y0] = topLeft as [number, number]
  const matrix = [
    ((topRight[0] ?? 0) - x0) / SCREEN.width, ((topRight[1] ?? 0) - y0) / SCREEN.width,
    ((bottomLeft[0] ?? 0) - x0) / SCREEN.height, ((bottomLeft[1] ?? 0) - y0) / SCREEN.height,
    x0, y0,
  ].join(' ')
  return (
    <svg viewBox={tight ? '222 100 660 1300' : `0 0 ${width} ${height}`} className="h-auto w-full overflow-visible" aria-hidden="true">
      <g transform={`matrix(${matrix})`}>
        <foreignObject width={SCREEN.width} height={SCREEN.height} style={{ borderRadius: 52, overflow: 'hidden' }}>
          <div className="relative overflow-hidden rounded-[52px] bg-powder font-body text-navy" style={SCREEN}>{children}</div>
        </foreignObject>
      </g>
      <image href="/images/app/device-phone.webp" width={width} height={height} />
    </svg>
  )
}

/** Still view of the results step, built from the same parts as the app. */
export function PhoneMapPreview({ map, name, free, total, walk }: { map: ReactNode; name: string; free: number; total: number; walk: string }) {
  return (
    <>
      {map}
      <div className="absolute inset-x-4 top-14 flex h-15 items-center gap-3 rounded-full bg-white px-5 text-[1.15rem] font-semibold shadow-float">
        <Search size={24} strokeWidth={2.6} className="text-royal" />
        UM Central
      </div>
      <div className="absolute inset-x-4 bottom-7 rounded-[2rem] bg-white p-5 shadow-lift">
        <div className="flex items-center justify-between">
          <span className="font-heading text-[1.55rem] font-extrabold tracking-tight">{name}</span>
          <span className="rounded-full bg-[var(--ps-tint-royal)] px-3.5 py-1.5 text-base font-bold text-royal-deep">Available</span>
        </div>
        <div className="mt-2 flex items-end justify-between">
          <span><span className="ps-ink-gradient font-heading text-[3.4rem] leading-none font-extrabold">{free}</span><span className="ml-2 text-lg text-ink">of {total} free</span></span>
          <span className="flex items-center gap-2 pb-1 text-lg font-semibold"><Footprints size={22} className="text-royal" />{walk}</span>
        </div>
        <div className="mt-4 flex h-15 items-center justify-center rounded-full bg-[image:var(--ps-gradient-action)] text-xl font-bold text-white">Navigate</div>
      </div>
    </>
  )
}
