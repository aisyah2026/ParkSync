import * as THREE from 'three'
import { seeded } from './landscape'

/** Small textures computed once in the browser, so no image has to be loaded. */
const cache = new Map<string, THREE.DataTexture>()

function texture(name: string, size: number, pixel: (x: number, y: number) => readonly [number, number, number], smooth = true): THREE.DataTexture {
  const known = cache.get(name)
  if (known) return known
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data.set([...pixel(x, y), 255], (y * size + x) * 4)
  const made = new THREE.DataTexture(data, size, size)
  made.wrapS = made.wrapT = THREE.RepeatWrapping
  made.magFilter = THREE.LinearFilter
  made.minFilter = smooth ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  made.generateMipmaps = smooth
  made.anisotropy = 4
  made.colorSpace = THREE.SRGBColorSpace
  made.needsUpdate = true
  cache.set(name, made)
  return made
}

/** Soft noise that repeats without a seam, about 0 to 1. */
function noise(size: number, seed: number, scales: number[]) {
  const random = seeded(seed)
  const layers = scales.map((cells) => ({ cells, values: Array.from({ length: cells * cells }, () => random()) }))
  const fade = (t: number) => t * t * (3 - 2 * t)
  return (x: number, y: number) => layers.reduce((sum, { cells, values }, i) => {
    const [u, v] = [(x / size) * cells, (y / size) * cells]
    const [a, b] = [Math.floor(u), Math.floor(v)]
    const at = (p: number, q: number) => values[(q % cells) * cells + (p % cells)]!
    const [s, t] = [fade(u - a), fade(v - b)]
    const value = (at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) + (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t
    return sum + value / 2 ** (i + 1)
  }, 1 / 2 ** (layers.length + 1))
}

const grey = (v: number) => { const c = Math.round(Math.min(1, Math.max(0, v)) * 255); return [c, c, c] as const }

/** Mown grass: soft patches with fine blades. */
export function grassTexture() {
  const soft = noise(128, 3, [8, 32, 64])
  return texture('grass', 128, (x, y) => { const v = soft(x, y); return [Math.round(214 + v * 40), Math.round(222 + v * 33), Math.round(208 + v * 44)] as const })
}

/** Asphalt: a light, even grain. */
export function asphaltTexture() {
  const soft = noise(128, 5, [4, 64, 128])
  return texture('asphalt', 128, (x, y) => grey(0.87 + soft(x, y) * 0.16))
}

/** Interlocking paving stones, 1 m by 0.5 m. */
export function pavingTexture() {
  const soft = noise(128, 9, [16, 64])
  return texture('paving', 128, (x, y) => {
    const row = Math.floor(y / 8)
    const edge = y % 8 === 0 || (x + (row % 2) * 8) % 16 === 0
    return grey(edge ? 0.84 : 0.93 + soft(x, y) * 0.08)
  })
}

/** One storey of one window bay. The colour of the wall comes from the vertices. */
export function facadeTexture() {
  return texture('facade', 64, (x, y) => {
    const [l, r, low, high] = [13, 51, 19, 48]
    // The data runs from the floor up.
    if (y < 3) return [226, 231, 242] as const
    if (x >= l - 2 && x < r + 2 && y >= low - 4 && y < low) return [255, 255, 255] as const
    if (x < l || x >= r || y < low || y >= high) return y >= high && y < high + 3 && x >= l - 2 && x < r + 2 ? [205, 212, 230] as const : [250, 251, 255] as const
    if (x === 31 || x === 32 || y === 38) return [244, 248, 255] as const
    const shine = (x + y) % 40 < 9 ? 22 : 0
    return [104 + shine + (high - y) * 0.8, 146 + shine + (high - y) * 0.7, 202 + shine] as const
  })
}

/** A round soft shadow. */
export function shadowTexture(): THREE.DataTexture {
  const known = cache.get('shadow')
  if (known) return known
  const size = 64
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.min(1, Math.hypot(x - 31.5, y - 31.5) / 31)
    data.set([38, 54, 92, Math.round((1 - d) ** 1.4 * 190)], (y * size + x) * 4)
  }
  const made = new THREE.DataTexture(data, size, size)
  made.magFilter = made.minFilter = THREE.LinearFilter
  made.colorSpace = THREE.SRGBColorSpace
  made.needsUpdate = true
  cache.set('shadow', made)
  return made
}
