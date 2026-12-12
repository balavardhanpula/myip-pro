import { safeReport, stats, type Metrics } from './metrics.ts'
import { insights } from './insights.ts'
import { grade, modeLabel } from './labels.ts'
import type { NetworkInfo } from './fetchNetworkInfo.ts'
import { BRAND } from './routes.ts'
import { rpm, rpmLevel } from './scores.ts'

function rpmText(metrics: Metrics) {
  const r = rpm([metrics.downLatency, metrics.upLatency])
  return r == null ? 'Unavailable' : r + ' RPM (' + rpmLevel(r) + ')'
}

const fmt = (v: number | null | undefined, unit: string) =>
  v == null ? 'Unavailable' : v + ' ' + unit

/** Plain-text summary. Always measurements only, never addresses. */
export function summaryText(metrics: Metrics) {
  const { latency, jitter } = stats(metrics.samples)
  const lines = [BRAND + ' | Connection results']
  if (metrics.mode) lines.push('Test: ' + modeLabel(metrics.mode))
  if (metrics.down != null) lines.push('Download: ' + fmt(metrics.down, 'Mbps'))
  if (metrics.up != null) lines.push('Upload: ' + fmt(metrics.up, 'Mbps'))
  lines.push('Latency: ' + fmt(latency, 'ms'), 'Jitter: ' + fmt(jitter, 'ms'))
  if (metrics.mode === 'Advanced') {
    lines.push(
      'Latency under load: ↓ ' +
        fmt(metrics.downLatency, 'ms') +
        ' · ↑ ' +
        fmt(metrics.upLatency, 'ms'),
      'Responsiveness: ' + rpmText(metrics),
    )
    const result = insights(metrics)
    if (result)
      lines.push(
        'Estimated quality: ' +
          result.score +
          '/100 (' +
          grade(result.score) +
          ')',
      )
  }
  return lines.join('\n')
}

export async function shareSummary(metrics: Metrics) {
  const text = summaryText(metrics)
  if (navigator.share) {
    await navigator.share({ text })
    return 'Summary shared'
  }
  await navigator.clipboard.writeText(text)
  return 'Summary copied'
}

function download(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function downloadJson(
  info: NetworkInfo | null,
  metrics: Metrics,
  hidden: boolean,
) {
  const summary = safeReport(metrics)
  const report = hidden || !info ? summary : { ...info, ...summary }
  download(
    'ping-pro-report.json',
    new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
  )
}

export async function downloadPdf(
  info: NetworkInfo | null,
  metrics: Metrics,
  hidden: boolean,
) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF()
  const { latency, jitter } = stats(metrics.samples)
  const result = insights(metrics)
  const checked = info ? new Date(info.fetchedAt) : new Date()

  // Header band
  doc.setFillColor(12, 30, 43).rect(0, 0, 210, 40, 'F')
  doc.setTextColor(94, 225, 250).setFontSize(20).text(BRAND, 16, 18)
  doc
    .setTextColor(255)
    .setFontSize(11)
    .text(
      (hidden ? 'Redacted connection summary' : 'Connection report') +
        ' · ' +
        checked.toLocaleString(),
      16,
      30,
    )

  let y = 54
  function section(title: string) {
    if (y > 260) {
      doc.addPage()
      y = 20
    }
    doc.setTextColor(2, 105, 161).setFontSize(13).text(title, 16, y)
    doc.setDrawColor(226, 232, 240).line(16, y + 2.5, 194, y + 2.5)
    y += 10
  }
  function row(label: string, value: string) {
    const lines = doc.splitTextToSize(value, 110) as string[]
    if (y + lines.length * 5 > 280) {
      doc.addPage()
      y = 20
    }
    doc.setTextColor(100, 116, 139).setFontSize(10).text(label, 16, y)
    doc.setTextColor(19, 24, 30).text(lines, 80, y)
    y += 4 + lines.length * 5
  }

  if (result) {
    doc
      .setTextColor(19, 24, 30)
      .setFontSize(28)
      .text(String(result.score), 16, y + 4)
    doc
      .setFontSize(11)
      .setTextColor(100, 116, 139)
      .text(
        '/ 100 · ' +
          grade(result.score) +
          (result.partial ? ' · partial estimate' : '') +
          ' · estimated connection quality',
        34,
        y + 4,
      )
    y += 16
  }

  section('Speed')
  row('Test', metrics.mode ? modeLabel(metrics.mode) : 'Quick latency check')
  if (metrics.mode === 'Advanced') {
    row('Download', fmt(metrics.down, 'Mbps'))
    row('Upload', fmt(metrics.up, 'Mbps'))
  }
  row('Idle latency', fmt(latency, 'ms'))
  row('Jitter', fmt(jitter, 'ms'))
  if (metrics.mode === 'Advanced') {
    row('Latency under load (download)', fmt(metrics.downLatency, 'ms'))
    row('Latency under load (upload)', fmt(metrics.upLatency, 'ms'))
    if (result) {
      const peak = result.peak
      row(
        'Bufferbloat',
        peak == null
          ? 'Unavailable'
          : (peak <= 20 ? 'Low' : peak <= 80 ? 'Moderate' : 'High') +
              ' (+' +
              peak +
              ' ms under load)',
      )
      row('Responsiveness', rpmText(metrics))
      for (const a of result.activities) row(a.name, a.grade)
    }
  }

  if (!hidden && info) {
    y += 4
    section('Network')
    row('IPv4', info.ipv4 ?? 'Unavailable')
    row('IPv6', info.ipv6 ?? 'Unavailable')
    row('Provider', info.isp ?? 'Unavailable')
    row('ASN', info.asn ?? 'Unavailable')
    row(
      'Approximate location',
      [info.city, info.region, info.country].filter(Boolean).join(', ') ||
        'Unavailable',
    )
    row('Timezone', info.timezone ?? 'Unavailable')
    y += 4
    section('Device')
    row('Browser', info.device.browser)
    row('System', info.device.os)
    row('Display', info.device.screen)
  }

  y += 6
  if (y > 262) {
    doc.addPage()
    y = 20
  }
  doc
    .setFontSize(8.5)
    .setTextColor(100, 116, 139)
    .text(
      doc.splitTextToSize(
        'Method: latency is the mean of 12 round trips to Cloudflare after a warm-up request; jitter is the mean difference between consecutive round trips. Speeds use parallel transfers to Cloudflare and exclude ramp-up. Location is approximate and based on the public IP. All values are estimates that include browser overhead.',
        178,
      ),
      16,
      y,
    )
  doc.save('ping-pro-report.pdf')
}
