export type Metrics = {
  samples: number[]
  down?: number
  up?: number
  completed?: boolean
  traces?: Partial<Record<'down' | 'up', number[]>>
  runId?: string
  mode?: 'Advanced' | 'Latency'
  downLatency?: number | null
  upLatency?: number | null
  capped?: boolean
}
export function stats(values: number[]) {
  if (!values.length) return { latency: null, jitter: null }
  const mean = (xs: number[]) =>
    Math.round(xs.reduce((a, b) => a + b, 0) / xs.length)
  return {
    latency: mean(values),
    jitter:
      values.length > 1
        ? mean(values.slice(1).map((v, i) => Math.abs(v - values[i])))
        : null,
  }
}
export function median(values: number[]) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const mid = sorted.length >> 1
  return sorted.length % 2
    ? sorted[mid]
    : Math.round((sorted[mid - 1] + sorted[mid]) / 2)
}
export function safeReport(metrics: Metrics) {
  const { latency, jitter } = stats(metrics.samples)
  return {
    latencyMs: latency,
    jitterMs: jitter,
    downloadMbps: metrics.down ?? null,
    uploadMbps: metrics.up ?? null,
    ...(metrics.mode ? { testMode: metrics.mode } : {}),
    ...(metrics.mode && !metrics.completed ? { partial: true } : {}),
    ...(metrics.mode === 'Advanced'
      ? {
          downloadLatencyMs: metrics.downLatency ?? null,
          uploadLatencyMs: metrics.upLatency ?? null,
        }
      : {}),
  }
}
export function throughput(bytes: number, ms: number) {
  return Math.round((bytes * 8) / Math.max(ms, 1) / 100) / 10
}
/** AbortSignal.any with a fallback for Safari before 17.4 and older browsers. */
export function anySignal(signals: AbortSignal[]): AbortSignal {
  const native = (
    AbortSignal as unknown as { any?: (s: AbortSignal[]) => AbortSignal }
  ).any
  if (typeof native === 'function') return native.call(AbortSignal, signals)
  const controller = new AbortController()
  const abort = (signal: AbortSignal) => {
    if (controller.signal.aborted) return
    controller.abort(signal.reason)
    for (const s of signals) s.removeEventListener('abort', onAbort)
  }
  function onAbort(this: AbortSignal) {
    abort(this)
  }
  for (const s of signals) {
    if (s.aborted) {
      abort(s)
      break
    }
    s.addEventListener('abort', onAbort)
  }
  return controller.signal
}
/** AbortSignal.timeout with a fallback. */
export function timeoutSignal(ms: number): AbortSignal {
  const native = (
    AbortSignal as unknown as { timeout?: (ms: number) => AbortSignal }
  ).timeout
  if (typeof native === 'function') return native.call(AbortSignal, ms)
  const controller = new AbortController()
  setTimeout(
    () => controller.abort(new DOMException('Timed out', 'TimeoutError')),
    ms,
  )
  return controller.signal
}
export function throwIfAborted(signal: AbortSignal) {
  if (signal.aborted)
    throw signal.reason ?? new DOMException('Aborted', 'AbortError')
}
/** Sleep that rejects as soon as the signal aborts. */
export function pause(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason)
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort)
      resolve()
    }, ms)
    function onAbort() {
      clearTimeout(timer)
      reject(signal.reason)
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
}
export function uniqueId() {
  try {
    if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    /* insecure context */
  }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
}
export async function measureLatency(signal: AbortSignal) {
  const start = performance.now()
  const response = await fetch('https://speed.cloudflare.com/__down?bytes=0', {
    cache: 'no-store',
    signal: anySignal([signal, timeoutSignal(15000)]),
  })
  if (!response.ok) throw Error('Measurement failed')
  const data = await response.arrayBuffer()
  if (data.byteLength !== 0) throw Error('Invalid payload')
  return Math.round(performance.now() - start)
}
/**
 * Warm the connection with one untimed request, then take `count` timed
 * samples. A cold first request includes DNS, TCP and TLS setup.
 */
export async function warmLatency(
  count: number,
  signal: AbortSignal,
  gap = 0,
): Promise<number[]> {
  await measureLatency(signal)
  const samples: number[] = []
  for (let i = 0; i < count; i++) {
    samples.push(await measureLatency(signal))
    if (gap && i < count - 1) await pause(gap, signal)
  }
  return samples
}
