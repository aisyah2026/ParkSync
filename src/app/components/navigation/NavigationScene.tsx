import type { NavigationSceneSource } from '../../../types/campusMap'
import { useElementSize } from '../../../hooks/useElementSize'

interface NavigationSceneProps {
  scene: NavigationSceneSource
  mode: 'driving' | 'walking'
}

const colours = {
  driving: { edge: 'var(--ps-royal)', core: '#4fc0ff', glow: 'var(--ps-route)', puck: 'var(--ps-royal)' },
  walking: { edge: 'var(--ps-rose-deep)', core: '#ff7f9d', glow: 'var(--ps-rose)', puck: 'var(--ps-rose-deep)' },
} as const

const pinArt = { destination: '/images/landing/pin-destination.webp', parking: '/images/landing/pin-parking.webp' } as const

/**
 * Forward view with the route painted on the ground. The picture and geometry
 * come from a `NavigationSceneSource`, so a live 3D view can take over later.
 */
export function NavigationScene({ scene, mode }: NavigationSceneProps) {
  const { ref, width, height } = useElementSize<HTMLDivElement>()
  const { image, marker } = scene
  const colour = colours[mode]

  // Crop like `object-fit: cover`, but keep the route in frame on narrow screens.
  const start = /M([\d.]+)/.exec(scene.arrow)
  const aspect = width && height ? width / height : 1.6
  const cropWidth = Math.min(image.width, image.height * aspect)
  const cropHeight = Math.min(image.height, image.width / aspect)
  const target = marker ? (marker.point.x + Number(start?.[1] ?? 0)) / 2 : Number(start?.[1] ?? image.width / 2)
  const left = Math.min(image.width - cropWidth, Math.max(0, (cropWidth >= image.width * 0.8 ? image.width / 2 : target) - cropWidth / 2))
  const top = (image.height - cropHeight) * 0.55

  return (
    <div ref={ref} className="absolute inset-0 overflow-hidden bg-powder">
      <svg key={image.src} viewBox={`${left} ${top} ${cropWidth} ${cropHeight}`} preserveAspectRatio="xMidYMid slice" className="ps-fade-in size-full" role="img" aria-label={image.alt}>
        <defs>
          <filter id="nav-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="14" /></filter>
          <linearGradient id="nav-far" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#eaf2fe" stopOpacity="0.95" />
            <stop offset="1" stopColor="#eaf2fe" stopOpacity="0" />
          </linearGradient>
        </defs>
        <image href={width && width < 768 ? image.src.replace('.webp', '-1400.webp') : image.src} width={image.width} height={image.height} />
        <rect width={image.width} height={image.height * 0.4} fill="url(#nav-far)" />
        <path d={scene.ribbon} fill={colour.glow} opacity="0.6" filter="url(#nav-glow)" />
        {scene.head && <path d={scene.head} fill={colour.edge} stroke={colour.edge} strokeWidth="10" strokeLinejoin="round" />}
        <path d={scene.ribbon} fill={colour.edge} />
        <path d={scene.core} fill={colour.core} />
        {scene.chevrons.map((path, index) => (
          <path key={path} d={path} fill="#fff" className="ps-chevron" style={{ animationDelay: `${index * 0.22}s` }} />
        ))}
        <path d={scene.halo} fill={colour.glow} className="ps-pulse-ring" opacity="0.5" />
        <path d={scene.puck} fill="#fff" />
        <path d={scene.disc} fill={colour.puck} />
        <path d={scene.arrow} fill="#fff" />
        {marker && (
          <>
            {mode === 'driving' && <path d={scene.end} fill="var(--ps-route)" className="ps-pulse-ring" opacity="0.6" />}
            <image
              href={pinArt[marker.kind]}
              width={marker.width}
              height={marker.width * 1.344}
              x={marker.point.x - marker.width * 0.472}
              y={marker.point.y - marker.width * 1.28}
              className="ps-pin"
              style={{ transformBox: 'fill-box' }}
            />
          </>
        )}
      </svg>
    </div>
  )
}
