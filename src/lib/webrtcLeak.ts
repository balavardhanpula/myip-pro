export type WebRtcResult = {
  supported: boolean
  leaking: boolean
  localIps: string[]
  publicIps: string[]
  candidatesCount: number
  statusMessage: string
}

export function isPrivateIp(ip: string): boolean {
  const v6 = ip.toLowerCase()
  if (v6.includes(':')) {
    return (
      v6 === '::1' ||
      /^f[cd][0-9a-f]{2}:/.test(v6) || // unique local fc00::/7
      /^fe[89ab][0-9a-f]:/.test(v6) // link-local fe80::/10
    )
  }
  const [a, b] = ip.split('.').map((n) => parseInt(n, 10))
  return (
    a === 10 ||
    a === 127 ||
    (a === 192 && b === 168) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 169 && b === 254) || // link-local
    (a === 100 && b >= 64 && b <= 127) // carrier-grade NAT, Tailscale
  )
}

/** First four hextets of an IPv6 address (the /64 network). */
function prefix64(ip: string) {
  const [head, tail = ''] = ip.toLowerCase().split('::')
  const left = head ? head.split(':') : []
  const right = tail ? tail.split(':') : []
  const parts = ip.includes('::')
    ? [...left, ...Array(8 - left.length - right.length).fill('0'), ...right]
    : left
  return parts
    .slice(0, 4)
    .map((p) => p.replace(/^0+(?=.)/, ''))
    .join(':')
}

/**
 * Public addresses that WebRTC exposed but websites did not see over HTTP.
 * This is the classic VPN leak. IPv6 is compared by /64 network because
 * browsers may expose a different temporary address from the same network.
 */
export function unexpectedPublicIps(
  publicIps: string[],
  seen: (string | null | undefined)[],
): string[] {
  const known = seen.filter((ip): ip is string => Boolean(ip))
  if (!known.length) return []
  return publicIps.filter((ip) =>
    ip.includes(':')
      ? !known.some((k) => k.includes(':') && prefix64(k) === prefix64(ip))
      : !known.includes(ip),
  )
}

export async function checkWebRtcLeaks(
  timeoutMs = 6000,
): Promise<WebRtcResult> {
  const windowObj = typeof window !== 'undefined' ? window : null
  if (!windowObj) {
    return {
      supported: false,
      leaking: false,
      localIps: [],
      publicIps: [],
      candidatesCount: 0,
      statusMessage: 'WebRTC not available in server context.',
    }
  }

  const RTCPeerConnection =
    windowObj.RTCPeerConnection ||
    (
      windowObj as unknown as {
        webkitRTCPeerConnection?: typeof window.RTCPeerConnection
      }
    ).webkitRTCPeerConnection

  if (!RTCPeerConnection) {
    return {
      supported: false,
      leaking: false,
      localIps: [],
      publicIps: [],
      candidatesCount: 0,
      statusMessage: 'WebRTC is disabled or not supported by your browser.',
    }
  }

  return new Promise((resolve) => {
    const localIpsSet = new Set<string>()
    const publicIpsSet = new Set<string>()
    let candidateCount = 0

    let pc: RTCPeerConnection | null = null
    let settled = false

    const timer = setTimeout(() => {
      cleanup()
      finish()
    }, timeoutMs)

    function cleanup() {
      if (pc) {
        try {
          pc.close()
        } catch {
          /* ignore */
        }
        pc = null
      }
    }

    function finish() {
      if (settled) return
      settled = true
      clearTimeout(timer)
      const localIps = Array.from(localIpsSet)
      const publicIps = Array.from(publicIpsSet)

      const isLeaking = localIps.length > 0

      let statusMessage = 'No WebRTC leak detected.'
      if (isLeaking) {
        statusMessage = `Detected ${localIps.length} local IP address${localIps.length > 1 ? 'es' : ''} exposed via WebRTC candidates.`
      } else if (candidateCount === 0) {
        statusMessage = 'WebRTC is blocked or no ICE candidates were returned.'
      }

      resolve({
        supported: true,
        leaking: isLeaking,
        localIps,
        publicIps,
        candidatesCount: candidateCount,
        statusMessage,
      })
    }

    try {
      pc = new RTCPeerConnection({
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
        ],
      })

      pc.createDataChannel('myip-pro-leak-test')

      pc.onicecandidate = (event) => {
        // A null candidate means gathering is complete.
        if (!event.candidate) {
          cleanup()
          finish()
          return
        }
        candidateCount++

        const fields = event.candidate.candidate.split(/\s+/)
        const related = fields.indexOf('raddr')
        const addresses = [
          event.candidate.address ?? fields[4],
          event.candidate.relatedAddress,
          related >= 0 ? fields[related + 1] : null,
        ]
        for (const ip of addresses) {
          if (
            !ip ||
            ip === '0.0.0.0' ||
            ip === '::' ||
            !(/^[0-9.]+$/.test(ip) || ip.includes(':'))
          )
            continue
          if (isPrivateIp(ip)) localIpsSet.add(ip)
          else publicIpsSet.add(ip)
        }
      }

      pc.createOffer()
        .then((offer) => pc?.setLocalDescription(offer))
        .catch(() => {
          cleanup()
          finish()
        })
    } catch {
      cleanup()
      finish()
    }
  })
}
