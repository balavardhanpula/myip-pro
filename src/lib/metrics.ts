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
export function safeReport(metrics: Metrics) {
  const { latency, jitter } = stats(metrics.samples)
  return {
    latencyMs: latency,
    jitterMs: jitter,
    downloadMbps: metrics.down ?? null,
    uploadMbps: metrics.up ?? null,
    ...(metrics.mode ? { testMode: metrics.mode } : {}),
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
export async function measureLatency(signal: AbortSignal) {
  const start = performance.now()
  const response = await fetch('https://speed.cloudflare.com/__down?bytes=0', {
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) throw Error('Measurement failed')
  const data = await response.arrayBuffer()
  if (data.byteLength !== 0) throw Error('Invalid payload')
  return Math.round(performance.now() - start)
}
