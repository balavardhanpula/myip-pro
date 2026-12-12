import { anySignal, timeoutSignal } from './metrics.ts'

/** The eight 16-bit groups of an IPv6 address, or null if it is not valid. */
export function expandIpv6(ip: string): number[] | null {
  let text = ip.trim().toLowerCase().split('%')[0]
  // An embedded IPv4 tail, as in ::ffff:192.0.2.1, becomes two groups.
  const v4 = text.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/)
  if (v4) {
    const b = v4.slice(1).map(Number)
    if (b.some((n) => n > 255)) return null
    text =
      text.slice(0, -v4[0].length) +
      ((b[0] << 8) | b[1]).toString(16) +
      ':' +
      ((b[2] << 8) | b[3]).toString(16)
  }
  const halves = text.split('::')
  if (halves.length > 2) return null
  const part = (s: string) => (s ? s.split(':') : [])
  const left = part(halves[0])
  const right = halves.length === 2 ? part(halves[1]) : []
  const missing = 8 - left.length - right.length
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null
  const groups = [...left, ...Array(missing).fill('0'), ...right]
  if (groups.some((g) => !/^[0-9a-f]{1,4}$/.test(g))) return null
  return groups.map((g) => parseInt(g, 16))
}

/**
 * True when the interface half of the address is built from the device's
 * hardware (MAC) address, which lets sites recognise the device on any
 * network. Modern systems use random "privacy" addresses instead.
 */
export function isEui64(ip: string) {
  const g = expandIpv6(ip)
  return Boolean(g && (g[5] & 0xff) === 0xff && g[6] >> 8 === 0xfe)
}

/** Transition tunnels that carry IPv6 over IPv4, usually slower. */
export function tunnelType(ip: string): '6to4' | 'Teredo' | null {
  const g = expandIpv6(ip)
  if (!g) return null
  if (g[0] === 0x2002) return '6to4'
  if (g[0] === 0x2001 && g[1] === 0) return 'Teredo'
  return null
}

/** Reverse DNS name for an address: 4.3.2.1.in-addr.arpa or nibbles.ip6.arpa. */
export function ptrName(ip: string): string | null {
  if (ip.includes(':')) {
    const g = expandIpv6(ip)
    if (!g) return null
    const nibbles = g
      .map((n) => n.toString(16).padStart(4, '0'))
      .join('')
      .split('')
      .reverse()
    return nibbles.join('.') + '.ip6.arpa'
  }
  const parts = ip.split('.')
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || +p > 255))
    return null
  return parts.reverse().join('.') + '.in-addr.arpa'
}

export type Probe = { ok: boolean; ip: string | null; ms: number | null }

export type Ipv6Readiness = {
  ipv4: Probe
  ipv6: Probe
  /** Which family the browser used for a site that has both. */
  preferred: 'IPv6' | 'IPv4' | null
}

export type ReadinessCheck = {
  label: string
  passed: boolean | null
  detail: string
  points: number
}

/** IPv6 readiness out of 10, in the spirit of test-ipv6.com. */
export function ipv6Score(r: Ipv6Readiness) {
  const v6 = r.ipv6.ok
  const tunnel = r.ipv6.ip ? tunnelType(r.ipv6.ip) : null
  const slow =
    v6 && r.ipv4.ms != null && r.ipv6.ms != null
      ? r.ipv6.ms > r.ipv4.ms * 1.5 + 20
      : false
  const checks: ReadinessCheck[] = [
    {
      label: 'IPv6-only site',
      passed: v6,
      detail: v6
        ? 'Reached a site that has only an IPv6 address'
        : 'Could not reach a site that has only an IPv6 address',
      points: v6 ? 6 : 0,
    },
    {
      label: 'Dual-stack preference',
      passed: v6 ? r.preferred === 'IPv6' : null,
      detail: !v6
        ? 'Needs IPv6'
        : r.preferred === 'IPv6'
          ? 'Your browser chose IPv6 for a site that offers both'
          : r.preferred === 'IPv4'
            ? 'Your browser fell back to IPv4 for a site that offers both'
            : 'Could not tell which address type was used',
      points: v6 && r.preferred === 'IPv6' ? 2 : 0,
    },
    {
      label: 'Native IPv6',
      passed: v6 ? !tunnel : null,
      detail: !v6
        ? 'Needs IPv6'
        : tunnel
          ? 'Uses a ' + tunnel + ' tunnel over IPv4, which is often slow'
          : 'Not tunnelled over IPv4',
      points: v6 && !tunnel ? 1 : 0,
    },
    {
      label: 'IPv6 latency',
      passed: v6 ? !slow : null,
      detail: !v6
        ? 'Needs IPv6'
        : r.ipv6.ms == null
          ? 'Not measured'
          : r.ipv6.ms +
            ' ms over IPv6' +
            (r.ipv4.ms != null ? ' vs ' + r.ipv4.ms + ' ms over IPv4' : '') +
            (slow ? ', noticeably slower' : ''),
      points: v6 && !slow ? 1 : 0,
    },
  ]
  const score = checks.reduce((s, c) => s + c.points, 0)
  const summary = !v6
    ? r.ipv4.ok
      ? 'Your connection is IPv4 only. Most sites still work, but you cannot reach IPv6-only services. Ask your provider about IPv6, and check that it is turned on in your router.'
      : 'Neither test site answered. Check your connection and try again.'
    : score === 10
      ? 'Your connection is ready for IPv6.'
      : 'IPv6 works, with the issues listed below.'
  return { score, checks, summary }
}

async function probe(url: string, signal?: AbortSignal): Promise<Probe> {
  const get = async () => {
    const res = await fetch(url, {
      cache: 'no-store',
      signal: anySignal(
        [timeoutSignal(5000), signal].filter(Boolean) as AbortSignal[],
      ),
    })
    if (!res.ok) throw Error(String(res.status))
    return ((await res.json()) as { ip?: string }).ip ?? null
  }
  try {
    // The first request opens the connection. The second is timed.
    await get()
    const start = performance.now()
    const ip = await get()
    return { ok: true, ip, ms: Math.round(performance.now() - start) }
  } catch {
    return { ok: false, ip: null, ms: null }
  }
}

export async function testIpv6(signal?: AbortSignal): Promise<Ipv6Readiness> {
  const [ipv4, ipv6, dual] = await Promise.all([
    probe('https://api.ipify.org?format=json', signal),
    probe('https://api6.ipify.org?format=json', signal),
    probe('https://api64.ipify.org?format=json', signal),
  ])
  return {
    ipv4,
    ipv6,
    preferred: dual.ip ? (dual.ip.includes(':') ? 'IPv6' : 'IPv4') : null,
  }
}
