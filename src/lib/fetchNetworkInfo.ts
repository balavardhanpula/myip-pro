import type { WebRtcResult } from './webrtcLeak'
import { median, timeoutSignal, warmLatency } from './metrics.ts'

export type DeviceInfo = {
  userAgent: string
  browser: string
  os: string
  screen: string
  language: string
  languages: string
  platform: string
  timezone: string
  hardwareConcurrency?: number
  deviceMemory?: string
  touchSupport: boolean
}

export type NetworkInfo = {
  ipv4: string | null
  ipv6: string | null
  city: string | null
  region: string | null
  country: string | null
  countryCode: string | null
  flag: string | null
  isp: string | null
  org: string | null
  asn: string | null
  timezone: string | null
  latitude: number | null
  longitude: number | null
  /** Median of a few warm round trips to Cloudflare. */
  latencyMs: number | null
  latencySamples?: number[]
  /** Why the location lookup failed, when it did. */
  geoError?: string | null
  fetchedAt: string
  device: DeviceInfo
  webrtc?: WebRtcResult | null
  isProxyOrHosting?: boolean | null
}

export class NetworkFetchError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'NetworkFetchError'
  }
}

const TIMEOUT_MS = 7000

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) {
    throw new Error(`Request failed (${response.status})`)
  }
  return response.json() as Promise<T>
}

async function fetchWithTimeout<T>(
  url: string,
  timeoutMs = TIMEOUT_MS,
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)

  try {
    return await fetchJson<T>(url, controller.signal)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new NetworkFetchError(
        'Request timed out. Check your connection and try again.',
      )
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

function isIPv6(ip: string): boolean {
  return ip.includes(':')
}

function isIPv4(ip: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(ip)
}

type Ipv4Lookup = { ip: string; geo?: IpWhoResponse }

async function fetchIpv4(): Promise<Ipv4Lookup> {
  // Provider 1: ipify
  try {
    const data = await fetchWithTimeout<{ ip: string }>(
      'https://api.ipify.org?format=json',
      3500,
    )
    if (data.ip && isIPv4(data.ip)) return { ip: data.ip }
  } catch {
    /* try the fallbacks */
  }

  // Fallbacks in parallel. ipwho.is also returns location, reused below.
  try {
    return await Promise.any([
      fetchWithTimeout<IpWhoResponse>('https://ipwho.is/', 4000).then(
        (data) => {
          if (data.ip && isIPv4(data.ip)) return { ip: data.ip, geo: data }
          throw Error('No IPv4')
        },
      ),
      fetchWithTimeout<{ ip: string }>(
        'https://api64.ipify.org?format=json',
        4000,
      ).then((data) => {
        if (data.ip && isIPv4(data.ip)) return { ip: data.ip }
        throw Error('No IPv4')
      }),
    ])
  } catch {
    throw new NetworkFetchError('Could not detect your public IPv4 address.')
  }
}

async function fetchIpv6(): Promise<string | null> {
  try {
    const data = await fetchWithTimeout<{ ip: string }>(
      'https://api6.ipify.org?format=json',
      2500,
    )
    if (data.ip && isIPv6(data.ip)) return data.ip
    return null
  } catch {
    return null
  }
}

type IpWhoResponse = {
  success?: boolean
  message?: string
  ip?: string
  city?: string
  region?: string
  country?: string
  country_code?: string
  flag?: { emoji?: string }
  connection?: { isp?: string; org?: string; asn?: number; domain?: string }
  timezone?: { id?: string }
  latitude?: number
  longitude?: number
  isp?: string
  org?: string
  asn?: string | number
  borders?: string
  security?: { proxy?: boolean; hosting?: boolean; tor?: boolean }
}

type Geo = Partial<NetworkInfo> & { geoError?: string | null }

function parseGeo(data: IpWhoResponse): Geo {
  if (data.success === false) {
    return {
      geoError: data.message
        ? 'Location lookup failed: ' + data.message
        : 'Location lookup failed',
    }
  }

  const asnVal = data.connection?.asn ?? data.asn ?? null
  const formattedAsn = asnVal
    ? String(asnVal).startsWith('AS')
      ? String(asnVal)
      : `AS${asnVal}`
    : null
  const hasSecurityData = data.security != null
  const isProxyOrHosting = hasSecurityData
    ? Boolean(
        data.security?.proxy || data.security?.hosting || data.security?.tor,
      )
    : null

  return {
    city: data.city ?? null,
    region: data.region ?? null,
    country: data.country ?? null,
    countryCode: data.country_code ?? null,
    flag: data.flag?.emoji ?? null,
    isp: data.connection?.isp ?? data.isp ?? null,
    org: data.connection?.org ?? data.org ?? null,
    asn: formattedAsn,
    timezone: data.timezone?.id ?? null,
    latitude: data.latitude ?? null,
    longitude: data.longitude ?? null,
    isProxyOrHosting,
  }
}

async function fetchGeo(ip: string): Promise<Geo> {
  try {
    return parseGeo(
      await fetchWithTimeout<IpWhoResponse>(
        `https://ipwho.is/${encodeURIComponent(ip)}`,
      ),
    )
  } catch (error) {
    return {
      geoError:
        error instanceof NetworkFetchError
          ? 'Location lookup timed out'
          : 'Location service unavailable',
    }
  }
}

async function quickLatency(): Promise<number[]> {
  try {
    return await warmLatency(5, timeoutSignal(TIMEOUT_MS))
  } catch {
    return []
  }
}

export async function fetchNetworkInfo(
  device: DeviceInfo,
): Promise<NetworkInfo> {
  try {
    const [v4, ipv6] = await Promise.all([
      fetchIpv4().catch(() => null),
      fetchIpv6(),
    ])
    const ipv4 = v4?.ip ?? null

    const address = ipv4 ?? ipv6
    if (!address)
      throw new NetworkFetchError(
        typeof navigator !== 'undefined' && navigator.onLine === false
          ? 'You appear to be offline. Reconnect and retry.'
          : 'Could not reach the IP lookup services. Check your connection and retry.',
      )
    // Latency is measured after the address lookups so it does not compete
    // with them, and in parallel with the location lookup.
    const [geo, latencySamples] = await Promise.all([
      v4?.geo && address === ipv4 ? parseGeo(v4.geo) : fetchGeo(address),
      quickLatency(),
    ])

    return {
      ipv4,
      ipv6,
      city: geo.city ?? null,
      region: geo.region ?? null,
      country: geo.country ?? null,
      countryCode: geo.countryCode ?? null,
      flag: geo.flag ?? null,
      isp: geo.isp ?? null,
      org: geo.org ?? null,
      asn: geo.asn ?? null,
      timezone: geo.timezone ?? null,
      latitude: geo.latitude ?? null,
      longitude: geo.longitude ?? null,
      latencyMs: median(latencySamples),
      latencySamples,
      geoError: geo.geoError ?? null,
      fetchedAt: new Date().toISOString(),
      device,
      webrtc: null,
      isProxyOrHosting: geo.isProxyOrHosting ?? null,
    }
  } catch (error) {
    if (error instanceof NetworkFetchError) throw error
    throw new NetworkFetchError(
      error instanceof Error
        ? error.message
        : 'Something went wrong while fetching network info.',
    )
  }
}
