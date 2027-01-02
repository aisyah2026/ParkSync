import { Area, CartesianGrid, ComposedChart, Line, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { brand, fonts } from '../../../../theme'
import type { ForecastPoint } from '../../../../types/parkingView'
import { formatClock } from '../../../../utils/availability'
import { ChartFrame, ChartTooltip, LegendKey } from './ChartFrame'
import { forecastAt } from './forecastAt'

const tick = { fontSize: 13, fill: '#46587D', fontFamily: fonts.body }

interface ArrivalForecastChartProps {
  data: ForecastPoint[]
  total: number
  now: number
  arrivalMinutes: number
  /** Live engine forecast at arrival (Phase 6D, arrival-time mode). */
  arrivalFree?: number
  arrivalLow?: number
  arrivalHigh?: number
}

/**
 * Predicted free spaces for the next hour. The solid dot is the current
 * reading; everything dashed is a prediction with its likely range.
 */
export function ArrivalForecastChart({ data, total, now, arrivalMinutes, arrivalFree, arrivalLow, arrivalHigh }: ArrivalForecastChartProps) {
  const interpolated = forecastAt(data, arrivalMinutes)
  // Prefer the live engine forecast; fall back to chart interpolation.
  const arrival = {
    free: arrivalFree ?? interpolated.free,
    low: arrivalLow ?? interpolated.low,
    high: arrivalHigh ?? interpolated.high,
  }
  const rows = data.map((item) => ({ ...item, range: [item.low, item.high] as [number, number] }))
  const top = Math.min(total, Math.ceil((Math.max(...data.map((item) => item.high)) * 1.25) / 10) * 10)
  return (
    <ChartFrame
      title="When you arrive"
      tag="Prediction, demo"
      summary={
        <>
          About <strong className="text-navy">{arrival.free} spaces free</strong> at {formatClock(now + arrivalMinutes)}, likely {arrival.low} to {arrival.high}. These are illustrative estimates from simulated demand trends — not statistically validated confidence intervals, and not a guarantee.
        </>
      }
      table={{ head: ['Time', 'Predicted free'], rows: data.map((item) => [formatClock(now + item.minutesFromNow), item.minutesFromNow ? `${item.free} (${item.low} to ${item.high})` : `${item.free} now`]) }}
      legend={
        <>
          <LegendKey className="size-2.5 rounded-full bg-navy">Now</LegendKey>
          <LegendKey className="w-4 border-t-2 border-dashed border-royal">Predicted</LegendKey>
          <LegendKey className="size-2.5 rounded-[3px] bg-royal/20">Likely range</LegendKey>
        </>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={rows} margin={{ top: 18, right: 14, bottom: 0, left: 0 }} accessibilityLayer>
          <CartesianGrid vertical={false} stroke={brand.powder} />
          <XAxis dataKey="minutesFromNow" type="number" domain={[0, Math.max(60, ...data.map((d) => d.minutesFromNow))]} ticks={[0, 15, 30, 60, 120].filter((t) => t <= Math.max(60, ...data.map((d) => d.minutesFromNow)))} tickLine={false} axisLine={{ stroke: brand.sky }} tick={tick} tickFormatter={(value: number) => (value ? `+${value} min` : 'Now')} />
          <YAxis width={40} domain={[0, Math.max(10, top)]} tickCount={3} allowDecimals={false} tickLine={false} axisLine={false} tick={tick} />
          <Tooltip
            cursor={{ stroke: brand.sky, strokeWidth: 1.5 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as ForecastPoint | undefined
              if (!active || !row) return null
              return <ChartTooltip title={formatClock(now + row.minutesFromNow)} lines={row.minutesFromNow ? [`Predicted: ${row.free} free`, `Likely ${row.low} to ${row.high}`] : [`Now: ${row.free} free`]} />
            }}
          />
          <Area dataKey="range" type="monotone" stroke="none" fill={brand.royal} fillOpacity={0.14} isAnimationActive={false} activeDot={false} />
          <Line dataKey="free" type="monotone" stroke={brand.royal} strokeWidth={2} strokeDasharray="6 5" dot={false} isAnimationActive={false} />
          <ReferenceLine x={arrivalMinutes} stroke={brand.rose} strokeWidth={1.5} strokeDasharray="6 4" label={{ value: 'You arrive', position: arrivalMinutes < 12 ? 'insideTopLeft' : 'top', offset: 6, fill: brand.navy, fontSize: 13, fontWeight: 700 }} />
          <ReferenceDot x={0} y={data[0]?.free ?? 0} r={5} fill={brand.navy} stroke={brand.white} strokeWidth={2} />
          <ReferenceDot x={arrivalMinutes} y={arrival.free} r={6} fill={brand.rose} stroke={brand.white} strokeWidth={2} />
          {/* Peak horizon tick (Phase 6D section 8B): future-time inspection up to 120 min. */}
        </ComposedChart>
      </ResponsiveContainer>
    </ChartFrame>
  )
}
