import { median } from './metrics.ts'

export type DnsTarget = {
  id: string
  name: string
  provider: string
  ip: string
  endpoint: string
  note: string
  headers?: Record<string, string>
}

export type DnsPingResult = DnsTarget & {
  latencyMs: number | null
  status: 'ultra-fast' | 'good' | 'slow' | 'failed' | 'timeout'
  timestamp: string
}

const JSON_ACCEPT = { Accept: 'application/dns-json' }

export const DNS_SERVERS: DnsTarget[] = [
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    provider: 'Cloudflare',
    ip: '1.1.1.1',
    endpoint: 'https://cloudflare-dns.com/dns-query?name=example.com&type=A',
    note: 'Privacy-focused, no filtering',
    headers: JSON_ACCEPT,
  },
  {
    id: 'google',
    name: 'Google Public DNS',
    provider: 'Google',
    ip: '8.8.8.8',
    endpoint: 'https://dns.google/resolve?name=example.com&type=A',
    note: 'No filtering',
  },
  {
    id: 'quad9',
    name: 'Quad9',
    provider: 'Quad9',
    ip: '9.9.9.9',
    endpoint: 'https://dns.quad9.net:5053/dns-query?name=example.com&type=A',
    note: 'Blocks known malicious domains',
    headers: JSON_ACCEPT,
  },
  {
    id: 'adguard',
    name: 'AdGuard DNS',
    provider: 'AdGuard',
    ip: '94.140.14.14',
    endpoint: 'https://dns.adguard-dns.com/resolve?name=example.com&type=A',
    note: 'Blocks ads and trackers',
    headers: JSON_ACCEPT,
  },
]

type DnsJsonResponse = {
  Status?: number
  Answer?: unknown[]
}

class Timeout extends Error {}

async function query(target: DnsTarget, timeoutMs: number): Promise<number> {
  const start = performance.now()
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)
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
  } catch (error) {
    throw timedOut ? new Timeout() : error
  } finally {
    clearTimeout(timer)
  }
}

export const DNS_SAMPLES = 4

export function classify(ms: number): DnsPingResult['status'] {
  return ms < 35 ? 'ultra-fast' : ms > 120 ? 'slow' : 'good'
}

/**
 * One untimed warm-up query so connection setup (DNS, TCP, TLS) is excluded,
 * then the median of several timed queries.
 */
async function pingTarget(
  target: DnsTarget,
  timeoutMs = 5000,
): Promise<DnsPingResult> {
  const timestamp = new Date().toISOString()
  try {
    await query(target, timeoutMs)
    const timings: number[] = []
    for (let i = 0; i < DNS_SAMPLES; i++)
      timings.push(await query(target, timeoutMs))
    const elapsed = Math.round(median(timings)!)
    return {
      ...target,
      latencyMs: elapsed,
      status: classify(elapsed),
      timestamp,
    }
  } catch (error) {
    return {
      ...target,
      latencyMs: null,
      status: error instanceof Timeout ? 'timeout' : 'failed',
      timestamp,
    }
  }
}

export async function runDnsBenchmark(): Promise<DnsPingResult[]> {
  return Promise.all(DNS_SERVERS.map((server) => pingTarget(server)))
}

/** Id of the fastest resolver that answered, if any. */
export function fastest(results: DnsPingResult[]) {
  const ok = results.filter((r) => r.latencyMs != null)
  if (!ok.length) return null
  return ok.reduce((a, b) => (b.latencyMs! < a.latencyMs! ? b : a)).id
}
