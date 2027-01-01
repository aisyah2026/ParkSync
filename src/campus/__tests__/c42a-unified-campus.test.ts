/// <reference types="node" />
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { demoAreas } from '../../data/demo/areas'
import { campusMap } from '../../data/demo/campusMap'
import { destinationImage, destinations } from '../../data/demo/destinations'
import { drivingSteps, walkingSteps } from '../../data/demo/navigation'
import { buildAtlas, SCENE_METRES } from '../../geography/campusAtlas'
import { campusViews } from '../../geography/campusViews'
import { driveFrom, JOURNEY_START, walkFrom } from '../../geography/demoVehicle'
import { geoLandmarks, geoParking } from '../../geography/geographicSelectors'
import { parkingMeshSpecs } from '../../geography/scene3d'
import { aim, pictureMatrix } from '../../geography/stillCamera'
import { comparison } from '../../showcase/data/comparison'
import { scenarios } from '../../showcase/data/scenarios'
import { shotView } from '../../showcase/data/cameraPresets'
import { campusScene, detourTo, driveOf, nearestAreas, walkOf } from '../data/scene'
import { areaView, landmarkView, viewpoint, viewpoints } from '../data/viewpoints'
import { inShot, pathCursor, project } from '../projection'

const atlas = buildAtlas()
const areaIds = demoAreas.map((a) => a.id)
const placeIds = destinations.map((d) => d.id)
const file = (path: string) => `public${path}`

describe('one UM campus for every page', () => {
  it('keeps the light campus file in step with the mapped campus of the 3D view', () => {
    expect(JSON.parse(readFileSync('src/campus/data/geometry/world.json', 'utf8'))).toEqual(JSON.parse(JSON.stringify(atlas)))
  })

  it('uses the same landmark and parking ids everywhere', () => {
    expect(placeIds).toHaveLength(9)
    expect(areaIds).toHaveLength(13)
    for (const ids of [geoLandmarks.map((l) => l.id), Object.keys(campusScene.landmarks), Object.keys(campusMap.landmarks), Object.keys(nearestAreas)]) expect([...ids].sort()).toEqual([...placeIds].sort())
    for (const ids of [geoParking.map((p) => p.id), Object.keys(campusScene.areas), Object.keys(campusMap.parking)]) expect([...ids].sort()).toEqual([...areaIds].sort())
  })

  it('turns 3D world metres into the light campus and back', () => {
    for (const spec of parkingMeshSpecs()) {
      const outline = campusScene.areas[spec.facilityId]!.outline
      spec.boundary.forEach((p, i) => {
        expect(Math.abs(outline[i]![0] * SCENE_METRES - p.x)).toBeLessThan(0.1)
        expect(Math.abs(outline[i]![1] * SCENE_METRES + p.z)).toBeLessThan(0.1)
      })
    }
  })

  it('puts markers where the 3D camera sees the place, on every picture', () => {
    const specs = new Map(campusViews(atlas).map((v) => [v.id, v]))
    for (const [id, view] of Object.entries(viewpoints)) {
      const spec = specs.get(id)
      expect(spec, id).toBeTruthy()
      const eye = new THREE.PerspectiveCamera()
      aim(eye, spec!)
      const exact = { ...view, matrix: pictureMatrix(eye, spec!) }
      for (const area of Object.values(campusScene.areas)) {
        const [a, b] = [project(view, area.centre), project(exact, area.centre)]
        if (!a || !b || !inShot(view, area.centre)) continue
        expect(Math.hypot(a.x - b.x, a.y - b.y), id).toBeLessThan(1)
      }
    }
  })

  it('shows each area and landmark inside its own picture and on the map', () => {
    for (const id of areaIds) {
      expect(inShot(viewpoint(areaView(id)), campusScene.areas[id]!.centre), id).toBe(true)
      expect(inShot(viewpoint('isometric'), campusScene.areas[id]!.centre, -100), id).toBe(true)
    }
    for (const id of placeIds) for (const view of [landmarkView(id), 'overview', 'isometric']) expect(inShot(viewpoint(view), campusScene.landmarks[id]!), `${id} ${view}`).toBe(true)
  })

  it('has a file for every picture it names', () => {
    for (const view of Object.values(viewpoints)) for (const path of [view.image.src, view.image.thumb, view.dusk, view.bare]) if (path) expect(existsSync(file(path)), path).toBe(true)
    for (const area of demoAreas) expect(existsSync(file(area.image.src)), area.image.src).toBe(true)
    for (const id of placeIds) expect(existsSync(file(destinationImage(id).src)), id).toBe(true)
  })

  it('ships no picture that nothing shows any more', () => {
    const named = new Set(Object.values(viewpoints).flatMap((v) => [v.image.src, v.image.thumb, v.dusk, v.bare, ...v.image.srcSet.split(', ').map((s) => s.split(' ')[0])]))
    for (const name of readdirSync('public/images/campus')) expect(named.has(`/images/campus/${name}`), name).toBe(true)
  })
})

describe('illustrative routes', () => {
  it('measures the drives and walks of the app on the same lines as the 3D campus', () => {
    for (const id of areaIds) expect(driveOf(id)!.metres).toBe(driveFrom(JOURNEY_START, id)!.lengthM)
    for (const place of placeIds) for (const id of areaIds) expect(walkOf(place, id)!.metres, `${place} ${id}`).toBe(walkFrom(id, place)!.lengthM)
  })

  it('ends every drive at its area and every walk at its landmark', () => {
    for (const id of areaIds) {
      const end = campusScene.driving[id]!.at(-1)!
      const { outline } = campusScene.areas[id]!
      expect(Math.min(...outline.map((p) => Math.hypot(p[0] - end[0], p[1] - end[1]))) * SCENE_METRES, id).toBeLessThan(45)
    }
    for (const place of placeIds) for (const id of nearestAreas[place]!) {
      const end = campusScene.walking[`${place}|${id}`]!.at(-1)!
      const at = campusScene.landmarks[place]!
      expect(Math.hypot(at[0] - end[0], at[1] - end[1]) * SCENE_METRES, `${place} ${id}`).toBeLessThan(170)
    }
  })

  it('draws the directions on the pictures of their own route', () => {
    for (const id of areaIds) {
      const steps = drivingSteps(id, 'the area', null)
      expect(steps.reduce((sum, s) => sum + s.metres, 0)).toBeCloseTo(driveOf(id)!.metres, 0)
      for (const step of steps) { expect(step.scene.ribbon, id).not.toBe(''); expect(step.scene.image.src).toMatch(/\/(turn|enter)-/) }
    }
    for (const place of placeIds) for (const id of nearestAreas[place]!) {
      const steps = walkingSteps(place, 'the place', id)
      for (const step of steps) expect(step.scene.image.src).toContain(`/walk-${place}-`)
    }
  })

  it('starts the change of plan on the way to the first area', () => {
    const start = campusScene.driving[detourTo('demo-kk10')]![0]!
    const line = pathCursor(campusScene.driving['demo-faculty-a']!)
    const near = Math.min(...Array.from({ length: 400 }, (_, i) => { const { point } = line.at((line.length * i) / 399); return Math.hypot(point[0] - start[0], point[1] - start[1]) }))
    expect(near * SCENE_METRES).toBeLessThan(6)
  })

  it('compares two trips that end at the same place on the same roads', () => {
    expect(comparison.searchMetres).toBeGreaterThan(comparison.guidedMetres)
    expect(comparison.guidedMetres).toBe(Math.round(driveOf('demo-kk10')!.metres / 10) * 10)
  })
})

describe('Director Mode on the UM campus', () => {
  it('shows a rendered picture of the campus in every scene of the seven light scenarios', () => {
    for (const scenario of scenarios.filter((s) => s.id !== 'cinema')) for (const scene of scenario.scenes) {
      for (const taken of [false, true]) expect(viewpoints[shotView(scene.shot, scenario, taken, 0).id], `${scenario.id} ${scene.title}`).toBeTruthy()
      if (scene.route) expect(campusScene[scene.route.kind][scene.route.kind === 'driving' ? scene.route.areaId : `${scenario.destinationId}|${scene.route.areaId}`]).toBeTruthy()
    }
  })
})
