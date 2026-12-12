/**
 * Page addresses, titles and descriptions for each tool.
 * Used by the app at runtime and by the build to write one HTML file per
 * tool, so search engines see a separate page for each.
 * The brand lives here so a rename touches one place.
 */
export const BRAND = 'Ping Pro'
export const ORIGIN = 'https://ping.balavardhan.dev'
/** Earlier addresses of the app. Visits there move to ORIGIN. */
export const LEGACY_HOSTS = ['ip.balavardhan.dev']

/** The same page at ORIGIN when the app is opened at an old address. */
export function legacyRedirect(href: string): string | null {
  const url = new URL(href)
  if (!LEGACY_HOSTS.includes(url.hostname)) return null
  return ORIGIN + url.pathname + url.search + url.hash
}

export type RouteId =
  | 'overview'
  | 'speed'
  | 'webrtc'
  | 'dns'
  | 'ipv6'
  | 'cli'
  | 'history'

export type Route = {
  path: string
  title: string
  description: string
  /** Kept out of search results and the sitemap. */
  noindex?: boolean
}

export const ROUTES: Record<RouteId, Route> = {
  overview: {
    path: '/',
    title: "What's My IP Address? IP, Location, ISP & Speed Test · " + BRAND,
    description:
      'See your public IPv4 and IPv6 address, approximate location, ISP and ASN, then run a speed test, WebRTC leak test, VPN check and DNS benchmark. Free, no sign-up.',
  },
  speed: {
    path: '/speed/',
    title: 'Internet Speed Test with Bufferbloat & Responsiveness · ' + BRAND,
    description:
      'Measure download, upload, latency, jitter, bufferbloat and responsiveness (RPM) in your browser, with tips to fix a slow or laggy connection.',
  },
  webrtc: {
    path: '/webrtc-leak/',
    title: 'WebRTC Leak Test & VPN Check · ' + BRAND,
    description:
      'Check whether WebRTC exposes your local or real public IP address, and whether your connection shows signs of a VPN, proxy or Tor.',
  },
  dns: {
    path: '/dns/',
    title:
      'DNS Speed Test: Cloudflare vs Google vs Quad9 vs AdGuard · ' + BRAND,
    description:
      'Compare encrypted DNS-over-HTTPS response times from your browser and find the fastest public resolver for your connection.',
  },
  ipv6: {
    path: '/ipv6/',
    title: 'IPv6 Test: Is Your Connection IPv6 Ready? · ' + BRAND,
    description:
      'Test IPv4 and IPv6 connectivity, dual-stack preference and IPv6 latency, and get an IPv6 readiness score out of 10.',
  },
  cli: {
    path: '/commands/',
    title: 'Find Your Public IP from the Command Line · ' + BRAND,
    description:
      'Copy curl and PowerShell commands that print your public IPv4 and IPv6 address in a terminal.',
  },
  history: {
    path: '/history/',
    title: 'Test History · ' + BRAND,
    description:
      'Your saved speed tests, stored on this device only, with trends and comparisons.',
    noindex: true,
  },
}

export function routeFromPath(pathname: string): RouteId {
  const clean = pathname.replace(/\/index\.html$/, '/').replace(/\/?$/, '/')
  const hit = (Object.keys(ROUTES) as RouteId[]).find(
    (id) => ROUTES[id].path === clean,
  )
  return hit ?? 'overview'
}
