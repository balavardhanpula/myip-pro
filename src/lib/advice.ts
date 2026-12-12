import { insights } from './insights.ts'
import type { Metrics } from './metrics.ts'

export type Advice = {
  id: string
  title: string
  severity: 'high' | 'medium'
  meaning: string
  fixes: string[]
}

const WIRED =
  'Test again with a cable, or close to the router. Wi-Fi through walls adds delay and variation.'

/** "What this means and how to fix it" for each weak result. */
export function advice(m: Metrics): Advice[] {
  const r = insights(m)
  if (!r) return []
  const out: Advice[] = []

  if (r.peak != null && r.peak > 30) {
    const high = r.peak > 80
    out.push({
      id: 'bufferbloat',
      title: high ? 'High bufferbloat' : 'Some bufferbloat',
      severity: high ? 'high' : 'medium',
      meaning:
        'Delay rose by up to ' +
        r.peak +
        ' ms while the connection was busy. Calls and games lag when someone else uploads or streams.',
      fixes: [
        'Turn on Smart Queue Management (SQM), often called QoS, Smart Queue or Adaptive QoS, in your router. fq_codel or CAKE work best.',
        'If your router has a bandwidth limit, set it to about 90% of the speeds measured here.',
        'Schedule cloud backups and large downloads for when nobody is on a call.',
        'If the router has no SQM, ask your provider for a newer one, or use a router that supports it.',
      ],
    })
  }

  if (r.latency > 60) {
    out.push({
      id: 'latency',
      title: 'High idle latency',
      severity: r.latency > 100 ? 'high' : 'medium',
      meaning:
        'Each round trip takes ' +
        r.latency +
        ' ms even when the connection is quiet. Pages feel slow to start and games feel delayed.',
      fixes: [
        WIRED,
        'Turn off your VPN and test again. A distant VPN server adds delay to everything.',
        'Restart the router and modem if they have been on for weeks.',
        'Satellite and some mobile connections have high latency by design.',
      ],
    })
  }

  if (r.jitter > 15) {
    out.push({
      id: 'jitter',
      title: 'Unstable latency (jitter)',
      severity: r.jitter > 30 ? 'high' : 'medium',
      meaning:
        'Response time varies by about ' +
        r.jitter +
        ' ms between round trips. Voice and video break up and games stutter.',
      fixes: [
        WIRED,
        'Use the 5 GHz or 6 GHz Wi-Fi band, and move away from microwaves and crowded channels.',
        'Pause other devices that are streaming or downloading, then test again.',
      ],
    })
  }

  if (m.down != null && m.down < 25) {
    out.push({
      id: 'download',
      title: 'Slow download',
      severity: m.down < 10 ? 'high' : 'medium',
      meaning:
        m.down +
        ' Mbps is below the 25 Mbps that 4K video needs. Downloads and HD streams may buffer.',
      fixes: [
        'Compare this with the speed in your plan. If it is well below, contact your provider.',
        WIRED,
        'Restart the router, then test again when fewer devices are online.',
        'Check that no device is running a large update or backup.',
      ],
    })
  }

  if (m.up != null && m.up < 10) {
    out.push({
      id: 'upload',
      title: 'Slow upload',
      severity: m.up < 3 ? 'high' : 'medium',
      meaning:
        m.up +
        ' Mbps upload limits video calls, live streaming and cloud backups.',
      fixes: [
        'Many plans have much lower upload than download. Check your plan, and consider fibre if it is available.',
        'Pause cloud photo and file syncing while on calls.',
        WIRED,
      ],
    })
  }

  return out.sort((a, b) =>
    a.severity === b.severity ? 0 : a.severity === 'high' ? -1 : 1,
  )
}
