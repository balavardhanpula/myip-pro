import {
  anySignal,
  measureLatency,
  pause,
  stats,
  throughput,
  throwIfAborted,
} from './metrics.ts'

type Direction = 'down' | 'up'
export const limits = {
  down: {
    duration: 12000,
    cap: 320_000_000,
    lanes: 4,
    initial: 1_000_000,
    maximum: 50_000_000,
  },
  up: {
    duration: 10000,
    cap: 80_000_000,
    lanes: 3,
    initial: 32_000,
    maximum: 25_000_000,
  },
}
/** Failed requests tolerated per lane before that lane gives up. */
export const RETRIES = 2

export function nextSize(bytes: number, elapsed: number, maximum: number) {
  // Aim for about 700 ms per request. Bound growth on unusually fast samples.
  return Math.max(
    16000,
    Math.min(
      maximum,
      bytes * 4,
      Math.round((bytes * 700) / Math.max(1, elapsed)),
    ),
  )
}

export type Sample = { time: number; bytes: number }
export function rate(samples: Sample[], windowMs: number) {
  const last = samples[samples.length - 1]
  const first =
    samples.find((s) => s.time >= last.time - windowMs) ?? samples[0]
  return throughput(last.bytes - first.bytes, last.time - first.time)
}

/**
 * Average rate after ramp-up. Excludes the first second, or the first quarter
 * of very short (data-capped) runs, so TCP slow start is never averaged in.
 */
export function steadyRate(samples: Sample[]) {
  const last = samples[samples.length - 1]
  if (!last || !last.bytes) return 0
  const skip = Math.min(1000, last.time * 0.25)
  const warm = samples.find((s) => s.time >= skip && s.bytes > 0)
  const base =
    warm && warm.bytes < last.bytes && last.time - warm.time >= 200
      ? warm
      : samples[0]
  return throughput(last.bytes - base.bytes, last.time - base.time)
}

// Random, incompressible upload payload, grown on demand and reused.
let pool = new Uint8Array(0)
export function payload(bytes: number) {
  if (pool.length < bytes) {
    const next = new Uint8Array(bytes)
    next.set(pool)
    for (let i = pool.length; i < bytes; i += 65536)
      crypto.getRandomValues(next.subarray(i, Math.min(bytes, i + 65536)))
    pool = next
  }
  return pool.subarray(0, bytes)
}

export async function sustained(
  kind: Direction,
  parent: AbortSignal,
  update: (
    speed: number | null,
    progress: number,
    bytes: number,
    loaded: number | null,
  ) => void,
) {
  throwIfAborted(parent)
  const { duration, cap, lanes, initial, maximum } = limits[kind]
  const stop = new AbortController()
  const signal = anySignal([stop.signal, parent])
  const start = performance.now()
  const elapsed = () => performance.now() - start
  let reserved = 0,
    total = 0,
    failedLanes = 0
  const samples: Sample[] = [{ time: 0, bytes: 0 }]
  const timings: number[] = []
  async function request(bytes: number, got: { bytes: number }) {
    const response = await fetch(
      'https://speed.cloudflare.com/' +
        (kind === 'down' ? '__down?bytes=' + bytes : '__up'),
      {
        method: kind === 'down' ? 'GET' : 'POST',
        body: kind === 'up' ? payload(bytes) : undefined,
        cache: 'no-store',
        signal,
      },
    )
    if (!response.ok) throw Error('Transfer failed (' + response.status + ')')
    if (kind === 'down') {
      if (!response.body) throw Error('Streaming unavailable')
      const reader = response.body.getReader()
      let count = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const usable = Math.min(value.byteLength, bytes - count)
        count += value.byteLength
        total += usable
        got.bytes += usable
        if (count > bytes) throw Error('Unexpected response')
      }
      if (count !== bytes) throw Error('Incomplete transfer')
      return count
    }
    await response.arrayBuffer()
    // Only count acknowledged payloads, never bytes queued in browser buffers.
    total += bytes
    got.bytes = bytes
    return bytes
  }
  async function transfer() {
    let size = initial
    let failures = 0
    while (!signal.aborted && reserved < cap && elapsed() < duration) {
      const bytes = Math.min(size, cap - reserved)
      reserved += bytes
      const then = performance.now()
      const got = { bytes: 0 }
      try {
        await request(bytes, got)
        size = nextSize(bytes, performance.now() - then, maximum)
      } catch (error) {
        if (signal.aborted) return
        // Return the unused budget, then retry this lane a limited number of times.
        reserved -= bytes - got.bytes
        if (++failures > RETRIES) {
          failedLanes++
          if (failedLanes === lanes) throw error
          return
        }
        await pause(250 * failures, signal).catch(() => {})
      }
    }
  }
  async function probe() {
    try {
      const ms = await measureLatency(signal)
      if (!signal.aborted) timings.push(ms)
    } catch {
      /* A failed latency probe should not invalidate a transfer. */
    }
  }
  let probing = false
  const probes = setInterval(() => {
    if (probing) return
    probing = true
    void probe().finally(() => {
      probing = false
    })
  }, 550)
  const ticker = setInterval(() => {
    const time = elapsed()
    samples.push({ time, bytes: total })
    update(
      total ? rate(samples, 1800) : null,
      Math.min(1, Math.max(time / duration, total / cap)),
      total,
      stats(timings).latency,
    )
  }, 200)
  const deadline = setTimeout(() => stop.abort(), duration)
  try {
    await Promise.all(Array.from({ length: lanes }, transfer))
    throwIfAborted(parent)
    if (!total) throw Error('No data transferred')
    samples.push({ time: elapsed(), bytes: total })
    const speed = steadyRate(samples)
    const loaded = stats(timings).latency
    return { speed, loaded, bytes: total, capped: reserved >= cap }
  } finally {
    stop.abort()
    clearInterval(ticker)
    clearInterval(probes)
    clearTimeout(deadline)
  }
}
