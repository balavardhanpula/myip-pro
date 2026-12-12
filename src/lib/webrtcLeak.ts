export type WebRtcResult = {
  supported: boolean
  leaking: boolean
  localIps: string[]
  publicIps: string[]
  candidatesCount: number
  statusMessage: string
}

function isPrivateIp(ip: string): boolean {
  if (/^(?:f[cd][0-9a-f]{2}:|fe[89ab][0-9a-f]:|127\.)/i.test(ip)) return true
  if (ip.startsWith('10.') || ip.startsWith('192.168.')) return true
  if (ip.startsWith('172.')) {
    const parts = ip.split('.')
    if (parts.length >= 2) {
      const secondPart = parseInt(parts[1], 10)
      if (secondPart >= 16 && secondPart <= 31) return true
    }
  }
  if (ip.toLowerCase().startsWith('fe80:')) return true
  if (ip === '127.0.0.1' || ip === '::1') return true
  return false
}

export async function checkWebRtcLeaks(
  timeoutMs = 4000,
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
        if (!event.candidate) return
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
