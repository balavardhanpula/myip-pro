import type { WebRtcResult } from './webrtcLeak'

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
  latencyMs: number | null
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

async function fetchIpv4(): Promise<string> {
  // Provider 1: ipify
  try {
    const data = await fetchWithTimeout<{ ip: string }>(
      'https://api.ipify.org?format=json',
      3500,
    )
    if (data.ip && isIPv4(data.ip)) return data.ip
  } catch {
    /* try next */
  }

  // Provider 2: ipwho.is direct
  try {
    const data = await fetchWithTimeout<{ ip: string }>(
      'https://ipwho.is/',
      4000,
    )
    if (data.ip && isIPv4(data.ip)) return data.ip
  } catch {
    /* try next */
  }

  // Provider 3: api64 ipify
  const fallback = await fetchWithTimeout<{ ip: string }>(
    'https://api64.ipify.org?format=json',
  )
  if (fallback.ip && isIPv4(fallback.ip)) return fallback.ip

  throw new NetworkFetchError('Could not detect your public IPv4 address.')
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

async function fetchGeo(ip: string): Promise<Partial<NetworkInfo>> {
  try {
    const data = await fetchWithTimeout<IpWhoResponse>(
      `https://ipwho.is/${encodeURIComponent(ip)}`,
    )
    if (data.success === false) {
      return {}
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
  } catch {
    return {}
  }
}

async function measureLatency(): Promise<number | null> {
  try {
    const start = performance.now()
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
    try {
      const response = await fetch(
        'https://speed.cloudflare.com/__down?bytes=0',
        {
          method: 'GET',
          cache: 'no-store',
          signal: controller.signal,
        },
      )
      if (!response.ok) return null
      await response.arrayBuffer()
      return Math.round(performance.now() - start)
    } finally {
      clearTimeout(timer)
    }
  } catch {
    return null
  }
}

export async function fetchNetworkInfo(
  device: DeviceInfo,
): Promise<NetworkInfo> {
  try {
    const [ipv4, ipv6, latencyMs] = await Promise.all([
      fetchIpv4().catch(() => null),
      fetchIpv6(),
      measureLatency(),
    ])

    const address = ipv4 ?? ipv6
    if (!address)
      throw new NetworkFetchError(
        'Could not reach the IP lookup services. Check your connection and retry.',
      )
    const geo = await fetchGeo(address)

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
      timezone: geo.timezone ?? device.timezone,
      latitude: geo.latitude ?? null,
      longitude: geo.longitude ?? null,
      latencyMs,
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
