import * as THREE from 'three'
import { SCENE_METRES } from './campusAtlas'

/** The camera of a rendered campus picture. Development only, used by the tools in tools/campus. */
interface Shot { width: number; height: number; fov: number; position: [number, number, number]; look: [number, number, number] }

/** World metres from scene units: east, north and height to x, height and south. */
const toWorld = new THREE.Matrix4().set(SCENE_METRES, 0, 0, 0, 0, 0, SCENE_METRES, 0, 0, -SCENE_METRES, 0, 0, 0, 0, 0, 1)

export function aim(eye: THREE.PerspectiveCamera, shot: Shot) {
  eye.position.set(...shot.position)
  eye.fov = shot.fov
  eye.aspect = shot.width / shot.height
  eye.lookAt(new THREE.Vector3(...shot.look))
  eye.updateProjectionMatrix()
  eye.updateMatrixWorld()
}

/** Three rows that take a scene position to picture pixels, as the 2D campus uses them. */
export function pictureMatrix(eye: THREE.PerspectiveCamera, { width, height }: Shot): number[][] {
  const e = new THREE.Matrix4().multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse).multiply(toWorld).elements
  const row = (i: number) => [e[i]!, e[i + 4]!, e[i + 8]!, e[i + 12]!]
  const [x, y, w] = [row(0), row(1), row(3)]
  return [
    x.map((v, i) => ((v + w[i]!) * width) / 2 / SCENE_METRES),
    y.map((v, i) => ((w[i]! - v) * height) / 2 / SCENE_METRES),
    w.map((v) => v / SCENE_METRES),
  ]
}
