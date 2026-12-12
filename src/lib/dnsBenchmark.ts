import { median } from './metrics.ts'

export type DnsTarget = {
  id: string
  name: string
  provider: string
  ip: string
  endpoint: string
  region: string
  headers?: Record<string, string>
}

export type DnsPingResult = DnsTarget & {
  latencyMs: number | null
  status: 'ultra-fast' | 'good' | 'slow' | 'unreachable'
  timestamp: string
}

export const DNS_SERVERS: DnsTarget[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare DNS',
    provider: 'Cloudflare',
    ip: '1.1.1.1',
    endpoint: 'https://cloudflare-dns.com/dns-query?name=example.com&type=A',
    region: 'Anycast Global',
    headers: { Accept: 'application/dns-json' },
  },
  {
    id: 'google',
    name: 'Google Public DNS',
    provider: 'Google',
    ip: '8.8.8.8',
    endpoint: 'https://dns.google/resolve?name=example.com',
    region: 'Anycast Global',
  },
]

type DnsJsonResponse = {
  Status?: number
  Answer?: unknown[]
}

async function query(target: DnsTarget, timeoutMs: number): Promise<number> {
  const start = performance.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const response = await fetch(target.endpoint, {
      method: 'GET',
      mode: 'cors',
      cache: 'no-store',
      headers: target.headers,
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`DoH request failed (${response.status})`)

    const payload = (await response.json()) as DnsJsonResponse
    if (payload.Status !== 0)
      throw new Error(`DNS response status ${payload.Status ?? 'unknown'}`)
    return performance.now() - start
  } finally {
    clearTimeout(timer)
  }
}

export const DNS_SAMPLES = 4

/**
 * One untimed warm-up query so connection setup (DNS, TCP, TLS) is excluded,
 * then the median of several timed queries.
 */
async function pingTarget(
  target: DnsTarget,
  timeoutMs = 5000,
): Promise<DnsPingResult> {
  try {
    await query(target, timeoutMs)
    const timings: number[] = []
    for (let i = 0; i < DNS_SAMPLES; i++)
      timings.push(await query(target, timeoutMs))
    const elapsed = Math.round(median(timings)!)

    let status: DnsPingResult['status'] = 'good'
    if (elapsed < 35) status = 'ultra-fast'
    else if (elapsed > 120) status = 'slow'

    return {
      ...target,
      latencyMs: elapsed,
      status,
      timestamp: new Date().toISOString(),
    }
  } catch {
    return {
      ...target,
      latencyMs: null,
      status: 'unreachable',
      timestamp: new Date().toISOString(),
    }
  }
}

export async function runDnsBenchmark(): Promise<DnsPingResult[]> {
  return Promise.all(DNS_SERVERS.map((server) => pingTarget(server)))
}
