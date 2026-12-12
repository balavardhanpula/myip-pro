import { stats, type Metrics } from './metrics.ts'

function scale(value: number, target: number) {
  return Math.round(100 * Math.min(1, Math.max(0, value / target)))
}
export function duration(gb: number, mbps: number) {
  if (
    !Number.isFinite(gb) ||
    gb <= 0 ||
    gb > 1000000 ||
    !Number.isFinite(mbps) ||
    mbps <= 0
  )
    return null
  const seconds = Math.ceil((gb * 8000) / mbps)
  return [
    [Math.floor(seconds / 86400), 'd'],
    [Math.floor(seconds / 3600) % 24, 'h'],
    [Math.floor(seconds / 60) % 60, 'm'],
    [seconds % 60, 's'],
  ]
    .filter(([n]) => n)
    .slice(0, 2)
    .map(([n, u]) => String(n) + u)
    .join(' ')
}
export function insights(m: Metrics) {
  const { latency, jitter } = stats(m.samples)
  if (m.down == null || m.up == null || latency == null || jitter == null)
    return null
  const { down, up } = m
  const extra = [m.downLatency, m.upLatency].map((ms) =>
    ms == null ? null : Math.max(0, ms - latency),
  )
  const valid = extra.filter((v): v is number => v != null)
  const peak = valid.length ? Math.max(...valid) : null
  const parts = [
    { label: 'Download', score: scale(down, 100), rule: '100 Mbps' },
    { label: 'Upload', score: scale(up, 20), rule: '20 Mbps' },
    {
      label: 'Idle response',
      score: scale(150 - latency, 130),
      rule: '20–150 ms',
    },
    {
      label: 'Stability',
      score: scale(40 - jitter, 35),
      rule: '5–40 ms jitter',
    },
    {
      label: 'Under load',
      score: peak == null ? null : scale(150 - peak, 140),
      rule: '10–150 ms added',
    },
  ]
  const scores = parts.flatMap((p) => (p.score == null ? [] : [p.score]))
  const score = Math.round(scores.reduce((s, n) => s + n, 0) / scores.length)
  const needs = [
    down / 25,
    down / 15,
    Math.min(
      down / 10,
      up / 3,
      60 / Math.max(1, latency),
      15 / Math.max(1, jitter),
    ),
    Math.min(
      down / 5,
      up / 5,
      100 / Math.max(1, latency),
      25 / Math.max(1, jitter),
    ),
    Math.min(up / 10, 25 / Math.max(1, jitter)),
    down / 100,
  ]
  const activities = [
    'YouTube 4K',
    'Netflix 4K',
    'Online gaming',
    'Video calls',
    'Live broadcasting',
    'Large downloads',
  ].map((name, i) => {
    const interactive = i >= 2 && i <= 4
    const delay = i === 4 ? extra[1] : peak
    const strained = interactive && delay != null && delay > 80
    const grade =
      needs[i] < 0.5
        ? 'Limited'
        : needs[i] < 1 || strained
          ? 'Fair'
          : needs[i] >= 1.5
            ? 'Excellent'
            : 'Good'
    const reason = [
      'Needs 25 Mbps download',
      'Needs 15 Mbps download',
      'Needs 10 Mbps download, 3 Mbps upload, idle latency up to 60 ms and jitter up to 15 ms',
      'Needs 5 Mbps download and upload, idle latency up to 100 ms and jitter up to 25 ms',
      'Needs 10 Mbps upload and jitter up to 25 ms',
      'Needs 100 Mbps download',
    ][i]
    return {
      name,
      grade,
      reason:
        reason + (strained ? ' · Extra delay under load may cause lag.' : ''),
    }
  })
  return {
    latency,
    jitter,
    parts,
    score,
    activities,
    extra,
    peak,
    partial: valid.length < 2,
  }
}
