import { useEffect, useRef, useState } from 'react'
import { geoOrthographic, geoPath, geoGraticule10, geoDistance } from 'd3-geo'
import { feature, mesh } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import world from 'world-atlas/countries-110m.json'
const atlas = world as unknown as Topology<{
  land: import('topojson-specification').GeometryObject<{}>
  countries: import('topojson-specification').GeometryObject<{}>
}>
const land = feature(atlas, atlas.objects.land)
const borders = mesh(atlas, atlas.objects.countries, (a, b) => a !== b)
const grid = geoGraticule10()
const reduceMotion = () =>
  typeof matchMedia === 'function' &&
  matchMedia('(prefers-reduced-motion: reduce)').matches

export default function Globe({
  latitude,
  longitude,
}: {
  latitude: number | null
  longitude: number | null
}) {
  const located = latitude != null && longitude != null
  // Spin in to the location once it is known.
  const [angle, rotate] = useState(() => (located && !reduceMotion() ? 120 : 0))
  const grab = useRef(0)
  const frame = useRef(0)
  const pending = useRef<number | null>(null)
  useEffect(() => {
    if (!located || angle === 0) return
    const from = angle,
      start = performance.now()
    let id = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 1100)
      rotate(from * (1 - t) ** 3)
      if (t < 1) id = requestAnimationFrame(step)
    }
    id = requestAnimationFrame(step)
    return () => cancelAnimationFrame(id)
    // Runs once on mount.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])
  const lat = latitude ?? 20,
    lon = longitude ?? 30
  const projection = geoOrthographic()
    .translate([200, 200])
    .scale(170)
    .rotate([-lon + angle, -lat])
  const path = geoPath(projection)
  const point = projection([lon, lat])
  const visible =
    located &&
    point &&
    geoDistance([lon, lat], [lon - angle, lat]) < Math.PI / 2
  return (
    <svg
      className="planet"
      viewBox="0 0 400 400"
      tabIndex={0}
      role="img"
      aria-label={
        located
          ? 'Globe showing your approximate location. Use the arrow keys to rotate and Home to reset.'
          : 'Globe. Use the arrow keys to rotate and Home to reset.'
      }
      onPointerDown={(e) => {
        grab.current = e.clientX - angle
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        // Redraw at most once per frame while dragging.
        pending.current = e.clientX - grab.current
        if (frame.current) return
        frame.current = requestAnimationFrame(() => {
          frame.current = 0
          if (pending.current != null) rotate(pending.current)
        })
      }}
      onDoubleClick={() => rotate(0)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          rotate(angle + (e.key === 'ArrowLeft' ? -15 : 15))
        }
        if (e.key === 'Home') {
          e.preventDefault()
          rotate(0)
        }
      }}
    >
      <defs>
        <radialGradient id="sea" cx=".35" cy=".24" r=".76">
          <stop style={{ stopColor: 'var(--globe-sea-1)' }} />
          <stop offset=".83" style={{ stopColor: 'var(--globe-sea-2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--globe-sea-3)' }} />
        </radialGradient>
        <linearGradient id="land" x2=".8" y2="1">
          <stop style={{ stopColor: 'var(--globe-land-1)' }} />
          <stop offset=".62" style={{ stopColor: 'var(--globe-land-2)' }} />
          <stop offset="1" style={{ stopColor: 'var(--globe-land-3)' }} />
        </linearGradient>
        <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle
            cx="2"
            cy="2"
            r=".85"
            style={{ fill: 'var(--globe-dots)' }}
            opacity=".48"
          />
        </pattern>
      </defs>
      {[185, 198].map((r) => (
        <circle
          key={r}
          cx="200"
          cy="200"
          r={r}
          style={{ stroke: 'var(--globe-ring)' }}
          strokeOpacity=".3"
          fill="none"
          strokeDasharray={r === 198 ? '1 6' : 'none'}
        />
      ))}
      <circle
        cx="200"
        cy="200"
        r="170"
        fill="url(#sea)"
        style={{ stroke: 'var(--globe-ring)' }}
      />
      <path
        d={path(grid) ?? ''}
        fill="none"
        style={{ stroke: 'var(--globe-grid)' }}
        strokeWidth=".5"
        opacity=".3"
      />
      <path d={path(land) ?? ''} fill="url(#land)" />
      <path d={path(land) ?? ''} fill="url(#dots)" />
      <path
        d={path(borders) ?? ''}
        style={{ stroke: 'var(--globe-border)' }}
        strokeWidth=".6"
        opacity=".6"
        fill="none"
      />
      {visible && point && (
        <g transform={'translate(' + point.join(',') + ')'}>
          <circle r="18" fill="#40ffbc" opacity=".3" />
          <circle r="11" stroke="white" fill="none" />
          <circle r="6" fill="#37ffbb" stroke="#032e31" strokeWidth="2" />
        </g>
      )}
    </svg>
  )
}
