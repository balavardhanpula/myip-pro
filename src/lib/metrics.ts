export type Metrics = {
  samples: number[]
  down?: number
  up?: number
  completed?: boolean
  traces?: Partial<Record<'down' | 'up', number[]>>
  runId?: string
  mode?: 'Advanced' | 'Quick' | 'Latency'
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
export async function measure(
  kind: 'ping' | 'down' | 'up',
  signal: AbortSignal,
  progress?: (rate: number, fraction: number) => void,
) {
  const bytes = kind === 'ping' ? 0 : kind === 'down' ? 5000000 : 1000000
  const upload = kind === 'up'
  const url =
    'https://speed.cloudflare.com/' +
    (upload ? '__up' : '__down?bytes=' + bytes)
  const body = upload ? new Uint8Array(bytes) : undefined
  const start = performance.now()
  const response = await fetch(url, {
    method: upload ? 'POST' : 'GET',
    body,
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (!response.ok) throw Error('Measurement failed')
  if (kind === 'down' && response.body && progress) {
    const reader = response.body.getReader()
    let received = 0
    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      received += value.byteLength
      progress(
        throughput(received, performance.now() - start),
        received / bytes,
      )
    }
    if (received !== bytes) throw Error('Invalid payload')
    return throughput(bytes, performance.now() - start)
  }
  const data = await response.arrayBuffer()
  const elapsed = performance.now() - start
  if (!upload && data.byteLength !== bytes) throw Error('Invalid payload')
  return kind === 'ping' ? Math.round(elapsed) : throughput(bytes, elapsed)
}
