import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Download,
  Share2,
  Clock3,
  Trash2,
  ChevronDown,
  FileText,
  FileJson,
} from 'lucide-react'
import { safeReport, type Metrics } from '../lib/metrics'
import type { NetworkInfo } from '../lib/fetchNetworkInfo'
import { modeLabel } from '../lib/labels'
import { downloadJson, downloadPdf, shareSummary } from '../lib/report'
const key = 'myip-sessions-v1'
export type Entry = ReturnType<typeof safeReport> & {
  runId?: string
  time: string
  ip: string
  provider: string
}
function valid(entry: unknown): entry is Entry {
  return (
    entry != null &&
    typeof entry === 'object' &&
    typeof (entry as Entry).time === 'string'
  )
}
function read(): Entry[] | null {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? 'null')
    return Array.isArray(data) ? data.filter(valid) : null
  } catch {
    return null
  }
}
export function useHistory(
  info: NetworkInfo | null,
  notify: (s: string) => void,
) {
  const [items, update] = useState(read)
  // Latest values for callbacks captured earlier, such as a running test's.
  const latest = useRef({ info, notify })
  useEffect(() => {
    latest.current = { info, notify }
  })
  // Another tab may turn history on or off, or add entries.
  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key === key || event.key === null) update(read())
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])
  const save = useCallback((list: Entry[] | null) => {
    try {
      if (list) localStorage.setItem(key, JSON.stringify(list))
      else localStorage.removeItem(key)
      update(list)
    } catch {
      latest.current.notify('Browser storage unavailable')
    }
  }, [])
  const record = useCallback(
    (m: Metrics, enable = false) => {
      // Always start from storage, never from a possibly stale copy.
      const current = read()
      if (!current && !enable) {
        update(null)
        return
      }
      const { info } = latest.current
      const row: Entry = {
        runId: m.runId,
        ip: info?.ipv4 ?? info?.ipv6 ?? '',
        provider: info?.isp ?? '—',
        time: new Date().toISOString(),
        ...safeReport(m),
      }
      const rest = (current ?? []).filter(
        (r) => !m.runId || r.runId !== m.runId,
      )
      save([row, ...rest].slice(0, 20))
    },
    [save],
  )
  // Record a lookup only when the address or provider changed, so page loads
  // do not push completed tests out of the 20-entry limit.
  useEffect(() => {
    if (!info) return
    const current = read()
    if (!current) return
    const ip = info.ipv4 ?? info.ipv6 ?? ''
    const last = current[0]
    if (last && last.ip === ip && last.provider === (info.isp ?? '—')) return
    record({ samples: info.latencySamples ?? [] })
  }, [info, record])
  return { items, save, record }
}

const fields = [
  ['downloadMbps', 'Download', 'Mbps', 1],
  ['uploadMbps', 'Upload', 'Mbps', 1],
  ['latencyMs', 'Latency', 'ms', -1],
  ['jitterMs', 'Jitter', 'ms', -1],
] as const

function Trend({ items }: { items: Entry[] }) {
  const runs = items
    .filter(
      (r) => r.testMode === 'Advanced' && r.downloadMbps != null && !r.partial,
    )
    .reverse()
  if (runs.length < 2) return null
  const values = runs.map((r) => r.downloadMbps!)
  const max = Math.max(...values, 1)
  const min = Math.min(...values)
  // Scale to the observed range so small changes stay visible.
  const low = Math.max(0, min - Math.max((max - min) * 0.5, max * 0.05))
  const points = values
    .map((v, i) =>
      [
        (i * 600) / (values.length - 1),
        56 - ((v - low) * 50) / Math.max(1, max - low),
      ].join(','),
    )
    .join(' ')
  return (
    <figure className="trend">
      <figcaption>
        Download over your last {runs.length} full tests
        <span>
          {min}–{max} Mbps
        </span>
      </figcaption>
      <svg
        viewBox="0 0 600 60"
        preserveAspectRatio="none"
        role="img"
        aria-label={
          'Download speeds, oldest first: ' + values.join(', ') + ' Mbps'
        }
      >
        <polygon
          points={'0,60 ' + points + ' 600,60'}
          fill="currentColor"
          opacity=".1"
        />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    </figure>
  )
}

export function History({
  history,
  hidden,
  metrics,
}: {
  history: ReturnType<typeof useHistory>
  hidden: boolean
  metrics: Metrics
}) {
  const { items, save, record } = history
  // Older entry first, so the change reads as "since then".
  const [a, setA] = useState(1),
    [b, setB] = useState(0)
  const [confirming, confirm] = useState(false)
  const when = (t: string) =>
    new Date(t).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    })
  const value = (v: number | null | undefined) => (v == null ? '—' : v)
  const left = items?.[a] ?? items?.[1]
  const right = items?.[b] ?? items?.[0]
  return (
    <section className="card history">
      <div className="cardHead">
        <h2>
          <Clock3 />
          Connection history
        </h2>
        {items &&
          (confirming ? (
            <div className="confirm" role="group" aria-label="Confirm deletion">
              <span>Delete all {items.length} entries?</span>
              <button
                className="btn danger"
                onClick={() => {
                  save(null)
                  confirm(false)
                }}
              >
                Delete
              </button>
              <button className="btn" onClick={() => confirm(false)} autoFocus>
                Cancel
              </button>
            </div>
          ) : (
            <button className="btn" onClick={() => confirm(true)}>
              <Trash2 />
              Turn off and delete
            </button>
          ))}
      </div>
      {!items ? (
        <>
          <p>
            Save your results in this browser to compare them over time. History
            keeps the latest 20 entries: completed tests, plus a lookup whenever
            your address or provider changes. It includes your public IP and
            provider, and never leaves this device. Turning it off deletes it.
          </p>
          <button className="btn primary" onClick={() => record(metrics, true)}>
            Turn on history
          </button>
        </>
      ) : !items.length ? (
        <p>History is on. Complete a speed test to add your first entry.</p>
      ) : (
        <>
          <Trend items={items} />
          <div className="tableWrap">
            <table>
              <caption className="sr-only">Saved results, newest first</caption>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Type</th>
                  <th scope="col">Download</th>
                  <th scope="col">Upload</th>
                  <th scope="col">Latency</th>
                  <th scope="col">Jitter</th>
                  <th scope="col">Address</th>
                  <th scope="col">Provider</th>
                </tr>
              </thead>
              <tbody>
                {items.map((r, i) => (
                  <tr key={r.time + i}>
                    <td>{when(r.time)}</td>
                    <td>
                      {modeLabel(r.testMode)}
                      {r.partial ? ' (partial)' : ''}
                    </td>
                    <td>
                      {r.downloadMbps == null ? '—' : r.downloadMbps + ' Mbps'}
                    </td>
                    <td>
                      {r.uploadMbps == null ? '—' : r.uploadMbps + ' Mbps'}
                    </td>
                    <td>{r.latencyMs == null ? '—' : r.latencyMs + ' ms'}</td>
                    <td>{r.jitterMs == null ? '—' : r.jitterMs + ' ms'}</td>
                    <td>
                      <code>{hidden ? 'Hidden' : r.ip || '—'}</code>
                    </td>
                    <td>{hidden ? 'Hidden' : r.provider}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {items.length > 1 && left && right && (
            <div className="compareBox">
              <h3>Compare two entries</h3>
              <div className="compareSelect">
                {[a, b].map((id, i) => (
                  <select
                    key={i}
                    aria-label={i ? 'Second entry' : 'First entry'}
                    value={Math.min(id, items.length - 1)}
                    onChange={(e) => (i ? setB : setA)(Number(e.target.value))}
                  >
                    {items.map((r, j) => (
                      <option key={j} value={j}>
                        {when(r.time)} · {modeLabel(r.testMode)}
                      </option>
                    ))}
                  </select>
                ))}
              </div>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Metric</th>
                    <th scope="col">First</th>
                    <th scope="col">Second</th>
                    <th scope="col">Change</th>
                  </tr>
                </thead>
                <tbody>
                  {fields.map(([key, label, unit, better]) => {
                    const x = left[key],
                      y = right[key]
                    const diff =
                      x == null || y == null
                        ? null
                        : Math.round((y - x) * 10) / 10
                    const tone =
                      diff == null || diff === 0
                        ? 'same'
                        : diff * better > 0
                          ? 'better'
                          : 'worse'
                    return (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        <td>
                          {value(x)} {x != null && unit}
                        </td>
                        <td>
                          {value(y)} {y != null && unit}
                        </td>
                        <td data-tone={tone}>
                          {diff == null
                            ? '—'
                            : diff === 0
                              ? 'Same'
                              : (diff > 0 ? '+' : '') + diff + ' ' + unit}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}

export function ExportMenu({
  info,
  metrics,
  hidden,
  notify,
}: {
  info: NetworkInfo | null
  metrics: Metrics
  hidden: boolean
  notify: (s: string) => void
}) {
  const menu = useRef<HTMLDetailsElement>(null)
  const close = () => menu.current?.removeAttribute('open')
  // Close when focus or a click leaves the menu.
  useEffect(() => {
    function outside(e: Event) {
      if (menu.current && !menu.current.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
    }
  }, [])
  return (
    <details
      className="menu"
      ref={menu}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && menu.current?.open) {
          close()
          menu.current.querySelector('summary')?.focus()
        }
      }}
    >
      <summary className="btn">
        <Download />
        Export
        <ChevronDown />
      </summary>
      <div className="menuPanel">
        <p>
          {hidden
            ? 'Downloads contain measurements only.'
            : 'Downloads include your IP and location. Hide details for measurements only.'}
        </p>
        <button
          onClick={async () => {
            close()
            try {
              await downloadPdf(info, metrics, hidden)
            } catch {
              notify('PDF unavailable. Try JSON instead.')
            }
          }}
        >
          <FileText />
          Download PDF report
        </button>
        <button
          onClick={() => {
            close()
            downloadJson(info, metrics, hidden)
          }}
        >
          <FileJson />
          Download JSON
        </button>
        <button
          onClick={async () => {
            close()
            try {
              notify(await shareSummary(metrics))
            } catch (e) {
              if ((e as Error).name !== 'AbortError')
                notify('Sharing unavailable')
            }
          }}
        >
          <Share2 />
          {typeof navigator.share === 'function' ? 'Share' : 'Copy'} summary
          <small>Measurements only</small>
        </button>
      </div>
    </details>
  )
}
