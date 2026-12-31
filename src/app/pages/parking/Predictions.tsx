import { CircleHelp } from 'lucide-react'
import { ArrivalForecastChart } from '../../components/parking/charts/ArrivalForecastChart'
import { TypicalDayChart } from '../../components/parking/charts/TypicalDayChart'
import { useSimulationClock } from '../../../hooks/useParkingData'
import { forecastFacility, forecastAtArrival } from '../../../simulation/prediction'
import { useSimulationStore } from '../../../simulation/useSimulationStore'
import type { ParkingOption } from '../../../types/parkingView'
import { availabilityLevel } from '../../../utils/availability'

/** Loaded on demand, because the chart library is large. */
export default function Predictions({ option }: { option: ParkingOption }) {
  const { minutes: now } = useSimulationClock()
  const { area, driveMinutes } = option
  // Phase 6D: live forecast from the canonical projection (verified reading
  // now, engine demand trend, recent simulated activity) — never the static
  // dataset curve. Unverified facilities withhold the actionable forecast.
  const projected = useSimulationStore((state) => state.areas.find((a) => a.id === area.id) ?? area)
  const arrival = forecastAtArrival(projected, driveMinutes)
  const horizonForecast = forecastFacility(projected, [15, 30, 60, 120])
  const freeNow = Math.max(0, projected.totalBays - projected.occupiedBays)
  const chartRows = [
    { minutesFromNow: 0, free: freeNow, low: freeNow, high: freeNow },
    ...(horizonForecast?.points ?? []),
  ]
  return (
    <>
      {availabilityLevel(area) === 'unverified' ? (
        <section className="flex flex-col">
          <h2 className="font-heading text-[1.05rem] font-extrabold tracking-tight">When you arrive</h2>
          <p className="mt-2 flex gap-3 rounded-2xl bg-[var(--ps-tint-unverified)] p-4 text-[0.95rem] leading-relaxed text-[var(--ps-unverified-text)]">
            <CircleHelp size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
            No prediction. It needs a verified reading to start from, and this area has not sent one recently.
          </p>
        </section>
      ) : (
        <ArrivalForecastChart data={chartRows} total={projected.totalBays} now={now} arrivalMinutes={arrival?.arrivalMinutes ?? Math.max(5, driveMinutes)} arrivalFree={arrival?.atArrival.free} arrivalLow={arrival?.atArrival.low} arrivalHigh={arrival?.atArrival.high} />
      )}
      <TypicalDayChart data={area.typicalDay} now={now} />
    </>
  )
}
