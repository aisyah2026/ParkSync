import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { evenPoints, GroundMesh, type GroundPoint } from './groundShapes'
import { cloudGeometry } from './models'
import { FLOW } from './iotColours'
import { Label } from './SceneEffects'

/**
 * The simulated information flow of one arrival, drawn as light: an amber scan
 * at the parking space, cyan data to the gateway and the cloud, a blue
 * processing core, and a sweep over the car park when the count changes. Every
 * part depends only on the seconds since the detection, so pausing and
 * seeking always give the same picture. The count comes from the simulation store.
 */
type Spot = [number, number, number]

export interface IotSteps { sent: number; cloud: number; counted: number }

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => { const t = clamp(v); return t * t * (3 - 2 * t) }

const VERTEX = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vUv=uv; vP=position; vec4 m=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }'
const HEAD = 'uniform float t; uniform float a; uniform float k; uniform vec3 c; uniform vec3 d; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying vec3 vP;'
const END = '\n#include <colorspace_fragment>\n}'

const FRAGMENTS = {
  // Rings of a radar sweep, spreading from the middle.
  pulse: 'void main(){ vec2 p=vUv*2.-1.; float r=length(p); if(r>1.) discard; float w=fract(r*2.6-t*.75); float ring=smoothstep(.55,.95,w)*(1.-smoothstep(.95,1.,w)); float sweep=pow(fract((atan(p.y,p.x)/6.2832)-t*.35),5.)*.5; float ticks=step(.93,fract(atan(p.y,p.x)/6.2832*36.))*step(.86,r)*step(r,.95); float edge=smoothstep(.02,.0,abs(r-.9)); float o=(ring*.95+sweep+ticks+edge*.8)*(1.-r*.35); gl_FragColor=vec4(mix(c,d,ring*.7),clamp(o,0.,1.)*a);' + END,
  // An upright curtain of light with lines that move up.
  scan: 'void main(){ float line=smoothstep(.75,1.,fract(vUv.y*7.-t*1.1)); float band=smoothstep(.12,.0,abs(vUv.y-(.5+.5*sin(t*2.4)))); gl_FragColor=vec4(mix(c,d,band),(pow(1.-vUv.y,1.3)*.55+line*.22*(1.-vUv.y)+band*.7)*a);' + END,
  // Packets of light along a tube. k is the part already reached.
  beam: 'void main(){ float s=vUv.x; if(s>k) discard; float dash=smoothstep(.35,.5,fract(s*9.-t*1.7))*(1.-smoothstep(.9,1.,fract(s*9.-t*1.7))); float tip=smoothstep(.07,.0,k-s)*step(k,.995); gl_FragColor=vec4(mix(c,d,max(dash,tip)),(.42+.58*max(dash,tip))*a);' + END,
  // Glass with bright edges and fine lines.
  glass: 'void main(){ float f=pow(1.-abs(dot(vN,vV)),1.6); float line=smoothstep(.82,1.,fract(vP.y*1.6-t*.7)); gl_FragColor=vec4(mix(d,c,clamp(f*1.15+line*.25,0.,1.)),(.5+.5*f+line*.2)*a);' + END,
  // A flat dial that fills up. k is the filled part.
  dial: 'void main(){ vec2 p=vUv*2.-1.; float r=length(p); float g=fract(atan(p.x,p.y)/6.2832+1.); float track=smoothstep(.80,.82,r)*(1.-smoothstep(.90,.92,r)); float cut=step(.12,fract(g*40.)); float outer=smoothstep(.955,.965,r)*(1.-smoothstep(.985,.995,r))*step(.5,fract(g*3.+t*.12)); float on=step(g,k); gl_FragColor=vec4(mix(d,c,on),(track*cut*(.28+.72*on)+outer*.8)*a);' + END,
  // A cone of light that comes down from the cloud.
  shower: 'void main(){ float line=smoothstep(.6,1.,fract(vUv.y*5.+t*1.6)); gl_FragColor=vec4(mix(c,d,line),(vUv.y*.34+line*.2)*a);' + END,
}

type Kind = keyof typeof FRAGMENTS

function setGlow(material: THREE.ShaderMaterial, t: number, a: number, k: number) {
  Object.assign(material.uniforms.t!, { value: t })
  Object.assign(material.uniforms.a!, { value: a })
  Object.assign(material.uniforms.k!, { value: k })
  material.visible = a > 0.004
}

/** One lit surface. `drive` sets its strength, and how far it has got, for every frame. */
function useGlow(kind: Kind, colour: string, light: string) {
  const material = useMemo(() => new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, a: { value: 1 }, k: { value: 1 }, c: { value: new THREE.Color(colour) }, d: { value: new THREE.Color(light) } },
    vertexShader: VERTEX, fragmentShader: HEAD + FRAGMENTS[kind], transparent: true, depthWrite: false, side: THREE.DoubleSide,
  }), [kind, colour, light])
  useEffect(() => () => material.dispose(), [material])
  const drive = (t: number, a: number, k = 1) => setGlow(material, t, a, k)
  return { material, drive }
}

/** A tag in the style of an instrument. */
function Hud({ colour, step, children, share }: { colour: string; step: string; children: ReactNode; share?: number }) {
  return (
    <div style={{ minWidth: 148, padding: '7px 13px 8px 14px', borderRadius: 13, background: 'rgba(255,255,255,0.93)', border: `1.5px solid ${colour}`, borderLeftWidth: 6, boxShadow: `0 6px 22px ${colour}55`, whiteSpace: 'nowrap', color: '#14264d' }}>
      <div style={{ font: '800 10px Inter, sans-serif', letterSpacing: '0.09em', textTransform: 'uppercase', color: '#4d5e86' }}>{step}</div>
      <div style={{ font: '800 14px Manrope, Inter, sans-serif', marginTop: 1 }}>{children}</div>
      {share !== undefined && <div style={{ height: 4, marginTop: 6, borderRadius: 4, background: '#dbe7fb', overflow: 'hidden' }}><div style={{ width: `${share * 100}%`, height: '100%', background: `linear-gradient(90deg, ${FLOW.data}, ${FLOW.core})` }} /></div>}
    </div>
  )
}

function Beam({ from, to, bend, reached, strength, time, radius, colour = FLOW.data, light = '#e2fcff' }: { from: Spot; to: Spot; bend: number; reached: number; strength: number; time: number; radius: number; colour?: string; light?: string }) {
  const curve = useMemo(() => new THREE.QuadraticBezierCurve3(new THREE.Vector3(...from), new THREE.Vector3((from[0] + to[0]) / 2, Math.max(from[1], to[1]) + bend, (from[2] + to[2]) / 2), new THREE.Vector3(...to)), [from, to, bend])
  const [core, halo] = useMemo(() => [new THREE.TubeGeometry(curve, 48, radius, 8), new THREE.TubeGeometry(curve, 48, radius * 2.6, 8)], [curve, radius])
  useEffect(() => () => { core.dispose(); halo.dispose() }, [core, halo])
  const inner = useGlow('beam', colour, light)
  const outer = useGlow('beam', colour, light)
  const group = useRef<THREE.Group>(null)
  useFrame(() => {
    inner.drive(time, strength, reached)
    outer.drive(time, strength * 0.24, reached)
    group.current?.children.forEach((child, i) => {
      const s = (time * 0.42 + i / 4) % 1
      child.visible = s < reached && strength > 0.1
      curve.getPoint(s, child.position)
      child.rotation.set(time * 3 + i, time * 2, 0)
    })
  })
  return (
    <>
      <mesh geometry={halo} material={outer.material} renderOrder={6} />
      <mesh geometry={core} material={inner.material} renderOrder={7} />
      <group ref={group}>{[0, 1, 2, 3].map((i) => <mesh key={i} renderOrder={8}><octahedronGeometry args={[radius * 3.4]} /><meshBasicMaterial color={i % 2 ? '#ffffff' : colour} /></mesh>)}</group>
    </>
  )
}

/** The cloud service: a glass cloud around a turning core, with a dial that fills while the reading is checked. */
function CloudCore({ at, scale, time, checking, strength, done }: { at: Spot; scale: number; time: number; checking: number; strength: number; done: number }) {
  const glass = useGlow('glass', '#2a8cff', '#ffffff')
  const dial = useGlow('dial', '#1677ff', '#9ccbff')
  const base = useGlow('dial', '#08b4ee', '#a9ecff')
  const rings = useRef<THREE.Group>(null)
  const core = useRef<THREE.Group>(null)
  const bits = useRef<THREE.InstancedMesh>(null)
  const place = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ camera }) => {
    const busy = checking > 0 && done === 0 ? 1 : 0
    const turn = time * (0.7 + busy * 0.5)
    glass.drive(time, 0.94 * strength)
    dial.drive(time, strength, checking)
    base.drive(-time, 0.75 * strength, 1)
    rings.current?.children.forEach((ring, i) => ring.rotation.set(1.25 + i * 0.5, turn * (i % 2 ? -0.9 : 0.8) + i * 2, i))
    if (core.current) { core.current.rotation.set(turn, turn * 1.4, 0); core.current.scale.setScalar(1 + 0.08 * Math.sin(time * 6)) }
    const target = bits.current
    if (target) {
      for (let i = 0; i < 26; i++) {
        const angle = i * 2.399 + turn * (0.5 + (i % 5) * 0.12)
        const r = 9.4 + (i % 4) * 1.1
        place.position.set(Math.cos(angle) * r, Math.sin(i * 1.7 + time) * 3.4, Math.sin(angle) * r)
        place.scale.setScalar(0.2 + (i % 3) * 0.1)
        place.rotation.set(time + i, time, 0)
        place.updateMatrix()
        target.setMatrixAt(i, place.matrix)
      }
      target.instanceMatrix.needsUpdate = true
    }
    // The dial always faces the viewer, behind the cloud.
    face.current?.quaternion.copy(camera.quaternion)
  })
  const face = useRef<THREE.Group>(null)
  return (
    <group position={at} scale={scale * (0.6 + 0.4 * strength)}>
      <group ref={face}><mesh position={[0, 0, -5]} material={dial.material} renderOrder={4}><planeGeometry args={[25, 25]} /></mesh></group>
      <mesh position={[0, -6.4, 0]} rotation={[-Math.PI / 2, 0, 0]} material={base.material} renderOrder={4}><planeGeometry args={[23, 23]} /></mesh>
      <group ref={core}>
        <mesh renderOrder={5}><icosahedronGeometry args={[2.1, 0]} /><meshBasicMaterial color={done ? FLOW.free : FLOW.core} /></mesh>
        <mesh renderOrder={5}><icosahedronGeometry args={[3, 1]} /><meshBasicMaterial color="#0fb7ff" wireframe /></mesh>
      </group>
      <mesh geometry={cloudGeometry()} material={glass.material} renderOrder={6} scale={1.12} />
      <group ref={rings}>
        {[0, 1, 2].map((i) => <mesh key={i} renderOrder={7}><torusGeometry args={[8.6 + i * 1.2, 0.13, 6, 64, 4.4 - i * 0.7]} /><meshBasicMaterial color={['#08b4ee', '#3b6cff', '#62dcff'][i]} /></mesh>)}
      </group>
      <instancedMesh ref={bits} args={[undefined, undefined, 26]} frustumCulled={false} renderOrder={7}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color="#1f86ff" /></instancedMesh>
    </group>
  )
}

/** Light that runs once round the car park when its count changes. */
function CountSweep({ outline, since, colour }: { outline: GroundPoint[]; since: number; colour: string }) {
  const geometry = useMemo(() => new GroundMesh().ribbon(evenPoints([...outline, outline[0]!], 1.5), 1.5, 1.32, false).build(), [outline])
  const fill = useMemo(() => new GroundMesh().area(outline, 1.22).build(), [outline])
  useEffect(() => () => { geometry.dispose(); fill.dispose() }, [geometry, fill])
  const count = geometry.getIndex()!.count
  useEffect(() => { geometry.setDrawRange(0, Math.floor((count / 6) * smooth(since / 1.1)) * 6) }, [geometry, count, since])
  if (since < 0) return null
  return (
    <>
      <mesh geometry={fill} renderOrder={4}><meshBasicMaterial color={colour} transparent depthWrite={false} opacity={0.34 * smooth(since / 0.4) * (1 - smooth((since - 1) / 2.4))} /></mesh>
      <mesh geometry={geometry} renderOrder={5}><meshBasicMaterial color={colour} transparent opacity={0.95} /></mesh>
    </>
  )
}

export interface IotStoryProps {
  vehicle: Spot
  gateway: Spot
  cloud: Spot
  /** Where the update leaves the picture, towards the driver's phone. */
  app: Spot
  outline: GroundPoint[]
  since: number
  steps: IotSteps
  /** Seconds of the whole effect that remain, for a soft end. */
  scale: number
  /** Free spaces and the name of the area, from the simulation store. */
  free: number
  name: string
}

export function IotStory({ vehicle, gateway, cloud, app, outline, since, steps, scale, free, name }: IotStoryProps) {
  const pulse = useGlow('pulse', FLOW.detect, FLOW.detectLight)
  const scan = useGlow('scan', FLOW.detect, FLOW.detectLight)
  const halo = useGlow('pulse', FLOW.data, FLOW.dataLight)
  const shower = useGlow('shower', FLOW.data, '#ffffff')
  const sensor = useMemo<Spot>(() => [vehicle[0], 1.3, vehicle[2]], [vehicle])
  const middle = steps.sent + (steps.cloud - steps.sent) * 0.46
  const checking = clamp((since - steps.cloud) / (steps.counted - steps.cloud))
  const counted = since - steps.counted
  const done = counted >= 0 ? 1 : 0
  const tone = free === 0 ? FLOW.full : FLOW.free
  useFrame(() => {
    // The detection fades once its reading is on the way.
    const near = smooth(since / 0.35) * (1 - 0.8 * smooth((since - steps.sent - 0.4) / 1.2))
    pulse.drive(since, near)
    scan.drive(since, near * (1 - smooth((since - steps.sent) / 0.8)))
    halo.drive(since * 1.4, smooth((since - middle + 0.1) / 0.3) * (1 - 0.6 * done))
    shower.drive(since, 0.9 * smooth((counted + 0.2) / 0.4) * (1 - smooth((counted - 2.6) / 1.2)))
  })
  const down = cloud[1] - 7 * scale - 1.2
  const centre = useMemo(() => ({ x: outline.reduce((s, p) => s + p.x, 0) / outline.length, z: outline.reduce((s, p) => s + p.z, 0) / outline.length }), [outline])
  return (
    <group>
      {/* 1. The space */}
      <mesh position={[vehicle[0], 1.36, vehicle[2]]} rotation={[-Math.PI / 2, 0, 0]} material={pulse.material} renderOrder={5}><planeGeometry args={[17, 17]} /></mesh>
      <mesh position={[vehicle[0], 3.1, vehicle[2]]} material={scan.material} renderOrder={6}><cylinderGeometry args={[3.2, 3.2, 3.8, 40, 1, true]} /></mesh>
      {since < middle && <Label position={[vehicle[0], 7.2, vehicle[2]]}><Hud colour={FLOW.detect} step="Bay sensor, simulated">Vehicle detected</Hud></Label>}
      {/* 2. The gateway */}
      {since >= steps.sent && <Beam from={sensor} to={gateway} bend={5} reached={smooth((since - steps.sent) / (middle - steps.sent))} strength={1 - done * 0.65} time={since} radius={0.15} />}
      <mesh position={[gateway[0], gateway[1], gateway[2]]} rotation={[-Math.PI / 2, 0, 0]} material={halo.material} renderOrder={6}><planeGeometry args={[7, 7]} /></mesh>
      {since >= middle && since < steps.cloud + 0.4 && <Label position={[gateway[0], gateway[1] + 3.2, gateway[2]]}><Hud colour={FLOW.data} step="Gateway">Reading passed on</Hud></Label>}
      {/* 3. The cloud */}
      {since >= middle && <Beam from={gateway} to={[cloud[0], cloud[1] - 6.6 * scale, cloud[2]]} bend={1.5} reached={smooth((since - middle) / (steps.cloud - middle))} strength={1 - done * 0.65} time={since} radius={0.2} />}
      <CloudCore at={cloud} scale={scale} time={since} checking={checking} strength={smooth((since - steps.sent + 0.7) / 0.9)} done={done} />
      {since >= steps.cloud && <Label position={[cloud[0], cloud[1] + 12.5 * scale, cloud[2]]}><Hud colour={done ? tone : FLOW.core} step="Cloud, simulated" share={checking}>{done ? 'Count updated' : 'Checking the reading'}</Hud></Label>}
      {/* 4. The count, and 5. the app */}
      {counted > -0.2 && down > 4 && <mesh position={[centre.x * 0.5 + cloud[0] * 0.5, down / 2 + 1.2, centre.z * 0.5 + cloud[2] * 0.5]} material={shower.material} renderOrder={5}><cylinderGeometry args={[2.4 * scale, 11 * scale, down, 40, 1, true]} /></mesh>}
      <CountSweep outline={outline} since={counted} colour={tone} />
      {counted > 0 && <Beam from={cloud} to={app} bend={5} reached={smooth(counted / 0.7)} strength={1 - smooth((counted - 3.6) / 1)} time={since} radius={0.24} colour={tone} light="#ffffff" />}
      {counted > 0 && counted < 4.6 && <Label position={[centre.x, 6.5, centre.z]}><Hud colour={tone} step={name}><span style={{ fontSize: 22, color: tone }}>{free}</span> free, sent to the app</Hud></Label>}
    </group>
  )
}

/** A broken outline around an area whose sensors stopped. It flickers slowly, unlike any other effect. */
export function LostSignal({ outline }: { outline: GroundPoint[] }) {
  const geometry = useMemo(() => {
    const mesh = new GroundMesh()
    const points = evenPoints([...outline, outline[0]!], 1.6)
    for (let i = 0; i + 2 < points.length; i += 4) mesh.ribbon([points[i]!, points[i + 1]!, points[i + 2]!], 0.9, 1.3, false)
    return mesh.build()
  }, [outline])
  useEffect(() => () => geometry.dispose(), [geometry])
  const material = useRef<THREE.MeshBasicMaterial>(null)
  useFrame(({ clock }) => { if (material.current) material.current.opacity = Math.sin(clock.elapsedTime * 2.2) > -0.35 ? 0.95 : 0.25 })
  return <mesh geometry={geometry} renderOrder={4}><meshBasicMaterial ref={material} color={FLOW.lost} transparent /></mesh>
}
