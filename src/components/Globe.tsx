import { useRef, useState } from 'react'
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
export function Globe({
  latitude,
  longitude,
}: {
  latitude: number | null
  longitude: number | null
}) {
  const [angle, rotate] = useState(0)
  const grab = useRef(0)
  const lat = latitude ?? 20,
    lon = longitude ?? 30
  const projection = geoOrthographic()
    .translate([200, 200])
    .scale(170)
    .rotate([-lon + angle, -lat])
  const path = geoPath(projection)
  const point = projection([lon, lat])
  const visible =
    latitude != null &&
    longitude != null &&
    point &&
    geoDistance([lon, lat], [lon - angle, lat]) < Math.PI / 2
  return (
    <svg
      className="planet"
      viewBox="0 0 400 400"
      tabIndex={0}
      role="group"
      aria-label="World globe. Drag or use arrow keys to rotate. Home to recenter."
      onPointerDown={(e) => {
        grab.current = e.clientX - angle
        e.currentTarget.setPointerCapture(e.pointerId)
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          rotate(e.clientX - grab.current)
      }}
      onDoubleClick={() => rotate(0)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
          rotate(angle + (e.key === 'ArrowLeft' ? -15 : 15))
        if (e.key === 'Home') rotate(0)
      }}
    >
      <defs>
        <radialGradient id="sea" cx=".35" cy=".24" r=".76">
          <stop stopColor="#154f6a" />
          <stop offset=".83" stopColor="#092436" />
          <stop offset="1" stopColor="#123e56" />
        </radialGradient>
        <linearGradient id="land" x2=".8" y2="1">
          <stop stopColor="#69e5fb" />
          <stop offset=".62" stopColor="#2295b9" />
          <stop offset="1" stopColor="#11506b" />
        </linearGradient>
        <pattern id="dots" width="4" height="4" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r=".85" fill="#042237" opacity=".48" />
        </pattern>
      </defs>
      {[185, 198].map((r) => (
        <circle
          key={r}
          cx="200"
          cy="200"
          r={r}
          stroke="#64daff"
          strokeOpacity=".22"
          fill="none"
          strokeDasharray={r === 198 ? '1 6' : 'none'}
        />
      ))}
      <circle cx="200" cy="200" r="170" fill="url(#sea)" stroke="#65dfff" />
      <path
        d={path(grid) ?? ''}
        fill="none"
        stroke="#8edafa"
        strokeWidth=".5"
        opacity=".24"
      />
      <path d={path(land) ?? ''} fill="url(#land)" />
      <path d={path(land) ?? ''} fill="url(#dots)" />
      <path
        d={path(borders) ?? ''}
        stroke="#042c44"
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
