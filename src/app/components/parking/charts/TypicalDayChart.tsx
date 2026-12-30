import { Bar, BarChart, CartesianGrid, Rectangle, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { brand, fonts } from '../../../../theme'
import type { HourlyOccupancy } from '../../../../types/parkingView'
import { ChartFrame, ChartTooltip, LegendKey } from './ChartFrame'

const PEAK = 0.7
const OFF_PEAK = '#93B4EA'
const tick = { fontSize: 13, fill: '#46587D', fontFamily: fonts.body }
const hourText = (hour: number) => `${hour % 12 || 12} ${hour >= 12 ? 'PM' : 'AM'}`

/** The longest run of busy hours, as text. */
function peakText(data: HourlyOccupancy[]) {
  let best: HourlyOccupancy[] = []
  let run: HourlyOccupancy[] = []
  for (const item of data) {
    run = item.occupancy >= PEAK ? [...run, item] : []
    if (run.length > best.length) best = run
  }
  return best.length ? `${hourText(best[0]!.hour)} to ${hourText(best[best.length - 1]!.hour + 1)}` : null
}

/** How full an area usually is through the day. */
export function TypicalDayChart({ data, now }: { data: HourlyOccupancy[]; now: number }) {
  const rows = data.map((item) => ({ ...item, percent: Math.round(item.occupancy * 100) }))
  const peak = peakText(data)
  return (
    <ChartFrame
      title="A typical day"
      tag="Past pattern, demo"
      summary={peak ? <>Usually busiest from <strong className="text-navy">{peak}</strong>.</> : 'Usually quiet all day.'}
      table={{ head: ['Hour', 'Spaces taken'], rows: rows.map((row) => [hourText(row.hour), `${row.percent}%`]) }}
      legend={
        <>
          <LegendKey className="size-2.5 rounded-[3px] bg-royal">Peak, 70% or more taken</LegendKey>
          <LegendKey className="size-2.5 rounded-[3px] bg-[#93B4EA]">Off-peak</LegendKey>
        </>
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 18, right: 4, bottom: 0, left: 0 }} barCategoryGap={2} accessibilityLayer>
          <CartesianGrid vertical={false} stroke={brand.powder} />
          <XAxis dataKey="hour" tickLine={false} axisLine={{ stroke: brand.sky }} tick={tick} tickFormatter={hourText} ticks={[8, 12, 16, 20]} interval={0} />
          <YAxis width={40} domain={[0, 100]} ticks={[0, 50, 100]} tickLine={false} axisLine={false} tick={tick} tickFormatter={(value: number) => `${value}%`} />
          <Tooltip
            cursor={{ fill: brand.powder, opacity: 0.6 }}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof rows)[number] | undefined
              return active && row ? <ChartTooltip title={hourText(row.hour)} lines={[`Usually ${row.percent}% taken`]} /> : null
            }}
          />
          <Bar
            dataKey="percent"
            maxBarSize={24}
            isAnimationActive={false}
            shape={(props) => <Rectangle {...props} radius={[4, 4, 0, 0]} fill={((props.payload as { occupancy: number }).occupancy) >= PEAK ? brand.royal : OFF_PEAK} />}
          />
          <ReferenceLine x={Math.floor(now / 60)} stroke={brand.navy} strokeWidth={1.5} strokeDasharray="6 4" label={{ value: 'Now', position: 'top', fill: brand.navy, fontSize: 13, fontWeight: 700 }} />
        </BarChart>
      </ResponsiveContainer>
    </ChartFrame>
  )
}
