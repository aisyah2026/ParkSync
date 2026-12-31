import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { geoLandmarks, geoParking, geoNetwork, geoMetadata, verificationSummary } from './geographicSelectors'
import { validateGeography, pointInPolygon } from './validation'
import { CAMPUS_ORIGIN } from './coordinateTransforms'
import type { VerificationClass } from './networkTypes'

/**
 * Geographical preview (Phase 7A §8): a developer-oriented inspection view
 * of the new geographical foundation, deliberately separate from the
 * approved public-facing design. Dev-only — not linked from the public
 * navigation and stripped from production builds. Uses the Soft Cloud
 * palette tokens for consistency but with technical styling.
 *
 * Rendered in local metres around CAMPUS_ORIGIN with an SVG viewport, north
 * arrow, scale bar, landmark labels and per-layer visibility controls, with
 * verified vs approximate features drawn distinctly.
 */

const verificationColor: Record<VerificationClass, string> = {
  A: '#1d7a4d', // verified — green
  B: '#b97d10', // estimated — amber
  C: '#b04a17', // illustrative — orange-red
}

const verificationLabel: Record<VerificationClass, string> = {
  A: 'Verified (OSM-mapped)',
  B: 'Estimated from references',
  C: 'Illustrative placement — needs confirmation',
}

/** Fit the campus extent into a viewport with padding. */
function useViewBox(focusId: string | null) {
  return useMemo(() => {
    const focused = focusId ? geoLandmarks.find((l) => l.id === focusId) : undefined
    if (focused) {
      // 300 m window around the focused landmark (7A.1 §11 close-ups).
      return { minX: focused.local.x - 150, minY: focused.local.y - 150, width: 300, height: 300 }
    }
    const xs = geoNetwork.nodes.map((n) => n.local.x)
    const ys = geoNetwork.nodes.map((n) => n.local.y)
    for (const l of geoLandmarks) { xs.push(l.local.x); ys.push(l.local.y) }
    const minX = Math.min(...xs) - 150
    const maxX = Math.max(...xs) + 150
    const minY = Math.min(...ys) - 150
    const maxY = Math.max(...ys) + 150
    return { minX, minY, width: maxX - minX, height: maxY - minY }
  }, [focusId])
}

const layerKeys = ['roads', 'paths', 'landmarks', 'footprints', 'sites', 'parking', 'boundaries'] as const
type LayerKey = (typeof layerKeys)[number]

const layerLabels: Record<LayerKey, string> = {
  roads: 'Vehicle roads',
  paths: 'Pedestrian paths',
  landmarks: 'Nine landmarks',
  footprints: 'Building footprints (OSM)',
  parking: 'Thirteen parking facilities',
  sites: 'Institutional site boundaries (never buildings)',
  boundaries: 'Parking boundaries (OSM)',
}

export function GeographyPreview() {
  const focusId = new URLSearchParams(window.location.search).get('landmark')
  const viewBox = useViewBox(focusId)
  const [visible, setVisible] = useState<Record<LayerKey, boolean>>({
    roads: true, paths: true, landmarks: true, footprints: true, sites: true, parking: true, boundaries: true,
  })
  const [hover, setHover] = useState<string | null>(null)
  const validation = useMemo(() => validateGeography(), [])
  const counts = useMemo(() => verificationSummary(), [])
  if (!import.meta.env.DEV) return null

  const roadEdges = geoNetwork.edges.filter((e) => e.category === 'primary-road' || e.category === 'secondary-road' || e.category === 'service-road')
  const pathEdges = geoNetwork.edges.filter((e) => e.category === 'pedestrian-path' || e.category === 'footway' || e.category === 'stairs')

  return (
    <main className="min-h-dvh bg-[#eef3fb] px-6 py-6 font-body text-navy">
      <div className="mx-auto flex max-w-[110rem] flex-col gap-4">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-rose">Dev only — geographical preview (stripped from production)</p>
            <h1 className="font-heading text-2xl font-extrabold tracking-tight">Phase 7A — campus geography</h1>
            <p className="text-sm text-ink">Origin: {CAMPUS_ORIGIN.name} · Local metres (x east, y north) · {geoNetwork.nodes.length} network nodes, {geoNetwork.edges.length} edges</p>
          </div>
          <div className="flex items-center gap-4 text-sm font-semibold">
            <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-sm" style={{ background: verificationColor.A }} /> Verified ({counts.A})</span>
            <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-sm" style={{ background: verificationColor.B }} /> Estimated ({counts.B})</span>
            <span className="flex items-center gap-1.5"><span className="inline-block size-3 rounded-sm" style={{ background: verificationColor.C }} /> Illustrative ({counts.C})</span>
          </div>
          <Link to="/app" className="rounded-full bg-white px-4 py-2 text-sm font-bold shadow hover:shadow-float">Back to the app</Link>
        </header>

        <div className="flex flex-wrap gap-4">
          <div className="flex flex-col gap-2">
            {(layerKeys).map((key) => (
              <label key={key} className="flex min-h-9 items-center gap-2.5 rounded-2xl bg-white px-3 text-sm font-semibold shadow-soft">
                <input type="checkbox" checked={visible[key]} onChange={() => setVisible((v) => ({ ...v, [key]: !v[key] }))} className="size-4 accent-[var(--ps-royal)]" />
                {layerLabels[key]}
              </label>
            ))}
            <div className="rounded-2xl bg-white p-3 text-xs leading-relaxed text-ink shadow-soft">
              <p className="font-bold">Data attribution</p>
              <p className="mt-1">{geoMetadata.attributionNotice}</p>
              <p className="mt-1 font-bold">Validation</p>
              <p className="mt-1">{validation.ok ? 'All checks pass' : `${validation.issues.filter((i) => i.severity === 'error').length} errors`} · {validation.summary.approximateFeatures.length} approximate features listed honestly</p>
            </div>
          </div>

          <div className="relative min-w-0 flex-1 rounded-card bg-white p-2 shadow-soft">
            <svg viewBox={`${viewBox.minX} ${viewBox.minY} ${viewBox.width} ${viewBox.height}`} className="block h-[78dvh] w-full" role="img" aria-label="Geographical campus preview: roads, paths, landmarks and parking">
              {/* Vehicle roads */}
              {visible.roads && roadEdges.map((edge) => (
                <polyline
                  key={edge.id}
                  points={edge.geometry.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="none"
                  stroke={edge.category === 'primary-road' ? '#5b78b0' : edge.category === 'secondary-road' ? '#7d95c4' : '#a9bcdc'}
                  strokeWidth={edge.category === 'primary-road' ? 8 : edge.category === 'secondary-road' ? 5 : 3}
                  strokeLinecap="round"
                />
              ))}
              {/* Pedestrian paths */}
              {visible.paths && pathEdges.map((edge) => (
                <polyline key={edge.id} points={edge.geometry.map((p) => `${p.x},${p.y}`).join(' ')} fill="none" stroke="#c9b98a" strokeWidth={1.6} strokeLinecap="round" opacity={0.8} />
              ))}
              {/* Institutional site boundaries (7A.2): drawn as ground outlines, never extruded */}
              {visible.sites && geoLandmarks.map((l) => l.siteBoundary && (
                <polygon
                  key={'site-' + l.id}
                  points={l.siteBoundary.map((p) => p.x + ',' + p.y).join(' ')}
                  fill='#e2ecd9'
                  stroke='#8aa556'
                  strokeWidth={3}
                  strokeDasharray='14 8'
                />
              ))}
              {/* Building footprints */}
              {visible.footprints && geoLandmarks.map((l) => l.footprint && (
                <polygon
                  key={`fp-${l.id}`}
                  points={l.footprint.map((p) => `${p.x},${p.y}`).join(' ')}
                  fill="#d7e3f6"
                  stroke="#7d95c4"
                  strokeWidth={2}
                />
              ))}
              {/* Parking boundaries */}
              {visible.boundaries && geoParking.map((p) => p.boundary && (
                <polygon key={`pb-${p.id}`} points={p.boundary.map((pt) => `${pt.x},${pt.y}`).join(' ')} fill="#cfe6d8" stroke={verificationColor[p.verification]} strokeWidth={2} />
              ))}
              {/* Parking facility points */}
              {visible.parking && geoParking.map((p) => (
                <g key={`pk-${p.id}`} onMouseEnter={() => setHover(`parking:${p.id}`)} onMouseLeave={() => setHover(null)}>
                  <rect x={p.local.x - 8} y={p.local.y - 6} width={16} height={12} rx={2} fill={verificationColor[p.verification]} stroke="#fff" strokeWidth={1.5} />
                </g>
              ))}
              {/* Landmarks */}
              {visible.landmarks && geoLandmarks.map((l) => (
                <g key={`lm-${l.id}`} onMouseEnter={() => setHover(`landmark:${l.id}`)} onMouseLeave={() => setHover(null)}>
                  <circle cx={l.local.x} cy={l.local.y} r={l.priority === 'primary' ? 14 : 10} fill={l.footprint ? verificationColor.A : verificationColor[l.verification]} stroke="#fff" strokeWidth={2.5} />
                  <text x={l.local.x} y={l.local.y - (l.priority === 'primary' ? 22 : 18)} textAnchor="middle" fontSize={16} fontWeight={700} fill="#22345c">{l.shortName}</text>
                </g>
              ))}
            </svg>

            {/* North arrow */}
            <div className="absolute top-3 right-3 flex flex-col items-center rounded-2xl bg-white px-3 py-2 shadow-soft">
              <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true"><polygon points="13,2 19,22 13,17 7,22" fill="#22345c" /><text x="13" y="29" textAnchor="middle" fontSize="10" fontWeight="800" fill="#22345c">N</text></svg>
              <span className="mt-1 text-[0.7rem] font-bold">North up</span>
            </div>
            {/* Scale bar: 200 m */}
            <div className="absolute bottom-3 left-3 rounded-2xl bg-white px-3 py-2 shadow-soft">
              <div className="flex items-end gap-1.5">
                <svg width="140" height="10" viewBox="0 0 140 10" aria-hidden="true">
                  <rect x="0" y="3" width="70" height="4" fill="#22345c" />
                  <rect x="70" y="3" width="70" height="4" fill="#9db3d8" />
                </svg>
                <span className="text-xs font-bold">200 m</span>
              </div>
              <p className="mt-0.5 text-[0.7rem] text-ink">Local metres · {geoMetadata.coordinateSystem.method.split('(')[0]}</p>
            </div>
            {/* Hover readout */}
            {hover && (
              <div className="absolute bottom-3 right-3 max-w-72 rounded-2xl bg-white p-3 text-xs leading-snug shadow-soft">
                {hover.startsWith('landmark:') && (() => {
                  const l = geoLandmarks.find((x) => x.id === hover.split(':')[1])!
                  return (
                    <>
                      <p className="font-bold">{l.name} <span className="text-ink">({l.id})</span></p>
                      <p>{l.lat.toFixed(6)}, {l.lon.toFixed(6)}</p>
                      <p style={{ color: verificationColor[l.verification] }}>{verificationLabel[l.verification]}</p>
                      {l.notes && <p className="mt-1 text-ink">{l.notes}</p>}
                    </>
                  )
                })()}
                {hover.startsWith('parking:') && (() => {
                  const p = geoParking.find((x) => x.id === hover.split(':')[1])!
                  return (
                    <>
                      <p className="font-bold">{p.name} <span className="text-ink">({p.id})</span></p>
                      <p>{p.lat.toFixed(6)}, {p.lon.toFixed(6)}</p>
                      <p>{p.parkingType} · {p.landmark}</p>
                      <p style={{ color: verificationColor[p.verification] }}>{verificationLabel[p.verification]}</p>
                      {p.notes && <p className="mt-1 text-ink">{p.notes}</p>}
                    </>
                  )
                })()}
              </div>
            )}
          </div>
        </div>

        {/* Verification tables (§9 output) */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="overflow-x-auto rounded-card bg-white p-4 shadow-soft">
            <h2 className="font-heading text-lg font-extrabold">Landmarks</h2>
            <table className="mt-2 w-full text-left text-xs">
              <thead><tr className="text-ink"><th className="pr-2">ID</th><th className="pr-2">Source</th><th className="pr-2">Lat, Lon</th><th>Class</th></tr></thead>
              <tbody>
                {geoLandmarks.map((l) => (
                  <tr key={l.id} className="border-t border-line">
                    <td className="py-1 pr-2 font-bold">{l.id}</td>
                    <td className="py-1 pr-2">{l.source.name}</td>
                    <td className="py-1 pr-2 tabular-nums">{l.lat.toFixed(5)}, {l.lon.toFixed(5)}</td>
                    <td className="py-1 font-bold" style={{ color: verificationColor[l.verification] }}>{l.verification}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="overflow-x-auto rounded-card bg-white p-4 shadow-soft">
            <h2 className="font-heading text-lg font-extrabold">Parking facilities</h2>
            <table className="mt-2 w-full text-left text-xs">
              <thead><tr className="text-ink"><th className="pr-2">ID</th><th className="pr-2">Landmark</th><th className="pr-2">Distance</th><th>Class</th></tr></thead>
              <tbody>
                {geoParking.map((p) => {
                  const l = geoLandmarks.find((x) => x.id === p.landmark)
                  const d = l ? Math.round(Math.hypot(p.local.x - l.local.x, p.local.y - l.local.y)) : null
                  return (
                    <tr key={p.id} className="border-t border-line">
                      <td className="py-1 pr-2 font-bold">{p.id}</td>
                      <td className="py-1 pr-2">{p.landmark}</td>
                      <td className="py-1 pr-2 tabular-nums">{d !== null ? `${d} m` : '—'}</td>
                      <td className="py-1 font-bold" style={{ color: verificationColor[p.verification] }}>{p.verification}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        {validation.issues.length > 0 && (
          <section className="rounded-card bg-white p-4 shadow-soft">
            <h2 className="font-heading text-lg font-extrabold">Validation issues</h2>
            <ul className="mt-2 space-y-1 text-xs">
              {validation.issues.map((issue, i) => (
                <li key={i}><span className={issue.severity === 'error' ? 'font-bold text-rose-deep' : 'font-bold text-[#b97d10]'}>{issue.severity}:</span> {issue.subject} — {issue.message}</li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  )
}

void pointInPolygon
