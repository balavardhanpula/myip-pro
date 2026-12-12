import { measureLatency, stats, throughput } from './metrics.ts'

type Direction = 'down' | 'up'
export const limits = {
  down: {
    duration: 12000,
    cap: 320_000_000,
    lanes: 4,
    initial: 1_000_000,
    maximum: 16_000_000,
  },
  up: {
    duration: 10000,
    cap: 80_000_000,
    lanes: 3,
    initial: 32_000,
    maximum: 4_000_000,
  },
}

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
  parent.throwIfAborted()
  const { duration, cap, lanes, initial, maximum } = limits[kind]
  const stop = new AbortController()
  const signal = AbortSignal.any([stop.signal, parent])
  const start = performance.now()
  const elapsed = () => performance.now() - start
  let reserved = 0,
    total = 0,
    finished = false
  const samples: Sample[] = [{ time: 0, bytes: 0 }]
  const timings: number[] = []
  async function transfer() {
    let size = initial
    while (!signal.aborted && reserved < cap && elapsed() < duration) {
      const bytes = Math.min(size, cap - reserved)
      reserved += bytes
      const then = performance.now()
      const response = await fetch(
        'https://speed.cloudflare.com/' +
          (kind === 'down' ? '__down?bytes=' + bytes : '__up'),
        {
          method: kind === 'down' ? 'GET' : 'POST',
          body: kind === 'up' ? new Uint8Array(bytes) : undefined,
          cache: 'no-store',
          signal,
        },
      )
      if (!response.ok) throw Error('Transfer failed')
      if (kind === 'down') {
        if (!response.body) throw Error('Streaming unavailable')
        const reader = response.body.getReader()
        let count = 0
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          count += value.byteLength
          if (count > bytes) throw Error('Unexpected response')
          total += value.byteLength
        }
        if (count !== bytes) throw Error('Incomplete transfer')
      } else {
        await response.arrayBuffer()
        // Only count acknowledged payloads, never bytes queued in browser buffers.
        total += bytes
      }
      size = nextSize(bytes, performance.now() - then, maximum)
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
  const deadline = setTimeout(() => {
    finished = true
    stop.abort()
  }, duration)
  try {
    try {
      await Promise.all(Array.from({ length: lanes }, transfer))
    } catch (error) {
      if (!finished) throw error
    }
    parent.throwIfAborted()
    const time = elapsed()
    if (!total) throw Error('No data transferred')
    samples.push({ time, bytes: total })
    // Integrate all intervals after ramp-up, including stalls. Very fast capped
    // tests may have too little data to exclude the first second.
    const warm = samples.find((s) => s.time >= 1000)
    const base = time >= 3000 && warm && warm.bytes < total ? warm : samples[0]
    const speed = throughput(total - base.bytes, time - base.time)
    const loaded = stats(timings).latency
    update(speed, 1, total, loaded)
    return { speed, loaded, bytes: total, capped: total === cap }
  } finally {
    stop.abort()
    clearInterval(ticker)
    clearInterval(probes)
    clearTimeout(deadline)
  }
}
