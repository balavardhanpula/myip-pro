/**
 * Signs that traffic leaves through a VPN, proxy, Tor or a hosting network.
 * Everything runs locally on data the app already has. These are clues,
 * not proof: travel, corporate networks and mobile carriers can trip them.
 */

export type SignalStatus = 'ok' | 'flag' | 'info' | 'unknown'

export type Signal = {
  id: string
  label: string
  status: SignalStatus
  detail: string
}

export type VpnInput = {
  /** Time zone of the IP location, from the lookup service. */
  ipTimezone: string | null
  /** Time zone the browser reports. */
  browserTimezone: string | null
  countryCode: string | null
  /** Browser languages, such as ['en-IN', 'en']. */
  languages: string[]
  provider: string | null
  /** Lookup service flag, when it reports one. */
  flagged: boolean | null
  /** Public addresses WebRTC exposed that websites did not see. */
  webrtcMismatch: string[] | null
  warp: 'on' | 'plus' | 'off' | null
  reverseDns: string | null
  now?: Date
}

// Data centres, clouds and well-known VPN operators.
const HOSTING =
  /\b(amazon|aws|google cloud|google llc|microsoft|azure|digitalocean|linode|akamai|fastly|cloudflare|vultr|choopa|ovh|hetzner|contabo|leaseweb|m247|datacamp|cdn77|scaleway|oracle|alibaba|tencent|hostinger|hostwinds|ionos|psychz|quadranet|colocrossing|clouvider|zenlayer|packethub|tefincom|nordvpn|expressvpn|mullvad|proton|surfshark|private internet access|cyberghost|windscribe|ipvanish|hosting|data ?cent(er|re)|vpn|proxy|vps|server)/i

const HOST_NAME =
  /(^|[.-])(vpn|proxy|tor|exit|relay|anon|vps)([.-]|\d|$)|amazonaws|googleusercontent|linodeusercontent|digitalocean|vultrusercontent|hetzner|ovh|contabo|leaseweb|m247/i

/** Minutes ahead of UTC for a time zone at a moment, or null if unknown. */
export function utcOffset(timeZone: string, at: Date): number | null {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    }).formatToParts(at)
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value)
    const local = Date.UTC(
      get('year'),
      get('month') - 1,
      get('day'),
      get('hour'),
      get('minute'),
    )
    const utc = Math.floor(at.getTime() / 60000) * 60000
    return Math.round((local - utc) / 60000)
  } catch {
    return null
  }
}

function offsetText(minutes: number) {
  const sign = minutes < 0 ? '−' : '+'
  const m = Math.abs(minutes)
  return (
    'UTC' +
    sign +
    Math.floor(m / 60) +
    (m % 60 ? ':' + String(m % 60).padStart(2, '0') : '')
  )
}

export function vpnSignals(input: VpnInput): Signal[] {
  const now = input.now ?? new Date()
  const signals: Signal[] = []

  // Time zone: a VPN moves the IP location but not the device clock.
  const ipOffset = input.ipTimezone ? utcOffset(input.ipTimezone, now) : null
  const deviceOffset = input.browserTimezone
    ? utcOffset(input.browserTimezone, now)
    : null
  signals.push(
    ipOffset == null || deviceOffset == null
      ? {
          id: 'timezone',
          label: 'Time zone',
          status: 'unknown',
          detail: 'The IP location has no time zone to compare',
        }
      : ipOffset === deviceOffset
        ? {
            id: 'timezone',
            label: 'Time zone',
            status: 'ok',
            detail: 'Your device clock matches the IP location',
          }
        : {
            id: 'timezone',
            label: 'Time zone',
            status: 'flag',
            detail:
              'Device clock is ' +
              offsetText(deviceOffset) +
              ', the IP location is ' +
              offsetText(ipOffset),
          },
  )

  // Language: weak, since many people browse in another language.
  const regions = input.languages
    .map((l) => l.split('-')[1]?.toUpperCase())
    .filter((r): r is string => Boolean(r && r.length === 2))
  signals.push(
    !input.countryCode || !regions.length
      ? {
          id: 'language',
          label: 'Language region',
          status: 'unknown',
          detail: 'Your browser languages name no country',
        }
      : regions.includes(input.countryCode.toUpperCase())
        ? {
            id: 'language',
            label: 'Language region',
            status: 'ok',
            detail: 'A browser language matches the IP country',
          }
        : {
            id: 'language',
            label: 'Language region',
            status: 'info',
            detail:
              'Browser languages (' +
              input.languages.slice(0, 3).join(', ') +
              ') name a different country. This is common and only a weak clue.',
          },
  )

  // Network type: data centres rarely serve homes.
  const hosting = input.provider ? HOSTING.test(input.provider) : null
  signals.push(
    hosting == null && input.flagged == null
      ? {
          id: 'network',
          label: 'Network type',
          status: 'unknown',
          detail: 'Provider unknown',
        }
      : hosting || input.flagged
        ? {
            id: 'network',
            label: 'Network type',
            status: 'flag',
            detail:
              (input.provider ?? 'The provider') +
              ' looks like a hosting, cloud or VPN network',
          }
        : {
            id: 'network',
            label: 'Network type',
            status: 'ok',
            detail: 'Looks like a consumer or business provider',
          },
  )

  signals.push(
    input.webrtcMismatch == null
      ? {
          id: 'webrtc',
          label: 'WebRTC address',
          status: 'unknown',
          detail: 'WebRTC check unavailable',
        }
      : input.webrtcMismatch.length
        ? {
            id: 'webrtc',
            label: 'WebRTC address',
            status: 'flag',
            detail:
              'WebRTC shows a public address websites do not see, a sign of a VPN that does not cover WebRTC',
          }
        : {
            id: 'webrtc',
            label: 'WebRTC address',
            status: 'ok',
            detail: 'Matches the address websites see',
          },
  )

  signals.push(
    input.warp == null
      ? {
          id: 'warp',
          label: 'Cloudflare WARP',
          status: 'unknown',
          detail: 'Could not reach Cloudflare',
        }
      : input.warp === 'off'
        ? {
            id: 'warp',
            label: 'Cloudflare WARP',
            status: 'ok',
            detail: 'Off',
          }
        : {
            id: 'warp',
            label: 'Cloudflare WARP',
            status: 'flag',
            detail: input.warp === 'plus' ? 'On (WARP+)' : 'On',
          },
  )

  signals.push(
    input.reverseDns == null
      ? {
          id: 'rdns',
          label: 'Reverse DNS',
          status: 'unknown',
          detail: 'No hostname for this address',
        }
      : HOST_NAME.test(input.reverseDns)
        ? {
            id: 'rdns',
            label: 'Reverse DNS',
            status: 'flag',
            detail:
              input.reverseDns + ' suggests a server, VPN, proxy or Tor exit',
          }
        : {
            id: 'rdns',
            label: 'Reverse DNS',
            status: 'ok',
            detail: input.reverseDns,
          },
  )
  return signals
}

const WEIGHT: Record<string, number> = {
  timezone: 30,
  language: 10,
  network: 35,
  webrtc: 30,
  warp: 40,
  rdns: 25,
}

export type VpnVerdict = {
  /** 100 means every clue agrees with a direct connection. */
  consistency: number
  verdict: 'direct' | 'possible' | 'likely'
  title: string
  signals: Signal[]
}

export function vpnVerdict(signals: Signal[]): VpnVerdict {
  const lost = signals.reduce(
    (sum, s) =>
      sum +
      (s.status === 'flag'
        ? WEIGHT[s.id]
        : s.status === 'info'
          ? WEIGHT[s.id] / 2
          : 0),
    0,
  )
  const consistency = Math.max(0, 100 - lost)
  const strong = signals.some(
    (s) => s.status === 'flag' && ['network', 'warp', 'webrtc'].includes(s.id),
  )
  const verdict =
    strong || consistency < 60
      ? 'likely'
      : consistency < 90
        ? 'possible'
        : 'direct'
  const title = {
    likely: 'VPN, proxy or hosting network likely',
    possible: 'Possible VPN or proxy',
    direct: 'Looks like a direct connection',
  }[verdict]
  return { consistency, verdict, title, signals }
}
