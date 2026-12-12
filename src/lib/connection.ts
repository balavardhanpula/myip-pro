import { anySignal, timeoutSignal } from './metrics.ts'
import { ptrName } from './ipv6.ts'

export type ConnectionFacts = {
  /** Cloudflare data centre code, such as FRA or BOM. */
  colo: string | null
  http: string | null
  tls: string | null
  /** Key exchange, such as X25519MLKEM768. */
  kex: string | null
  postQuantum: boolean | null
  warp: 'on' | 'plus' | 'off' | null
  gateway: boolean | null
  ip: string | null
}

export function parseTrace(text: string): ConnectionFacts {
  const map = new Map<string, string>()
  for (const line of text.split('\n')) {
    const at = line.indexOf('=')
    if (at > 0) map.set(line.slice(0, at).trim(), line.slice(at + 1).trim())
  }
  const http = map.get('http')
  const tls = map.get('tls')
  const kex = map.get('kex') ?? null
  const warp = map.get('warp')
  const gateway = map.get('gateway')
  return {
    colo: map.get('colo') ?? null,
    // "http/3" → "HTTP/3", "http/2" → "HTTP/2"
    http: http ? http.toUpperCase() : null,
    // "TLSv1.3" → "TLS 1.3"
    tls: tls && tls !== 'off' ? tls.replace(/^TLSv?/i, 'TLS ') : null,
    kex,
    postQuantum: kex ? /mlkem|kyber/i.test(kex) : null,
    warp: warp === 'on' || warp === 'plus' || warp === 'off' ? warp : null,
    gateway: gateway ? gateway === 'on' : null,
    ip: map.get('ip') ?? null,
  }
}

function within(ms: number, signal?: AbortSignal) {
  return anySignal([timeoutSignal(ms), signal].filter(Boolean) as AbortSignal[])
}

/** Connection details Cloudflare reports for this browser. */
export async function fetchConnection(
  signal?: AbortSignal,
): Promise<ConnectionFacts | null> {
  for (const url of [
    'https://speed.cloudflare.com/cdn-cgi/trace',
    'https://www.cloudflare.com/cdn-cgi/trace',
  ]) {
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        signal: within(5000, signal),
      })
      if (res.ok) return parseTrace(await res.text())
    } catch {
      /* try the next one */
    }
  }
  return null
}

export type Lookup<T> =
  | { state: 'ok'; value: T }
  | { state: 'none' }
  | { state: 'error' }

/** The routed network block that contains the address, from RIPEstat. */
export async function fetchPrefix(
  ip: string,
  signal?: AbortSignal,
): Promise<Lookup<{ prefix: string; asns: string[] }>> {
  try {
    const res = await fetch(
      'https://stat.ripe.net/data/network-info/data.json?sourceapp=ping-pro&resource=' +
        encodeURIComponent(ip),
      { signal: within(6000, signal) },
    )
    if (!res.ok) return { state: 'error' }
    const body = (await res.json()) as {
      data?: { prefix?: string | null; asns?: (string | number)[] }
    }
    const prefix = body.data?.prefix
    if (!prefix) return { state: 'none' }
    return {
      state: 'ok',
      value: {
        prefix,
        asns: (body.data?.asns ?? []).map((a) => 'AS' + a),
      },
    }
  } catch {
    return { state: 'error' }
  }
}

/** Reverse DNS hostname, looked up over DNS-over-HTTPS. */
export async function fetchReverseDns(
  ip: string,
  signal?: AbortSignal,
): Promise<Lookup<string>> {
  const name = ptrName(ip)
  if (!name) return { state: 'error' }
  try {
    const res = await fetch(
      'https://dns.google/resolve?type=PTR&name=' + encodeURIComponent(name),
      { signal: within(5000, signal) },
    )
    if (!res.ok) return { state: 'error' }
    const body = (await res.json()) as {
      Status?: number
      Answer?: { type: number; data: string }[]
    }
    // Status 3 is NXDOMAIN: the address has no reverse name.
    if (body.Status !== 0 && body.Status !== 3) return { state: 'error' }
    const host = body.Answer?.find((a) => a.type === 12)?.data
    return host
      ? { state: 'ok', value: host.replace(/\.$/, '') }
      : { state: 'none' }
  } catch {
    return { state: 'error' }
  }
}
