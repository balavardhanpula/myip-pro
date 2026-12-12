import { insights } from './insights.ts'
import type { Metrics } from './metrics.ts'
import { isEui64 } from './ipv6.ts'
import { unexpectedPublicIps, type WebRtcResult } from './webrtcLeak.ts'

/**
 * Responsiveness in round trips per minute, as in Apple's networkQuality
 * and the IETF responsiveness draft, from latency measured under load.
 * Higher is better.
 */
export function rpm(loaded: (number | null | undefined)[]) {
  const values = loaded.filter((v): v is number => v != null && v > 0)
  if (!values.length) return null
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.round(60000 / mean)
}

export function rpmLevel(value: number) {
  return value >= 1000 ? 'High' : value >= 300 ? 'Medium' : 'Low'
}

export type Score = { value: number | null; note: string }

const avg = (xs: (number | null)[]) => {
  const ok = xs.filter((x): x is number => x != null)
  return ok.length
    ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length)
    : null
}

/** Speed from download and upload, out of 100. */
export function speedScore(m: Metrics | null): Score {
  const result = m && insights(m)
  if (!result) return { value: null, note: 'Run a full speed test' }
  return {
    value: avg([result.parts[0].score, result.parts[1].score]),
    note: m.down + ' ↓ · ' + m.up + ' ↑ Mbps',
  }
}

/** Responsiveness from idle latency, jitter and delay under load. */
export function responsivenessScore(m: Metrics | null): Score {
  const result = m && insights(m)
  if (!result) return { value: null, note: 'Run a full speed test' }
  const r = rpm([m.downLatency, m.upLatency])
  return {
    value: avg(result.parts.slice(2).map((p) => p.score)),
    note:
      result.latency +
      ' ms idle' +
      (r != null ? ' · ' + r + ' RPM (' + rpmLevel(r) + ')' : ''),
  }
}

export type PrivacyIssue = { text: string; cost: number }

/** Privacy from what the browser and address give away, out of 100. */
export function privacyScore(
  webrtc: WebRtcResult | null,
  seen: (string | null | undefined)[],
  ipv6: string | null,
): Score & { issues: PrivacyIssue[] } {
  if (!webrtc) return { value: null, note: 'Checking WebRTC…', issues: [] }
  const issues: PrivacyIssue[] = []
  if (webrtc.supported) {
    if (unexpectedPublicIps(webrtc.publicIps, seen).length)
      issues.push({
        text: 'WebRTC reveals a public address websites do not see',
        cost: 60,
      })
    if (webrtc.localIps.length)
      issues.push({
        text: 'WebRTC reveals a local network address',
        cost: 15,
      })
  }
  if (ipv6 && isEui64(ipv6))
    issues.push({
      text: 'Your IPv6 address contains your device hardware (MAC) address',
      cost: 25,
    })
  const value = Math.max(0, 100 - issues.reduce((s, i) => s + i.cost, 0))
  return {
    value,
    note: issues.length ? issues[0].text : 'No leaks found',
    issues,
  }
}
