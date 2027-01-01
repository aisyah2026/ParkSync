import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { pathCursor } from '../projection'
import type { CampusScene, Viewpoint } from '../types'
import { vehicleMatrix, vehiclePicture } from './vehicle'

const colours = ['white', 'blue', 'silver', 'white', 'pink', 'silver', 'blue']
const MOST = 44

interface TrafficLayerProps {
  scene: CampusScene
  view: Viewpoint
  clock: RefObject<number>
  /** 0 to 1. How busy the roads look. */
  density: number
}

/**
 * Preview of moving vehicles. Each one loops along a street on its own. They
 * do not park, queue or change any parking figure.
 */
export function TrafficLayer({ scene, view, clock, density }: TrafficLayerProps) {
  const nodes = useRef<(SVGImageElement | null)[]>([])
  const streets = useMemo(() => scene.streets.map(pathCursor), [scene])
  const cars = useMemo(() => {
    const total = streets.reduce((sum, street) => sum + street.length, 0)
    return Array.from({ length: MOST }, (_, i) => {
      // Golden-ratio steps spread the cars evenly at every density.
      let along = ((i * 0.618034) % 1) * total
      let street = 0
      while (along > streets[street]!.length) { along -= streets[street]!.length; street += 1 }
      return { street, along, way: i % 2 || scene.oneWay[street] ? 1 : -1, pace: 1.15 + ((i * 7) % 5) * 0.09, colour: colours[i % colours.length]! }
    })
  }, [scene, streets])
  const count = Math.round(MOST * density)

  useEffect(() => {
    let frame = 0
    let drawn = -1
    const draw = () => {
      frame = requestAnimationFrame(draw)
      if (clock.current === drawn) return
      drawn = clock.current
      for (let i = 0; i < count; i += 1) {
        const node = nodes.current[i]
        const car = cars[i]!
        const street = streets[car.street]!
        if (!node) continue
        const travelled = (car.along + drawn * car.pace * view.symbol * 0.6) % street.length
        const { point, dx, dy, key } = street.at(car.way > 0 ? travelled : street.length - travelled)
        const matrix = view.hidden.has(key) ? null : vehicleMatrix(view, point, dx * car.way, dy * car.way)
        node.style.opacity = matrix ? '1' : '0'
        if (matrix) node.setAttribute('transform', matrix)
      }
    }
    draw()
    return () => cancelAnimationFrame(frame)
  }, [cars, clock, count, streets, view])

  return (
    <g className="ps-vehicles">
      {cars.slice(0, count).map((car, i) => (
        <image key={i} ref={(node) => { nodes.current[i] = node }} href={`/images/app/top-${car.colour}.webp`} {...vehiclePicture} style={{ opacity: 0, transition: 'opacity 260ms' }} />
      ))}
    </g>
  )
}
