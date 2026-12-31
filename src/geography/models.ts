import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { TreeKind } from './landscape'

/**
 * Small models made of a few simple parts, each merged into one geometry with
 * its colours inside. White parts take the colour of the single car.
 */

function part(geometry: THREE.BufferGeometry, colour: string): THREE.BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry
  flat.deleteAttribute('uv')
  const { r, g, b } = new THREE.Color(colour)
  const count = flat.getAttribute('position').count
  flat.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [r, g, b]).flat(), 3))
  return flat
}

const box = (l: number, h: number, w: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(l, h, w).translate(x, y, z)
const wheel = (r: number, w: number, x: number, z: number) => new THREE.CylinderGeometry(r, r, w, 10).rotateX(Math.PI / 2).translate(x, r, z)

const merged = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!

/** A side view from points (x along the car, y up), given width with rounded edges. */
function profile(points: [number, number][], width: number, bevel: number) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  return new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, steps: 1, curveSegments: 6 }).translate(0, 0, -width / 2 + bevel)
}

/** Narrower towards the roof, as the sides of a cabin are. */
function lean(geometry: THREE.BufferGeometry, from: number, to: number, share: number) {
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - (1 - share) * Math.min(1, Math.max(0, (p.getY(i) - from) / (to - from)))))
  geometry.computeVertexNormals()
  return geometry
}

/** Length 4.4 m, along +x: a small saloon with bonnet, cabin, pillars, lights and mirrors. */
function makeCar() {
  const cabin: [number, number][] = [[-1.72, 0.96], [-1.2, 1.44], [0.32, 1.48], [1.12, 0.96]]
  const roof: [number, number][] = [[-1.2, 1.44], [0.32, 1.48], [0.26, 1.53], [-1.12, 1.5]]
  return merged([
    part(profile([[-2.1, 0.36], [-2.13, 0.74], [-1.98, 0.95], [-1.6, 1], [1.05, 0.99], [1.95, 0.84], [2.12, 0.66], [2.1, 0.36]], 1.82, 0.09), '#ffffff'),
    part(lean(profile(cabin, 1.62, 0.06), 0.95, 1.5, 0.82), '#33476f'),
    part(lean(profile(roof, 1.46, 0.04), 0.95, 1.5, 0.94), '#ffffff'),
    // Door pillars.
    ...[-0.72, 0.72].flatMap((z) => [part(new THREE.BoxGeometry(0.09, 0.52, 0.05).rotateX(z > 0 ? -0.24 : 0.24).translate(-0.42, 1.22, z * 1.045), '#ffffff')]),
    part(box(3.9, 0.14, 1.86, 0, 0.36), '#3a4562'),
    ...[-1.32, 1.34].flatMap((x) => [-0.84, 0.84].flatMap((z) => [part(new THREE.CylinderGeometry(0.35, 0.35, 0.24, 16).rotateX(Math.PI / 2).translate(x, 0.35, z), '#242b3d'), part(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 10).rotateX(Math.PI / 2).translate(x, 0.35, z), '#cfd6e4')])),
    ...[-0.62, 0.62].flatMap((z) => [part(box(0.1, 0.15, 0.42, 2.16, 0.72, z), '#fff6d6'), part(box(0.08, 0.16, 0.4, -2.2, 0.78, z), '#ef476f')]),
    ...[-1, 1].map((s) => part(box(0.2, 0.12, 0.16, 0.78, 1.04, 0.98 * s), '#ffffff')),
    part(box(0.06, 0.12, 0.5, 2.2, 0.5), '#f4f6fb'),
  ])
}

/** Length 1.9 m, along +x. */
function makeMotorcycle() {
  return merged([
    part(box(1.0, 0.34, 0.34, 0, 0.72), '#ffffff'),
    part(box(0.62, 0.12, 0.3, -0.3, 0.95), '#2a3145'),
    part(box(0.1, 0.5, 0.62, 0.52, 0.98), '#38425c'),
    part(wheel(0.32, 0.14, -0.66, 0), '#2a3145'),
    part(wheel(0.32, 0.14, 0.66, 0), '#2a3145'),
  ])
}

const blob = (r: number, flat: number, x: number, y: number, z: number) => new THREE.IcosahedronGeometry(r, 1).scale(1, flat, 1).translate(x, y, z)
const trunk = (r: number, h: number) => new THREE.CylinderGeometry(r * 0.75, r, h, 6).translate(0, h / 2, 0)

/** Soft shading: the crown is lit from its own middle, not facet by facet. */
function crown(geometry: THREE.BufferGeometry, colour: string, y: number) {
  const flat = part(geometry, colour)
  const p = flat.getAttribute('position')
  const normals: number[] = []
  const shades: number[] = []
  const base = new THREE.Color(colour)
  const v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), (p.getY(i) - y) * 1.4, p.getZ(i)).normalize()
    normals.push(v.x, v.y, v.z)
    const light = 0.84 + 0.2 * Math.max(0, v.y)
    shades.push(base.r * light, base.g * light, base.b * light)
  }
  flat.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
  flat.setAttribute('color', new THREE.Float32BufferAttribute(shades, 3))
  return flat
}

/** Leaves as a cluster of overlapping crowns. From afar one or two are enough. */
function cluster(count: number, spread: number, r: number, flat: number, height: number, colours: string[], seed: number) {
  const parts: THREE.BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + seed
    const away = i === 0 ? 0 : spread * (0.62 + 0.38 * ((i * 7) % 5) / 4)
    const size = i === 0 ? r : r * (0.52 + 0.2 * ((i * 3) % 4) / 3)
    const y = height + (i === 0 ? 0 : (((i * 5) % 7) / 6 - 0.4) * r * flat * 1.1)
    parts.push(crown(blob(size, flat, Math.cos(angle) * away, y, Math.sin(angle) * away), colours[i % colours.length]!, height - r * flat * 0.4))
  }
  return parts
}

function makeTree(kind: TreeKind, near: boolean) {
  if (kind === 'rain') {
    const limbs = near ? [0, 2.1, 4.2].map((a) => part(new THREE.CylinderGeometry(0.14, 0.3, 4, 5).translate(0, 2, 0).rotateZ(-0.75).rotateY(a).translate(0, 3.2, 0), '#8f735e')) : []
    return merged([part(trunk(0.5, 5), '#9a7b63'), ...limbs, ...cluster(near ? 8 : 2, 3.1, 3.6, 0.5, 6.6, ['#5fb46c', '#74c57f', '#56a865', '#82cf88'], 0.4)])
  }
  if (kind === 'round') return merged([part(trunk(0.36, 3), '#9a7b63'), ...cluster(near ? 6 : 1, 1.35, 2.35, 0.95, 4.6, ['#55ab66', '#69bb75', '#4b9d5e'], 1.1)])
  if (kind === 'flower') return merged([part(trunk(0.32, 3), '#9a7b63'), ...cluster(near ? 7 : 2, 1.6, 2.1, 0.8, 4.5, ['#6cba74', '#f2a0b8', '#79c57f', '#f5b3c6'], 2.2)])
  if (kind === 'tall') return merged([part(trunk(0.3, 3), '#8f735e'), ...[0, 1, 2].slice(0, near ? 3 : 2).map((i) => crown(blob(1.9 - i * 0.45, 1.25, 0, 3.6 + i * 2, 0), ['#4a9b66', '#57a970', '#67b87c'][i]!, 3))])
  // Palm: a curved stem and drooping, folded leaves.
  const count = near ? 11 : 7
  const leaves = Array.from({ length: count }, (_, i) => {
    const pieces = [[0.55, 0.42, 1.5, 0.62], [1.85, 0.12, 1.5, 0.52], [2.95, -0.62, 1.4, 0.3]].slice(0, near ? 3 : 2).map(([x, y, l, w], k) => new THREE.BoxGeometry(l! + 0.15, 0.06, w!).rotateZ([0.12, -0.42, -0.95][k]!).translate(x!, y!, 0))
    return pieces.map((leaf, k) => { const turned = leaf.rotateY((i / count) * Math.PI * 2 + (i % 2) * 0.1).translate(0, 7.9 + (i % 2) * 0.25, 0); return part(turned, ['#4c9f61', '#5db56d', '#74c67c'][k]!) })
  }).flat()
  return merged([part(new THREE.CylinderGeometry(0.17, 0.3, 8, 7).translate(0, 4, 0), '#b59a80'), ...(near ? [part(new THREE.CylinderGeometry(0.24, 0.2, 1.3, 7).translate(0, 7.5, 0), '#8cc07d')] : []), ...leaves])
}

/** A low shrub. It takes the colour of the single plant. */
const makeShrub = () => merged([crown(blob(0.75, 0.8, 0, 0.5, 0), '#ffffff', 0.3), crown(blob(0.5, 0.85, 0.55, 0.42, 0.25), '#eef6ea', 0.2), crown(blob(0.46, 0.85, -0.45, 0.4, -0.35), '#e4f0e0', 0.2)])

/** Street lamp with its arm over +z. */
const makeLamp = () => merged([
  part(new THREE.CylinderGeometry(0.07, 0.12, 7.4, 6).translate(0, 3.7, 0), '#7d89ab'),
  part(new THREE.BoxGeometry(0.09, 0.09, 1.9).translate(0, 7.35, 0.9), '#7d89ab'),
  part(new THREE.BoxGeometry(0.3, 0.12, 0.9).translate(0, 7.28, 1.8), '#fff3cf'),
])

/** Height of the gateway's antenna. */
export const MAST = 9.6

/** The illustrative gateway beside a car park: a slim white mast with a radio unit and two antennas. */
const makeMast = () => merged([
  part(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 12).translate(0, 0.25, 0), '#c9d3e8'),
  part(new THREE.CylinderGeometry(0.12, 0.2, 8.6, 10).translate(0, 4.5, 0), '#f7f9ff'),
  part(box(0.75, 1.15, 0.55, 0, 6.9), '#2e6fce'),
  part(box(0.5, 0.12, 0.6, 0, 7.15), '#8ff0ff'),
  part(new THREE.CylinderGeometry(0.45, 0.45, 0.18, 16).translate(0, 8.8, 0), '#ffffff'),
  ...[-0.32, 0.32].map((x) => part(new THREE.CylinderGeometry(0.045, 0.045, 1.5, 6).translate(x, 9.6, 0), '#38425c')),
  part(new THREE.BoxGeometry(1.5, 0.06, 1).rotateX(0.5).translate(0, 5.4, 0.6), '#33477a'),
])

/** A walking student with a backpack, 1.75 m tall, facing +x. */
function makePerson(step: boolean) {
  const s = step ? -1 : 1
  const limb = (h: number, w: number, x: number, y: number, z: number, lean: number) => new THREE.BoxGeometry(w, h, w).rotateZ(lean).translate(x, y, z)
  return merged([
    part(limb(0.82, 0.17, 0.14 * s, 0.42, 0.11, 0.32 * s), '#33477a'),
    part(limb(0.82, 0.17, -0.14 * s, 0.42, -0.11, -0.32 * s), '#33477a'),
    part(new THREE.CapsuleGeometry(0.22, 0.42, 4, 10).translate(0, 1.12, 0), '#ef476f'),
    part(limb(0.56, 0.12, -0.12 * s, 1.12, 0.28, -0.4 * s), '#ef476f'),
    part(limb(0.56, 0.12, 0.12 * s, 1.12, -0.28, 0.4 * s), '#ef476f'),
    part(box(0.2, 0.46, 0.34, -0.29, 1.16), '#2e6fce'),
    part(new THREE.SphereGeometry(0.17, 14, 12).translate(0.02, 1.62, 0), '#e9bd9f'),
    part(new THREE.SphereGeometry(0.18, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.52).translate(-0.02, 1.65, 0), '#2a3145'),
  ])
}

/** A small rounded cloud, about 14 m wide. */
function makeCloud() {
  const puff = (r: number, x: number, y: number, z: number) => part(new THREE.SphereGeometry(r, 20, 14).scale(1, 0.85, 1).translate(x, y, z), '#ffffff')
  return merged([puff(4.2, 0, 0.8, 0), puff(3.1, 4, -0.4, 0.6), puff(3, -4.1, -0.5, -0.3), puff(2.7, 1.8, -0.7, 2.4), puff(2.6, -1.8, -0.8, -2.2)])
}

const cache = new Map<string, THREE.BufferGeometry>()
const once = (name: string, make: () => THREE.BufferGeometry) => {
  if (!cache.has(name)) cache.set(name, make())
  return cache.get(name)!
}

/** Shared for the whole visit, so they are never disposed. */
export const carGeometry = () => once('car', makeCar)
export const motorcycleGeometry = () => once('motorcycle', makeMotorcycle)
export const personGeometry = (step = false) => once(`person-${step}`, () => makePerson(step))
export const mastGeometry = () => once('mast', makeMast)
export const cloudGeometry = () => once('cloud', makeCloud)
export const shrubGeometry = () => once('shrub', makeShrub)
export const lampGeometry = () => once('lamp', makeLamp)
export const treeGeometry = (kind: TreeKind, near = true) => once(`${kind}-${near}`, () => makeTree(kind, near))
