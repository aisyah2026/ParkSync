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

/** A box whose top is smaller than its base, facing +x. */
function cab(length: number, height: number, width: number, top: number, x: number, y: number) {
  const geometry = new THREE.BoxGeometry(length, height, width)
  const p = geometry.getAttribute('position')
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * top); p.setZ(i, p.getZ(i) * (0.5 + top / 2)) }
  geometry.computeVertexNormals()
  return geometry.translate(x, y, 0)
}

const box = (l: number, h: number, w: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(l, h, w).translate(x, y, z)
const wheel = (r: number, w: number, x: number, z: number) => new THREE.CylinderGeometry(r, r, w, 10).rotateX(Math.PI / 2).translate(x, r, z)

const merged = (parts: THREE.BufferGeometry[]) => mergeGeometries(parts)!

/** Length 4.4 m, along +x. */
function makeCar() {
  return merged([
    part(cab(4.4, 0.72, 1.86, 0.95, 0, 0.74), '#ffffff'),
    part(cab(2.5, 0.62, 1.66, 0.7, -0.25, 1.4), '#3d5080'),
    part(box(1.62, 0.07, 1.38, -0.25, 1.73), '#ffffff'),
    ...[-1.35, 1.35].flatMap((x) => [-0.86, 0.86].map((z) => part(wheel(0.36, 0.26, x, z), '#2a3145'))),
    ...[-0.62, 0.62].flatMap((z) => [part(box(0.08, 0.18, 0.42, 2.17, 0.82, z), '#fff6d6'), part(box(0.08, 0.18, 0.42, -2.17, 0.82, z), '#ef476f')]),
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

function makeTree(kind: TreeKind) {
  if (kind === 'rain') return merged([part(trunk(0.5, 5), '#9a7b63'), crown(blob(4.6, 0.42, 0, 6.4, 0), '#5fb46c', 6), crown(blob(2.9, 0.5, 2.4, 7.2, 1.2), '#6cc079', 6.4)])
  if (kind === 'round') return merged([part(trunk(0.36, 3), '#9a7b63'), crown(blob(2.7, 0.98, 0, 4.7, 0), '#55ab66', 4.4)])
  // Palm: a tall stem and drooping leaves.
  const leaves = Array.from({ length: 8 }, (_, i) => {
    const leaf = new THREE.ConeGeometry(0.55, 3.6, 4).scale(1, 1, 0.3).rotateZ(-Math.PI / 2 - 0.35).translate(1.7, -0.45, 0).rotateY((i / 8) * Math.PI * 2).translate(0, 8, 0)
    leaf.computeVertexNormals()
    return part(leaf, i % 2 ? '#5cb56f' : '#4fa564')
  })
  return merged([part(trunk(0.26, 8), '#b59a80'), ...leaves])
}

const cache = new Map<string, THREE.BufferGeometry>()
const once = (name: string, make: () => THREE.BufferGeometry) => {
  if (!cache.has(name)) cache.set(name, make())
  return cache.get(name)!
}

/** Shared for the whole visit, so they are never disposed. */
export const carGeometry = () => once('car', makeCar)
export const motorcycleGeometry = () => once('motorcycle', makeMotorcycle)
export const treeGeometry = (kind: TreeKind) => once(kind, () => makeTree(kind))
