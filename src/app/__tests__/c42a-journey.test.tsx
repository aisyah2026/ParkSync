// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../../App'
import { driveOf, walkOf } from '../../campus/data/scene'
import { DEFAULT_SCENARIO, findScenario, scenarios } from '../../showcase/data/scenarios'
import { ScenarioRail } from '../../showcase/panels/ScenarioRail'
import { useSimulationStore } from '../../simulation/useSimulationStore'
import { useParkingArrivalStore } from '../../stores/useParkingArrivalStore'
import { useParkSyncStore } from '../../stores/useParkSyncStore'
import { formatDistance } from '../../utils/availability'

beforeAll(() => {
  // jsdom has no layout, no media queries and no WebGL.
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: /min-width/.test(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined, addListener: () => undefined, removeListener: () => undefined }))
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} })
  vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} takeRecords() { return [] } })
  HTMLImageElement.prototype.decode = () => Promise.resolve()
  for (const [name, value] of [['clientWidth', 1280], ['clientHeight', 800]] as const) Object.defineProperty(HTMLElement.prototype, name, { configurable: true, value })
  Element.prototype.scrollTo = () => undefined
  window.scrollTo = () => undefined
})
beforeEach(() => { useParkingArrivalStore.getState().reset(); useParkSyncStore.getState().setUserRole('student'); useParkSyncStore.getState().setVehicleType('car') })
afterEach(cleanup)

const open = async (path: string) => {
  window.history.pushState({}, '', path)
  const page = render(<App />)
  await act(async () => { await new Promise((done) => setTimeout(done, 50)) })
  return page
}
const area = (id: string) => useSimulationStore.getState().areas.find((a) => a.id === id)!
const images = () => [...document.querySelectorAll('img, image')].map((el) => el.getAttribute('src') ?? el.getAttribute('href') ?? '')

describe('one journey on one campus', () => {
  it('shows the same distances and the right place from results to arrival', async () => {
    const walk = walkOf('fsktm', 'demo-faculty-a')!.metres
    await open('/app/parking/fsktm/demo-faculty-a')
    expect(document.body.textContent).toContain(formatDistance(walk))
    expect(images().some((src) => src.includes('/area-faculty-a'))).toBe(true)
    expect(screen.getByRole('link', { name: 'See it on the Interactive Campus' }).getAttribute('href')).toBe('/campus?view=parking&landmark=fsktm&area=faculty-a')
    cleanup()
    await open('/app/parking/fsktm/demo-faculty-a/drive')
    expect(images().some((src) => /\/images\/campus\/turn-/.test(src))).toBe(true)
    expect(document.body.textContent).toContain(formatDistance(driveOf('demo-faculty-a')!.metres))
    cleanup()
    await open('/app/parking/fsktm/demo-faculty-a/walk')
    expect(images().some((src) => src.includes('/walk-fsktm-'))).toBe(true)
  })

  it('takes a free bay when none was chosen, counts one car, and keeps the count on the next pages', async () => {
    const before = area('demo-faculty-a').occupiedBays
    const first = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'fsktm', areaId: 'demo-faculty-a', bayId: null, vehicleType: 'car' })
    expect(first.status).toBe('success')
    const bayId = (first as { bayId: string }).bayId
    expect(useSimulationStore.getState().state.bays[bayId]!.hasVehicle).toBe(true)
    const again = useParkingArrivalStore.getState().confirmArrival({ destinationId: 'fsktm', areaId: 'demo-faculty-a', bayId: null, vehicleType: 'car' })
    expect(again).toMatchObject({ status: 'already-confirmed', bayId })
    for (const path of ['/app/parking/fsktm/demo-faculty-a/parked', '/campus?view=parking&landmark=fsktm&area=faculty-a', '/app/map']) { await open(path); cleanup() }
    expect(area('demo-faculty-a').occupiedBays).toBe(before + 1)
  })

  it('never swaps a bay that the driver chose', () => {
    const taken = Object.values(useSimulationStore.getState().state.bays).find((b) => b.areaId === 'demo-faculty-a' && b.hasVehicle)!
    const before = area('demo-faculty-a').occupiedBays
    expect(useParkingArrivalStore.getState().confirmArrival({ destinationId: 'fsktm', areaId: 'demo-faculty-a', bayId: taken.id, vehicleType: 'car' }).status).toBe('rejected')
    expect(area('demo-faculty-a').occupiedBays).toBe(before)
  })
})

describe('campus page without WebGL', () => {
  it('opens the light view of the UM campus at the place of the address', async () => {
    await open('/campus?view=parking&landmark=fsktm&area=kk10')
    await screen.findByRole('button', { name: '3D' })
    expect(images()).toContain('/images/campus/area-kk10.webp')
    expect(document.body.textContent).not.toMatch(/conceptual|fictional/i)
    expect(screen.getByRole('link', { name: 'OpenStreetMap contributors' })).toBeTruthy()
  })
})

describe('Director Mode opening', () => {
  it('opens with the cinematic journey and lists it first, with all eight scenarios', () => {
    expect(findScenario(null).id).toBe('cinema')
    expect(DEFAULT_SCENARIO).toBe('cinema')
    for (const { id } of scenarios) expect(findScenario(id).id).toBe(id)
    render(<ScenarioRail value="cinema" onChange={() => undefined} />)
    const names = screen.getAllByRole('radio').map((el) => (el as HTMLInputElement).value)
    expect(names).toHaveLength(8)
    expect(names[0]).toBe('cinema')
  })

  it('offers alternatives that are open to the driver and near the destination', () => {
    for (const scenario of scenarios) if (scenario.alternativeId) {
      const other = area(scenario.alternativeId)
      expect(other.vehicleTypes).toContain(scenario.vehicle)
      expect(walkOf(scenario.destinationId, other.id)!.metres).toBeLessThan(600)
    }
  })
})
