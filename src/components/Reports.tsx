import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, Share2, Clock3, Trash2 } from 'lucide-react'
import { safeReport, type Metrics } from '../lib/metrics'
import type { NetworkInfo } from '../lib/fetchNetworkInfo'
const key = 'myip-sessions-v1'
type Entry = ReturnType<typeof safeReport> & {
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
export function History({
  history,
  hidden,
  info,
  metrics,
}: {
  history: ReturnType<typeof useHistory>
  hidden: boolean
  info: NetworkInfo | null
  metrics: Metrics
}) {
  const { items, save, record } = history
  const [a, setA] = useState(0),
    [b, setB] = useState(1)
  return (
    <section className="card">
      <h2>
        <Clock3 />
        Connection history
      </h2>
      <p>
        Opt in to save your public IP, provider, timestamps and measurements in
        this browser. Keeps the latest 20 entries: completed tests, plus a
        lookup whenever your address or provider changes. Turning it off deletes
        the history.
      </p>
      {hidden ? (
        <p>Reveal private details to manage history.</p>
      ) : !items ? (
        <button
          className="btn"
          onClick={() => (info ? record(metrics, true) : save([]))}
        >
          Enable local history
        </button>
      ) : (
        <>
          <button className="btn" onClick={() => save(null)}>
            <Trash2 />
            Turn off and delete
          </button>
          {items.length < 2 ? (
            <p>
              Complete a speed test to compare two sessions. A new entry is also
              added when your address or provider changes.
            </p>
          ) : (
            <div className="compare">
              {[a, b].map((id, i) => {
                const row = items[id] ?? items[i]
                return (
                  <div key={i}>
                    <select
                      aria-label={'Session ' + (i + 1)}
                      value={items.indexOf(row)}
                      onChange={(e) =>
                        (i ? setB : setA)(Number(e.target.value))
                      }
                    >
                      {items.map((r, j) => (
                        <option key={j} value={j}>
                          {j + 1}. {new Date(r.time).toLocaleString()}
                        </option>
                      ))}
                    </select>
                    <p>
                      {row.ip || '—'}
                      <br />
                      {row.provider}
                    </p>
                    <p>
                      {row.testMode ?? 'Lookup'}
                      {row.partial ? ' (partial)' : ''} · Latency{' '}
                      {row.latencyMs ?? '—'} ms · Jitter {row.jitterMs ?? '—'}{' '}
                      ms
                    </p>
                    <p>
                      ↓ {row.downloadMbps ?? '—'} Mbps · ↑{' '}
                      {row.uploadMbps ?? '—'} Mbps
                    </p>
                  </div>
                )
              })}
            </div>
          )}
        </>
      )}
    </section>
  )
}
export function Reports({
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
  const summary = safeReport(metrics)
  const report = hidden ? summary : { ...info, ...summary }
  const lines = Object.entries(summary).map(
    ([k, v], i) =>
      [
        'Idle latency',
        'Jitter',
        'Download',
        'Upload',
        'Test mode',
        'Download latency',
        'Upload latency',
      ][i] +
      ': ' +
      (v == null
        ? 'Unavailable'
        : v + (k === 'testMode' ? '' : k.endsWith('Ms') ? ' ms' : ' Mbps')),
  )
  async function share() {
    const text = ['MyIP Pro | Connection results', ...lines].join('\n')
    try {
      if (navigator.share) await navigator.share({ text })
      else {
        await navigator.clipboard.writeText(text)
        notify('Redacted report copied')
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') notify('Sharing unavailable')
    }
  }
  async function pdf() {
    try {
      const { jsPDF } = await import('jspdf')
      const doc = new jsPDF()
      doc.setFillColor(12, 30, 43).rect(0, 0, 210, 44, 'F')
      doc.setTextColor(94, 225, 250).setFontSize(21).text('MyIP Pro', 16, 20)
      doc
        .setTextColor(255)
        .setFontSize(12)
        .text(
          hidden ? 'Redacted connection summary' : 'Connection report',
          16,
          32,
        )
      const rows = hidden
        ? lines
        : [
            ...lines,
            'IPv4: ' + (info?.ipv4 ?? 'Unavailable'),
            'IPv6: ' + (info?.ipv6 ?? 'Unavailable'),
            'Provider: ' + (info?.isp ?? 'Unavailable'),
            'ASN: ' + (info?.asn ?? 'Unavailable'),
            'Approximate location: ' +
              ([info?.city, info?.country].filter(Boolean).join(', ') ||
                'Unavailable'),
            'Browser: ' + info?.device.browser,
            'System: ' + info?.device.os,
            'Checked: ' + info?.fetchedAt,
          ]
      doc.setTextColor(25, 45, 59).setFontSize(12)
      let y = 61
      for (const row of rows) {
        const text = doc.splitTextToSize(row, 175)
        doc.text(text, 16, y)
        y += 8 + text.length * 5
      }
      doc.save('myip-report.pdf')
    } catch {
      notify('PDF unavailable. Try JSON instead.')
    }
  }
  function json() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = 'myip-report.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <section className="card">
      <h2>
        <Download />
        Reports
      </h2>
      <p>
        {hidden
          ? 'Downloads contain measurements only.'
          : 'Downloads include identifying details. Hide details for redacted files.'}{' '}
        Sharing always includes measurements only.
      </p>
      <div className="actions">
        <button className="btn" onClick={pdf}>
          PDF
        </button>
        <button className="btn" onClick={json}>
          JSON
        </button>
        <button className="btn" onClick={share}>
          <Share2 />
          {typeof navigator.share === 'function' ? 'Share' : 'Copy'} summary
        </button>
      </div>
    </section>
  )
}
