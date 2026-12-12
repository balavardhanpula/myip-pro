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
} from 'lucide-react'
import type { Metrics } from '../lib/metrics'
import { insights, duration } from '../lib/insights'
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
async function share(data: Metrics, score: number, partial: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = 1080
  canvas.height = 630
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#10171f'
  ctx.fillRect(0, 0, 1080, 630)
  const write = (
    text: string,
    x: number,
    y: number,
    size: number,
    color = '#f1f5f9',
  ) => {
    ctx.font = '600 ' + size + 'px sans-serif'
    ctx.fillStyle = color
    ctx.fillText(text, x, y)
  }
  write('MyIP Pro   /   ' + data.mode + ' test', 62, 83, 32, '#5bdffc')
  write(score + ' / 100', 60, 225, 108)
  write(
    'Estimated connection quality' + (partial ? ' · Partial' : ''),
    64,
    280,
    30,
    '#afc0d2',
  )
  const summary = insights(data)!
  ;[
    ['Download', data.down, 'Mbps'],
    ['Upload', data.up, 'Mbps'],
    ['Latency', summary.latency, 'ms'],
    ['Jitter', summary.jitter, 'ms'],
  ].forEach(([label, n, unit], i) => {
    const x = 62 + 248 * i
    write(String(label), x, 405, 29, '#afc0d2')
    write(String(n), x, 465, 45)
    write(String(unit), x, 502, 22, '#5bdffc')
  })
  write('ip.balavardhan.dev', 62, 586, 25, '#afc0d2')
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject())),
  )
  const file = new File([blob], 'myip-results.png', { type: 'image/png' })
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
export function Results({
  data,
  previous,
  back,
  repeat,
}: {
  data: Metrics
  previous?: Previous
  back: () => void
  repeat: () => void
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
      ? 'Run Advanced to measure the extra delay while transferring data.'
      : peak > 80
        ? 'Calls and games may lag during large transfers. Pause background uploads or downloads if you notice delays.'
        : peak > 20
          ? 'You may notice some lag when the connection is busy.'
          : 'The measured delay changed little under load.'
  return (
    <div className="results">
      <div className="resultTitle">
        <h2 tabIndex={-1} ref={heading}>
          Test complete
        </h2>
        <span>
          {data.mode}
          {data.capped ? ' · Data cap reached' : ''}
        </span>
        <button className="btn" onClick={back}>
          <Gauge />
          Speedometer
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
      </div>
      <div className="resultNote" role="status">
        {message && message + '. '}
        {'Repeating the test uses ' +
          (data.mode === 'Advanced' ? 'up to 400 MB' : 'about 6 MB') +
          '. Shared cards exclude addresses and device details.'}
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
              {score >= 80
                ? 'Excellent'
                : score >= 60
                  ? 'Good'
                  : score >= 40
                    ? 'Fair'
                    : 'Limited'}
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
                  : 'Single transfer'}
                {prior != null
                  ? ' · ' + delta(value, prior) + ' vs previous (Mbps)'
                  : ''}
              </p>
            </section>
          )
        })}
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
              Idle {latency} ms · Jitter {jitter} ms{' '}
              {previous?.latencyMs != null
                ? ' · ' +
                  delta(latency, previous.latencyMs) +
                  ' vs previous idle (ms)'
                : ''}
            </p>
            {extra.map((value, i) => (
              <div className="delay" key={i}>
                <span>{i ? 'Upload' : 'Download'}</span>
                <div>
                  <div
                    style={{ width: Math.min(100, (value ?? 0) / 1.5) + '%' }}
                  />
                </div>
                {value == null ? 'No sample' : '+' + value + ' ms'}
              </div>
            ))}
            <p>{talk}</p>
            <details>
              <summary>About this estimate</summary>
              <p>
                We compare loaded latency with idle latency. Up to 20 ms extra
                is low, up to 80 ms is moderate, and more is high. Other traffic
                and the server can affect the result.
                {partial ? ' Some measurements are missing.' : ''}
              </p>
            </details>
          </section>
          <Calculator rate={data.down!} />
        </div>
      </div>
      <div className="resultNote">
        {previous
          ? 'Comparisons use the last saved ' +
            data.mode +
            ' test on this device.'
          : 'Enable History and finish two tests in the same mode to compare results.'}
      </div>
    </div>
  )
}
