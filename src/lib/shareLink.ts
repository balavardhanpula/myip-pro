import { stats, type Metrics } from './metrics.ts'

/**
 * Results shared in the URL fragment (#r=…). Browsers never send the
 * fragment to the server, so nothing is stored or logged. Only
 * measurements are included, never addresses or device details.
 */
export type SharedResult = {
  down: number
  up: number
  latency: number
  jitter: number
  downLatency: number | null
  upLatency: number | null
  at: Date
}

const MAX = 100000

function toBase64Url(text: string) {
  const bytes = new TextEncoder().encode(text)
  let binary = ''
  for (const b of bytes) binary += String.fromCharCode(b)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(text: string) {
  const base = text.replace(/-/g, '+').replace(/_/g, '/')
  const binary = atob(base + '='.repeat((4 - (base.length % 4)) % 4))
  return new TextDecoder().decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0)),
  )
}

/** The fragment for a completed full test, or null if it cannot be shared. */
export function shareFragment(m: Metrics, at = new Date()): string | null {
  const { latency, jitter } = stats(m.samples)
  if (m.down == null || m.up == null || latency == null || jitter == null)
    return null
  const data = [
    1, // format version
    m.down,
    m.up,
    latency,
    jitter,
    m.downLatency ?? null,
    m.upLatency ?? null,
    Math.floor(at.getTime() / 1000),
  ]
  return '#r=' + toBase64Url(JSON.stringify(data))
}

const num = (v: unknown, nullable = false): v is number | null =>
  (nullable && v === null) ||
  (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= MAX)

export function readFragment(hash: string): SharedResult | null {
  const match = /(?:^#|&)r=([A-Za-z0-9_-]{4,400})/.exec(hash)
  if (!match) return null
  try {
    const data = JSON.parse(fromBase64Url(match[1])) as unknown[]
    if (!Array.isArray(data) || data[0] !== 1 || data.length !== 8) return null
    const [, down, up, latency, jitter, dl, ul, t] = data
    if (
      !num(down) ||
      !num(up) ||
      !num(latency) ||
      !num(jitter) ||
      !num(dl, true) ||
      !num(ul, true) ||
      typeof t !== 'number' ||
      !Number.isFinite(t)
    )
      return null
    const at = new Date(t * 1000)
    if (Number.isNaN(at.getTime())) return null
    return {
      down: down!,
      up: up!,
      latency: latency!,
      jitter: jitter!,
      downLatency: dl,
      upLatency: ul,
      at,
    }
  } catch {
    return null
  }
}

/**
 * Metrics that reproduce a shared result, so the same scoring code runs.
 * Two samples half the jitter either side of the mean give back the exact
 * latency and jitter.
 */
export function sharedMetrics(s: SharedResult): Metrics {
  return {
    samples: [s.latency - s.jitter / 2, s.latency + s.jitter / 2],
    down: s.down,
    up: s.up,
    downLatency: s.downLatency,
    upLatency: s.upLatency,
    mode: 'Advanced',
    completed: true,
  }
}
