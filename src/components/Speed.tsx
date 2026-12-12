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
  AlertTriangle,
} from 'lucide-react'
import {
  measureLatency,
  pause,
  stats,
  uniqueId,
  type Metrics,
} from '../lib/metrics'
import { limits } from '../lib/sustained'
import { loadedText, modeLabel } from '../lib/labels'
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
export type Phase =
  | 'ready'
  | 'ping'
  | 'down'
  | 'up'
  | 'complete'
  | 'stopped'
  | 'failed'
export type SpeedControl = { run: (full: boolean) => void }
const PING_SAMPLES = 12
const PING_GAP = 190
const SETTLE = 850
export function Speed({
  previous,
  data,
  set,
  done,
  onPhase,
  control,
  historyOn,
}: {
  previous?: Previous
  data: Metrics
  set: (m: Metrics) => void
  done: (m: Metrics) => void
  onPhase?: (phase: Phase) => void
  control?: { current: SpeedControl | null }
  historyOn: boolean
}) {
  const [review, reviewSet] = useState(true)
  const [phase, stage] = useState<Phase>(data.completed ? 'complete' : 'ready')
  const [bytes, usage] = useState(0)
  const [loaded, probe] = useState<number | null>(null)
  const [live, show] = useState<number | null>(null)
  const [progress, advance] = useState(0)
  const controller = useRef<AbortController | null>(null)
  const running = ['ping', 'down', 'up'].includes(phase)
  const complete = phase === 'complete'
  const full = data.mode !== 'Latency'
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
  // A test started earlier must report through the latest callbacks.
  const callbacks = useRef({ done, onPhase })
  useEffect(() => {
    callbacks.current = { done, onPhase }
  })
  useEffect(() => {
    callbacks.current.onPhase?.(phase)
  }, [phase])
  useEffect(() => () => controller.current?.abort(), [])
  async function run(full: boolean) {
    if (controller.current && !controller.current.signal.aborted) return
    reviewSet(true)
    const c = new AbortController()
    controller.current = c
    stage('ping')
    show(null)
    advance(0)
    usage(0)
    probe(null)
    try {
      let m: Metrics = {
        samples: [],
        runId: uniqueId(),
        mode: full ? 'Advanced' : 'Latency',
      }
      set(m)
      // Untimed warm-up so connection setup is not counted as latency.
      await measureLatency(c.signal)
      for (let i = 1; i <= PING_SAMPLES; i++) {
        const ms = await measureLatency(c.signal)
        m = { ...m, samples: [...m.samples, ms] }
        set(m)
        show(ms)
        advance(i / PING_SAMPLES)
        await pause(PING_GAP, c.signal)
      }
      if (full) {
        for (const kind of ['down', 'up'] as const) {
          stage(kind)
          show(null)
          advance(0)
          usage(0)
          probe(null)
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
          const rate = result.speed
          usage(result.bytes)
          probe(result.loaded)
          m = {
            ...m,
            traces: { ...m.traces, [kind]: trace },
            [kind + 'Latency']: result.loaded,
            capped: m.capped || result.capped,
          }
          c.signal.throwIfAborted()
          m = { ...m, [kind]: rate }
          set(m)
          show(rate)
          advance(1)
          await pause(SETTLE, c.signal)
        }
      }
      m = { ...m, completed: true }
      set(m)
      stage('complete')
      callbacks.current.done(m)
    } catch {
      stage(c.signal.aborted ? 'stopped' : 'failed')
    } finally {
      c.abort()
    }
  }
  // Lets the command menu start a test.
  useEffect(() => {
    if (!control) return
    control.current = { run: (f) => void run(f) }
    return () => {
      control.current = null
    }
  })
  if (complete && review && data.down != null && data.up != null)
    return (
      <Results
        data={data}
        previous={previous}
        historyOn={historyOn}
        back={() => reviewSet(false)}
        repeat={() => run(true)}
      />
    )

  // Steps and an estimate of the time left.
  const pingMs = (latency ?? 40) + PING_GAP
  const phaseLeft = {
    ping: (PING_SAMPLES - data.samples.length) * pingMs,
    down: (1 - progress) * limits.down.duration + SETTLE,
    up: (1 - progress) * limits.up.duration + SETTLE,
  }
  const order = full ? (['ping', 'down', 'up'] as const) : (['ping'] as const)
  const at = order.indexOf(phase as 'ping')
  const left = running
    ? order
        .slice(at)
        .reduce(
          (sum, step, i) =>
            sum +
            (i === 0
              ? phaseLeft[step]
              : step === 'down'
                ? limits.down.duration + SETTLE
                : limits.up.duration + SETTLE),
          0,
        )
    : 0
  const steps = order.map((step, i) => ({
    step,
    name: { ping: 'Latency', down: 'Download', up: 'Upload' }[step],
    state:
      complete || (running && i < at)
        ? 'done'
        : running && i === at
          ? 'active'
          : 'pending',
    value:
      step === 'ping'
        ? latency != null && (complete || (running && i < at))
          ? latency + ' ms'
          : null
        : data[step] != null && (complete || (running && i < at))
          ? data[step] + ' Mbps'
          : null,
  }))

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
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false
  return (
    <section className="instrument" data-phase={phase}>
      <div className="dialArea">
        <p className="allowance">
          Speed test · Up to 400 MB · About 30 seconds
        </p>
        <div className="phaseLabel" role="status">
          {complete ? (
            <Check />
          ) : running ? (
            <span className="signalDot" />
          ) : phase === 'failed' ? (
            <AlertTriangle />
          ) : null}
          {label}
          {running && left > 0 && (
            <small className="timeLeft">
              · about {Math.max(1, Math.round(left / 1000))} s left
            </small>
          )}
        </div>
        <div className="dial">
          <Gauge
            value={running || complete ? reading : null}
            busy={running && reading === null}
            kind={ping ? 'ping' : phase === 'up' ? 'up' : 'down'}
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
            <button className="launch" onClick={() => run(full)}>
              {phase === 'failed' ? <RotateCw /> : <Play fill="currentColor" />}
              {phase === 'failed' ? 'Retry' : 'Start'}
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
              <button className="btn" onClick={() => run(full)}>
                <RotateCw />
                Test again
              </button>
            ) : (
              <button className="miniLink" onClick={() => run(!full)}>
                {full ? 'Latency only' : 'Run full test instead'}
              </button>
            )}
          </div>
        </div>
        {(running || complete) && (
          <ol className="steps" aria-label="Test progress">
            {steps.map(({ step, name, state, value }) => (
              <li key={step} data-state={state}>
                {state === 'done' ? (
                  <Check aria-hidden="true" />
                ) : (
                  <span className="stepDot" aria-hidden="true" />
                )}
                <span>
                  {name}
                  <small>
                    {value ??
                      (state === 'active'
                        ? 'In progress'
                        : state === 'pending'
                          ? 'Waiting'
                          : '')}
                  </small>
                </span>
              </li>
            ))}
          </ol>
        )}
        {running && (
          <div
            className="meter"
            role="progressbar"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progress * 100)}
          >
            <div style={{ width: 100 * progress + '%' }} />
          </div>
        )}
        <p role={phase === 'failed' ? 'alert' : undefined}>
          {phase === 'failed'
            ? offline
              ? 'You appear to be offline. Reconnect and retry.'
              : 'Cloudflare did not complete the test. Check your connection and retry.'
            : phase === 'stopped'
              ? 'Test stopped. Partial results are not saved or exported.'
              : phase === 'ping'
                ? data.samples.length + ' of 12 timing samples'
                : running
                  ? (bytes / 1e6).toFixed(2) +
                    ' MB ' +
                    (phase === 'down' ? 'received' : 'confirmed') +
                    ' · ' +
                    (loaded == null
                      ? 'Checking latency…'
                      : loaded + ' ms under load')
                  : complete
                    ? modeLabel(data.mode) +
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
              <strong>{value ?? '—'}</strong> {value != null && unit}
            </div>
          ))}
        </div>
        {data.mode === 'Advanced' && (
          <div className="loaded">
            <span>Latency under load</span>
            <span>
              <ArrowDown aria-label="Download" />
              {loadedText(
                phase === 'down' ? loaded : data.downLatency,
                latency,
              )}
            </span>
            <span>
              <ArrowUp aria-label="Upload" />
              {loadedText(phase === 'up' ? loaded : data.upLatency, latency)}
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
              ? 'Loaded latency shows how long a request takes during each transfer, with the increase over idle in brackets. A dash means no probe completed.'
              : 'Times include browser and network overhead.'
            : 'The graph tracks each round trip. Jitter shows how much those times vary.'}
        </p>
        {complete && (
          <button className="miniLink" onClick={() => run(!full)}>
            {full ? 'Test latency only' : 'Run full speed test'}
          </button>
        )}
      </div>
    </section>
  )
}
const SCALES = {
  ping: { max: 300, base: 10, ticks: [0, 10, 25, 50, 100, 200, 300] },
  down: { max: 1000, base: 10, ticks: [0, 10, 25, 50, 100, 250, 500, 1000] },
  // Uploads are usually much slower, so they get a finer scale.
  up: { max: 500, base: 2, ticks: [0, 5, 10, 20, 50, 100, 200, 500] },
}
function Gauge({
  value,
  busy,
  kind,
}: {
  value: number | null
  busy: boolean
  kind: keyof typeof SCALES
}) {
  const { max, base, ticks } = SCALES[kind]
  const ratio = (v: number) =>
    Math.min(1, Math.log1p(v / base) / Math.log1p(max / base))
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
      {ticks.map((v) => (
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
      {/* No fill at all when idle: a round cap would paint a stray dot. */}
      {(busy || (value != null && value > 0)) && (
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
      )}
    </svg>
  )
}
