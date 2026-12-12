import { useState, useEffect, useRef } from 'react'
import {
  ArrowDown,
  ArrowUp,
  RotateCw,
  Gauge,
  Share2,
  Tv,
  Clapperboard,
  Gamepad2,
  Video,
  Radio,
  HardDriveDownload,
  Timer,
  Activity,
  Link2,
  Wrench,
  CheckCircle2,
  Play,
  X,
} from 'lucide-react'
import type { Metrics } from '../lib/metrics'
import { insights, duration } from '../lib/insights'
import { grade, loadedText, modeLabel, SITE } from '../lib/labels'
import { advice } from '../lib/advice'
import { rpm, rpmLevel } from '../lib/scores'
import { shareFragment } from '../lib/shareLink'
import { BRAND, ROUTES } from '../lib/routes'
import './results.css'
export type Previous = {
  downloadMbps: number | null
  uploadMbps: number | null
  latencyMs: number | null
}
const icons = [Tv, Clapperboard, Gamepad2, Video, Radio, HardDriveDownload]
function delta(value: number, prior?: number | null) {
  if (prior == null) return ''
  const diff = Math.round((value - prior) * 10) / 10
  return diff === 0 ? 'Unchanged' : (diff > 0 ? '+' : '') + diff
}
function Spark({ values }: { values: number[] }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const path = values
    .map((v, i) =>
      [(i * 320) / (values.length - 1), 59 - (v * 55) / max].join(','),
    )
    .join(' ')
  return (
    <svg
      className="spark"
      viewBox="0 0 320 60"
      preserveAspectRatio="none"
      role="img"
      aria-label={'Transfer rate over time, peak ' + max + ' Mbps'}
    >
      <polygon
        points={'0,60 ' + path + ' 320,60'}
        fill="currentColor"
        opacity=".1"
      />
      <polyline
        points={path}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  )
}
function Calculator({ rate }: { rate: number }) {
  const [input, change] = useState('5')
  const time = duration(Number(input), rate)
  return (
    <section>
      <h3>
        <Timer />
        Download time
      </h3>
      <div className="presets">
        {[1, 5, 20, 100].map((gb) => (
          <button
            key={gb}
            aria-pressed={Number(input) === gb}
            onClick={() => change(String(gb))}
          >
            {gb} GB
          </button>
        ))}
      </div>
      <label>
        Custom size in GB
        <input
          type="number"
          inputMode="decimal"
          step="any"
          min="0.001"
          max="1000000"
          value={input}
          onChange={(e) => change(e.target.value)}
        />
      </label>
      <output aria-live="polite">
        {time ??
          (rate <= 0
            ? 'Speed unavailable'
            : 'Enter a positive size up to 1,000,000 GB')}
      </output>
      <p>
        Estimate at {rate} Mbps using decimal GB. Actual times vary with server
        speed and network traffic.
      </p>
    </section>
  )
}
const GRADE_COLORS: Record<string, string> = {
  Excellent: '#34d399',
  Good: '#34d399',
  Fair: '#f7c269',
  Limited: '#f87171',
}
async function share(data: Metrics, score: number, partial: boolean) {
  // The canvas only uses Inter once it has loaded.
  await Promise.all(
    ['600 40px Inter', '450 20px Inter'].map((f) =>
      document.fonts.load(f).catch(() => []),
    ),
  )
  const W = 1200,
    H = 630
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#0d131a'
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(200, 330, 20, 200, 330, 420)
  glow.addColorStop(0, 'rgba(86,220,250,0.16)')
  glow.addColorStop(1, 'rgba(86,220,250,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  const font = (weight: number, size: number) =>
    weight + ' ' + size + 'px Inter, system-ui, sans-serif'
  const write = (
    text: string,
    x: number,
    y: number,
    size: number,
    color = '#f1f5f9',
    weight = 600,
    align: CanvasTextAlign = 'left',
  ) => {
    ctx.font = font(weight, size)
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.fillText(text, x, y)
  }
  // Header
  write(BRAND, 64, 84, 30, '#56dcfa', 650)
  ctx.font = font(650, 30)
  const brand = ctx.measureText(BRAND).width
  write('·  ' + modeLabel(data.mode), 64 + brand + 16, 84, 24, '#94a3b8', 500)
  write(
    new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
    W - 64,
    84,
    22,
    '#94a3b8',
    500,
    'right',
  )
  // Score ring
  const cx = 210,
    cy = 318,
    r = 118
  ctx.lineWidth = 16
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#27313b'
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#56dcfa'
  ctx.beginPath()
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * score) / 100)
  ctx.stroke()
  write(String(score), cx, cy + 22, 78, '#f1f5f9', 650, 'center')
  write('/ 100', cx, cy + 58, 20, '#94a3b8', 500, 'center')
  write(
    grade(score),
    cx,
    cy + r + 62,
    30,
    GRADE_COLORS[grade(score)],
    600,
    'center',
  )
  write(
    partial ? 'Partial estimate' : 'Connection quality',
    cx,
    cy + r + 94,
    19,
    '#94a3b8',
    450,
    'center',
  )
  // Metrics
  const summary = insights(data)!
  ;(
    [
      ['Download', data.down, 'Mbps', '#56dcfa'],
      ['Upload', data.up, 'Mbps', '#c4a5ff'],
      ['Latency', summary.latency, 'ms', '#34d399'],
      ['Jitter', summary.jitter, 'ms', '#f7c269'],
    ] as const
  ).forEach(([label, n, unit, color], i) => {
    const x = 440 + (i % 2) * 360,
      y = 200 + Math.floor(i / 2) * 150
    write(label, x, y, 22, color, 550)
    write(String(n ?? '—'), x, y + 62, 60, '#f1f5f9', 620)
    ctx.font = font(620, 60)
    const w = ctx.measureText(String(n ?? '—')).width
    write(unit, x + w + 12, y + 62, 24, '#94a3b8', 500)
  })
  // Activity chips, as many as fit.
  const short: Record<string, string> = {
    'Online gaming': 'Gaming',
    'Video calls': 'Video calls',
    'YouTube 4K': '4K video',
  }
  let x = 440
  for (const a of summary.activities.filter((a) => a.name in short)) {
    const text = short[a.name] + ' · ' + a.grade
    ctx.font = font(550, 19)
    const w = ctx.measureText(text).width + 36
    if (x + w > W - 64) break
    ctx.fillStyle = 'rgba(255,255,255,0.06)'
    ctx.strokeStyle = GRADE_COLORS[a.grade]
    ctx.lineWidth = 1.5
    ctx.beginPath()
    if (ctx.roundRect) ctx.roundRect(x, 494, w, 44, 22)
    else ctx.rect(x, 494, w, 44)
    ctx.fill()
    ctx.stroke()
    write(text, x + 18, 523, 19, '#e2e8f0', 550)
    x += w + 12
  }
  write(SITE, 64, H - 42, 20, '#94a3b8', 500)
  write('Cloudflare test server', W - 64, H - 42, 18, '#64748b', 450, 'right')
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject())),
  )
  const file = new File([blob], 'ping-pro-results.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] })
    return 'Share complete'
  }
  const link = document.createElement('a')
  link.download = file.name
  link.href = URL.createObjectURL(file)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
  return 'Results card downloaded'
}
/** Full address of a link that opens these results. */
export function shareUrl(data: Metrics) {
  const hash = shareFragment(data)
  return hash ? location.origin + ROUTES.speed.path + hash : null
}

function Fixes({ data }: { data: Metrics }) {
  const items = advice(data)
  return (
    <section className="fixes">
      <h3>
        <Wrench />
        How to improve
      </h3>
      {items.length ? (
        items.map((a) => (
          <details key={a.id} open={a.severity === 'high'}>
            <summary>
              {a.title}
              <b data-grade={a.severity === 'high' ? 'Limited' : 'Fair'}>
                {a.severity === 'high' ? 'Fix first' : 'Worth fixing'}
              </b>
              <span aria-hidden="true">+</span>
            </summary>
            <p>{a.meaning}</p>
            <ul>
              {a.fixes.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </details>
        ))
      ) : (
        <p className="allGood">
          <CheckCircle2 />
          Nothing to fix. Speed, latency and stability all meet our targets.
        </p>
      )}
    </section>
  )
}

export function Results({
  data,
  previous,
  historyOn,
  back,
  repeat,
  shared,
}: {
  data: Metrics
  previous?: Previous
  historyOn: boolean
  back: () => void
  repeat: () => void
  /** When set, this is someone else's result opened from a link. */
  shared?: Date
}) {
  const [message, status] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    if ((heading.current?.getBoundingClientRect().top ?? 0) < 0)
      heading.current?.scrollIntoView()
  }, [])
  const { score, parts, activities, extra, peak, partial, latency, jitter } =
    insights(data)!
  const responsiveness = rpm([data.downLatency, data.upLatency])
  const load =
    peak == null
      ? 'Unavailable'
      : peak <= 20
        ? 'Low'
        : peak <= 80
          ? 'Moderate'
          : 'High'
  const talk =
    peak == null
      ? 'No loaded latency samples were available. Repeat the speed test to try again.'
      : peak > 80
        ? 'Calls and games may lag during large transfers. Pause background uploads or downloads if you notice delays.'
        : peak > 20
          ? 'You may notice some lag when the connection is busy.'
          : 'The measured delay changed little under load.'
  return (
    <div className="results">
      <div className="resultTitle">
        <h2 tabIndex={-1} ref={heading}>
          {shared ? 'Shared result' : 'Test complete'}
        </h2>
        <span>
          {shared
            ? 'Tested ' +
              shared.toLocaleString(undefined, {
                dateStyle: 'medium',
                timeStyle: 'short',
              })
            : modeLabel(data.mode) +
              (data.capped ? ' · Data limit reached' : '')}
        </span>
        {shared ? (
          <>
            <button className="btn" onClick={back}>
              <X />
              Close
            </button>
            <button className="btn primary" onClick={repeat}>
              <Play />
              Test your connection
            </button>
          </>
        ) : (
          <>
            <button className="btn" onClick={back}>
              <Gauge />
              Gauge view
            </button>
            <button
              className="btn"
              onClick={() => {
                const url = shareUrl(data)
                if (!url) return
                navigator.clipboard.writeText(url).then(
                  () => status('Link copied'),
                  () => status('Could not copy the link'),
                )
              }}
            >
              <Link2 />
              Copy link
            </button>
            <button
              className="btn"
              onClick={async () => {
                try {
                  status(await share(data, score, partial))
                } catch (e) {
                  if ((e as Error).name !== 'AbortError')
                    status('Could not share the card. Try again.')
                }
              }}
            >
              <Share2 />
              Share card
            </button>
            <button className="btn primary" onClick={repeat}>
              <RotateCw />
              Test again
            </button>
          </>
        )}
      </div>
      <div className="resultNote" role="status">
        {message && message + '. '}
        {shared
          ? 'Someone shared these measurements with you. The link holds only the numbers, no address or device details. A test uses up to 400 MB.'
          : 'Repeating the test uses up to 400 MB. Shared cards and links exclude addresses and device details.'}
      </div>
      <div className="resultGrid">
        <section className="quality">
          <div className="scoreRing">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              <circle cx="60" cy="60" r="52" />
              <circle
                cx="60"
                cy="60"
                r="52"
                pathLength="100"
                strokeDasharray="100"
                strokeDashoffset={100 - score}
              />
            </svg>
            <strong>{score}</strong>
            <span>/ 100</span>
          </div>
          <div>
            <h3>Connection quality</h3>
            <p>
              {partial ? 'Partial estimate' : 'Estimated score'} ·{' '}
              {grade(score)}
            </p>
            <details>
              <summary>How we score</summary>
              <p>
                Equal average of available scores. Speed earns full points at
                the target. For delays, points fall linearly from 100 to zero
                across the range shown. Load uses the largest measured increase.
              </p>
              {parts.map((p) => (
                <div key={p.label} className="part">
                  {p.label} · {p.rule}
                  <b>{p.score ?? '—'}</b>
                </div>
              ))}
            </details>
          </div>
        </section>
        {(['down', 'up'] as const).map((key) => {
          const down = key === 'down',
            values = data.traces?.[key] ?? [],
            value = data[key]!
          const prior = down ? previous?.downloadMbps : previous?.uploadMbps
          return (
            <section className={'transfer ' + key} key={key}>
              <h3>
                {down ? <ArrowDown /> : <ArrowUp />}
                {down ? 'Download' : 'Upload'}
              </h3>
              <strong>{value}</strong> Mbps
              <Spark values={values} />
              <p>
                {values.length > 1
                  ? 'Rolling rate over time'
                  : shared
                    ? 'Graphs are not included in shared links'
                    : 'Too few samples for a graph'}
                {prior != null
                  ? ' · ' + delta(value, prior) + ' vs previous (Mbps)'
                  : ''}
              </p>
            </section>
          )
        })}
        <section className="transfer latencyCard">
          <h3>
            <Activity />
            Latency
          </h3>
          <strong>{latency}</strong> ms
          <dl>
            <div>
              <dt>Jitter</dt>
              <dd>{jitter} ms</dd>
            </div>
            <div>
              <dt>Under load ↓</dt>
              <dd>{loadedText(data.downLatency, latency)}</dd>
            </div>
            <div>
              <dt>Under load ↑</dt>
              <dd>{loadedText(data.upLatency, latency)}</dd>
            </div>
            {responsiveness != null && (
              <div>
                <dt>Responsiveness</dt>
                <dd>
                  {responsiveness} RPM · {rpmLevel(responsiveness)}
                </dd>
              </div>
            )}
          </dl>
          {previous?.latencyMs != null && (
            <p>{delta(latency, previous.latencyMs)} vs previous (ms)</p>
          )}
        </section>
      </div>
      <div className="resultLower">
        <section className="uses">
          <h3>What can your connection handle?</h3>
          <p>
            Estimates for one activity at a time. No playback test was run.
            Expand a rating to see our estimated targets.
          </p>
          {activities.map(({ name, grade, reason }, i) => {
            const Icon = icons[i]
            return (
              <details key={name}>
                <summary>
                  <Icon />
                  {name}
                  <b data-grade={grade}>{grade}</b>
                  <span>+</span>
                </summary>
                <p>{reason}</p>
              </details>
            )
          })}
          <p>
            Good meets the targets. Excellent has 50% headroom. Below half is
            Limited. Extra delay above 80 ms caps interactive ratings at Fair
            when measured.
          </p>
        </section>
        <div className="resultStack">
          <section>
            <h3>
              <Activity />
              Bufferbloat <b data-grade={load}>{load}</b>
            </h3>
            <p>
              Extra delay while the connection is busy, over {latency} ms idle.
            </p>
            {extra.map((value, i) => (
              <div className="delay" key={i}>
                <span>{i ? 'Upload' : 'Download'}</span>
                <div>
                  <div
                    style={{ width: Math.min(100, (value ?? 0) / 1.5) + '%' }}
                  />
                </div>
                {value == null
                  ? 'No sample'
                  : loadedText(i ? data.upLatency : data.downLatency, latency)}
              </div>
            ))}
            <p>{talk}</p>
            {responsiveness != null && (
              <p className="rpm">
                Responsiveness <b>{responsiveness} RPM</b>{' '}
                <b
                  data-grade={
                    { High: 'Good', Medium: 'Fair', Low: 'Limited' }[
                      rpmLevel(responsiveness)
                    ]
                  }
                >
                  {rpmLevel(responsiveness)}
                </b>
              </p>
            )}
            <details>
              <summary>About this estimate</summary>
              <p>
                We compare loaded latency with idle latency. Up to 20 ms extra
                is low, up to 80 ms is moderate, and more is high. Other traffic
                and the server can affect the result.
                {partial ? ' Some measurements are missing.' : ''}
              </p>
              <p>
                Responsiveness is round trips per minute while the connection is
                busy (60,000 ÷ average loaded latency), the measure used by
                Apple's networkQuality. Below 300 is low, 300 to 1,000 medium,
                and above 1,000 high.
              </p>
            </details>
          </section>
          <Calculator rate={data.down!} />
        </div>
      </div>
      <Fixes data={data} />
      {!shared && (
        <div className="resultNote">
          {previous
            ? 'Comparisons use your last saved ' +
              modeLabel(data.mode).toLowerCase() +
              ' on this device.'
            : historyOn
              ? 'Run another ' +
                modeLabel(data.mode).toLowerCase() +
                ' to compare results.'
              : 'Turn on History to compare future tests on this device.'}
        </div>
      )}
    </div>
  )
}
