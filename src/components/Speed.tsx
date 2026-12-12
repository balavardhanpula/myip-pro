import { Results, type Previous } from './Results'
import { sustained } from '../lib/sustained'
import { useState, useEffect, useRef } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Play,
  Square,
  Waves,
  RotateCw,
  Check,
} from 'lucide-react'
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
  previous,
  data,
  set,
  done,
}: {
  previous?: Previous
  data: Metrics
  set: (m: Metrics) => void
  done: (m: Metrics) => void
}) {
  const [review, reviewSet] = useState(true)
  const [phase, stage] = useState<
    'ready' | 'ping' | 'down' | 'up' | 'complete' | 'stopped' | 'failed'
  >(data.completed ? 'complete' : 'ready')
  const [advanced, choose] = useState(data.mode !== 'Quick')
  const [bytes, usage] = useState(0)
  const [loaded, probe] = useState<number | null>(null)
  const [live, show] = useState<number | null>(null)
  const [progress, advance] = useState(0)
  const controller = useRef<AbortController | null>(null)
  const running = ['ping', 'down', 'up'].includes(phase)
  const complete = phase === 'complete'
  const { latency, jitter } = stats(data.samples)
  const ping = phase === 'ping' || (complete && data.down == null)
  const reading = complete ? (data.down ?? latency) : live
  const label = {
    ready: 'Ready to test',
    ping: 'Measuring latency',
    down: 'Downloading',
    up: 'Uploading',
    complete: 'Test complete',
    stopped: 'Test stopped',
    failed: 'Test interrupted',
  }[phase]
  useEffect(() => () => controller.current?.abort(), [])
  async function run(full: boolean, useAdvanced = advanced) {
    reviewSet(true)
    const c = new AbortController()
    controller.current = c
    const pause = async (ms: number) => {
      await new Promise((resolve) => setTimeout(resolve, ms))
      c.signal.throwIfAborted()
    }
    let m: Metrics = {
      samples: [],
      runId: crypto.randomUUID(),
      mode: !full ? 'Latency' : useAdvanced ? 'Advanced' : 'Quick',
    }
    stage('ping')
    show(null)
    advance(0)
    set(m)
    try {
      if (full && useAdvanced) await measure('ping', c.signal)
      for (let i = 1; i <= 12; i++) {
        const ms = await measure('ping', c.signal)
        m = { ...m, samples: [...m.samples, ms] }
        set(m)
        show(ms)
        advance(i / 12)
        await pause(190)
      }
      if (full) {
        for (const kind of ['down', 'up'] as const) {
          stage(kind)
          show(null)
          advance(0)
          usage(0)
          probe(null)
          let rate: number
          if (useAdvanced) {
            const trace: number[] = []
            const result = await sustained(
              kind,
              c.signal,
              (speed, fraction, received, ms) => {
                if (speed != null) trace.push(speed)
                show(speed)
                advance(fraction)
                usage(received)
                probe(ms)
              },
            )
            rate = result.speed
            m = {
              ...m,
              traces: { ...m.traces, [kind]: trace },
              [kind + 'Latency']: result.loaded,
              capped: m.capped || result.capped,
            }
          } else {
            rate = await measure(kind, c.signal, (speed, fraction) => {
              show(speed)
              advance(fraction)
            })
          }
          c.signal.throwIfAborted()
          m = { ...m, [kind]: rate }
          set(m)
          show(rate)
          advance(1)
          await pause(850)
        }
      }
      m = { ...m, completed: true }
      set(m)
      stage('complete')
      done(m)
    } catch {
      stage(c.signal.aborted ? 'stopped' : 'failed')
    }
  }
  if (complete && review && data.down != null && data.up != null)
    return (
      <Results
        data={data}
        previous={previous}
        back={() => reviewSet(false)}
        repeat={() => {
          choose(data.mode === 'Advanced')
          void run(true, data.mode === 'Advanced')
        }}
      />
    )
  const cards = [
    {
      name: 'Download',
      icon: ArrowDown,
      value: data.down,
      color: 'var(--accent)',
      unit: 'Mbps',
    },
    {
      name: 'Upload',
      icon: ArrowUp,
      value: data.up,
      color: 'var(--violet)',
      unit: 'Mbps',
    },
    {
      name: 'Idle latency',
      icon: Activity,
      value: latency,
      color: 'var(--success)',
      unit: 'ms',
    },
    {
      name: 'Jitter',
      icon: Waves,
      value: jitter,
      color: 'var(--gold)',
      unit: 'ms',
    },
  ]
  return (
    <section className="instrument" data-phase={phase}>
      <div className="dialArea">
        <div className="testMode" role="group" aria-label="Speed test mode">
          {['Advanced', 'Quick'].map((name, i) => (
            <button
              key={name}
              disabled={running}
              aria-pressed={advanced === (i === 0)}
              onClick={() => choose(i === 0)}
            >
              {name}
            </button>
          ))}
        </div>
        <p className="allowance">
          {advanced
            ? 'Up to 400 MB of test data · About 30 seconds'
            : 'About 6 MB of test data · A few seconds'}
        </p>
        <div className="phaseLabel" role="status">
          {complete ? (
            <Check />
          ) : running ? (
            <span className="signalDot" />
          ) : null}
          {label}
        </div>
        <div className="dial">
          <Gauge
            value={running || complete ? reading : null}
            busy={running && reading === null}
            ping={ping}
          />
          {running || complete ? (
            <div className="readout">
              <small>
                {ping ? 'Latency' : phase === 'up' ? 'Upload' : 'Download'}
              </small>
              <strong>
                {reading == null ? '—' : ping ? reading : reading.toFixed(1)}
              </strong>
              <span>{ping ? 'ms' : 'Mbps'}</span>
            </div>
          ) : (
            <button
              className="launch"
              onClick={() => run(true)}
              aria-label="Run speed test"
            >
              <Play fill="currentColor" />
              Start
            </button>
          )}
          <div className="dialControls">
            {running ? (
              <button
                className="btn"
                onClick={() => controller.current?.abort()}
              >
                <Square />
                Stop
              </button>
            ) : complete ? (
              <button className="btn" onClick={() => run(true)}>
                <RotateCw />
                Test again
              </button>
            ) : (
              <button className="miniLink" onClick={() => run(false)}>
                Latency only
              </button>
            )}
          </div>
        </div>
        {running && (
          <div className="meter">
            <div style={{ width: 100 * progress + '%' }} />
          </div>
        )}
        <p>
          {phase === 'failed'
            ? 'Cloudflare did not complete the test. Check your connection and retry.'
            : phase === 'ping'
              ? data.samples.length + ' of 12 timing samples'
              : running && advanced
                ? (bytes / 1e6).toFixed(2) +
                  ' MB ' +
                  (phase === 'down' ? 'received' : 'confirmed') +
                  ' · ' +
                  (loaded == null
                    ? 'Checking latency…'
                    : loaded + ' ms under load')
                : phase === 'down'
                  ? Math.round(progress * 100) + '% of 5 MB received'
                  : phase === 'up'
                    ? progress
                      ? 'Upload measured'
                      : 'Sending 1 MB to Cloudflare…'
                    : complete
                      ? data.mode +
                        ' · ' +
                        (data.capped ? 'Data limit reached' : 'Cloudflare')
                      : 'Test server · Cloudflare'}
        </p>
      </div>
      <div className="performance">
        <h2>Connection performance</h2>
        {complete && data.down != null && (
          <button className="miniLink" onClick={() => reviewSet(true)}>
            View results
          </button>
        )}
        <div className="tiles">
          {cards.map(({ name, icon: Icon, value, color, unit }) => (
            <div key={name}>
              <span style={{ color }}>
                <Icon />
                {name}
              </span>
              <strong>{value ?? '—'}</strong> {unit}
            </div>
          ))}
        </div>
        {data.mode === 'Advanced' && (
          <div className="loaded">
            <span>Latency under load</span>
            <span>
              <ArrowDown />
              {(phase === 'down' ? loaded : data.downLatency) ?? '—'} ms
            </span>
            <span>
              <ArrowUp />
              {(phase === 'up' ? loaded : data.upLatency) ?? '—'} ms
            </span>
          </div>
        )}
        <div className="trace">
          <div>
            Idle response time <small>{data.samples.length} / 12 samples</small>
          </div>
          <Plot values={data.samples} />
        </div>
        <p>
          {complete
            ? data.mode === 'Advanced'
              ? 'Loaded latency shows how long a request takes during each transfer. A dash means no probe completed.'
              : 'Times include browser and network overhead.'
            : 'The graph tracks each round trip. Jitter shows how much those times vary.'}
        </p>
        {complete && (
          <button className="miniLink" onClick={() => run(false)}>
            Test latency only
          </button>
        )}
      </div>
    </section>
  )
}
function Gauge({
  value,
  busy,
  ping,
}: {
  value: number | null
  busy: boolean
  ping: boolean
}) {
  const max = ping ? 300 : 1000
  const ratio = (v: number) =>
    Math.min(1, Math.log1p(v / 10) / Math.log1p(max / 10))
  const tick = (i: number, r: number) => {
    const a = ((140 + i * 260) * Math.PI) / 180
    return { x: 180 + r * Math.cos(a), y: 180 + r * Math.sin(a) }
  }
  const arc = 'M 66.625 275.13 A 148 148 0 1 1 293.375 275.13'
  return (
    <svg className="scale" viewBox="0 0 360 320" aria-hidden="true">
      <path
        d={arc}
        stroke="var(--border)"
        strokeWidth="9"
        fill="none"
        strokeLinecap="round"
      />
      {Array.from({ length: 81 }, (_, i) => {
        const a = tick(i / 80, 161),
          b = tick(i / 80, i % 5 ? 166 : 172)
        return (
          <line
            key={i}
            x1={a.x}
            y1={a.y}
            x2={b.x}
            y2={b.y}
            stroke="currentColor"
            opacity={i % 5 ? 0.32 : 0.8}
          />
        )
      })}
      {(ping
        ? [0, 10, 25, 50, 100, 200, 300]
        : [0, 10, 25, 50, 100, 250, 500, 1000]
      ).map((v) => (
        <text
          key={v}
          {...tick(ratio(v), 124)}
          textAnchor="middle"
          dominantBaseline="central"
          fill="var(--muted)"
          fontSize="11"
        >
          {v}
        </text>
      ))}
      <path
        className={busy ? 'sweep' : 'fillArc'}
        d={arc}
        pathLength="100"
        strokeDasharray="100"
        strokeDashoffset={value == null ? 100 : 100 - 100 * ratio(value)}
        strokeWidth="9"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
      />
    </svg>
  )
}
