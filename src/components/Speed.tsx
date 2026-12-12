import { useState, useEffect, useRef } from 'react'
import { Activity, ArrowDown, ArrowUp, Play, Square } from 'lucide-react'
import { measure, stats, type Metrics } from '../lib/metrics'
export function Plot({ values }: { values: number[] }) {
  const low = Math.min(...values, 0),
    high = Math.max(...values, 10) * 1.15
  const points = values
    .map((v, i) =>
      [
        (i * 480) / Math.max(1, values.length - 1),
        96 - (90 * (v - low)) / (high - low),
      ].join(','),
    )
    .join(' ')
  return (
    <svg
      className="plot"
      viewBox="0 0 480 102"
      preserveAspectRatio="none"
      role="img"
      aria-label={'HTTP timings in milliseconds: ' + values.join(', ')}
    >
      <defs>
        <linearGradient id="fill" x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".32" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[20, 45, 70, 95].map((y) => (
        <path
          key={y}
          d={'M0 ' + y + 'h480'}
          stroke="currentColor"
          strokeDasharray="3 6"
          opacity=".25"
        />
      ))}
      {values.length > 1 && (
        <>
          <polygon points={'0,102 ' + points + ' 480,102'} fill="url(#fill)" />
          <polyline
            points={points}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            vectorEffect="non-scaling-stroke"
          />
        </>
      )}
    </svg>
  )
}
export function Speed({
  data,
  set,
  done,
}: {
  data: Metrics
  set: (m: Metrics) => void
  done: (m: Metrics) => void
}) {
  const [stage, stageSet] = useState('')
  const [error, fail] = useState('')
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])
  async function run(full: boolean) {
    const c = new AbortController()
    controller.current = c
    let m: Metrics = { samples: [] }
    fail('')
    set(m)
    try {
      for (let i = 0; i < 12; i++) {
        stageSet('Latency · ' + (i + 1) + '/12')
        const ms = await measure('ping', c.signal)
        m = { samples: [...m.samples, ms] }
        set(m)
        await new Promise((resolve) => setTimeout(resolve, 300))
        c.signal.throwIfAborted()
      }
      if (full) {
        stageSet('Downloading…')
        m = { ...m, down: await measure('down', c.signal) }
        set(m)
        stageSet('Uploading…')
        m = { ...m, up: await measure('up', c.signal) }
        set(m)
      }
      done(m)
    } catch {
      fail(
        c.signal.aborted
          ? 'Test stopped.'
          : 'Test interrupted. Cloudflare could not complete this request. Try again later.',
      )
    } finally {
      stageSet('')
    }
  }
  const { latency, jitter } = stats(data.samples)
  return (
    <section className="card speed">
      <h2>
        <Activity />
        Speed test
      </h2>
      <p>
        Measure your connection to Cloudflare. The full test transfers about 6
        MB. Results include browser and network overhead.
      </p>
      <div className="numbers">
        {[
          ['Latency', latency, 'ms'],
          ['Jitter', jitter, 'ms'],
          ['Download', data.down, 'Mbps'],
          ['Upload', data.up, 'Mbps'],
        ].map(([name, value, unit], i) => (
          <div key={name}>
            {i === 2 ? <ArrowDown /> : i === 3 ? <ArrowUp /> : null}
            {name}
            <strong>
              {value ?? '—'} <small>{unit}</small>
            </strong>
          </div>
        ))}
      </div>
      <Plot values={data.samples} />
      <p role="status">
        {error ||
          stage ||
          (data.samples.length === 12
            ? 'Samples recorded · ' + data.samples.length + ' timing samples'
            : 'Ready to test')}
      </p>
      <div className="actions">
        {stage ? (
          <button className="btn" onClick={() => controller.current?.abort()}>
            <Square />
            Stop
          </button>
        ) : (
          <>
            <button className="btn primary" onClick={() => run(true)}>
              <Play />
              Run speed test
            </button>
            <button className="btn" onClick={() => run(false)}>
              Latency only
            </button>
          </>
        )}
      </div>
    </section>
  )
}
