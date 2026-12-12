import {
  Globe2,
  RefreshCw,
  Zap,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Clock,
  Trophy,
} from 'lucide-react'
import { DNS_SERVERS, fastest, type DnsPingResult } from '../lib/dnsBenchmark'

const statusText: Record<DnsPingResult['status'], string> = {
  'ultra-fast': 'Very fast',
  good: 'Good',
  slow: 'Slow',
  failed: 'Failed',
  timeout: 'Timed out',
}
const statusIcon = {
  'ultra-fast': Zap,
  good: CheckCircle2,
  slow: AlertTriangle,
  failed: XCircle,
  timeout: Clock,
}

export function DnsBenchmarkPanel({
  results,
  testing,
  onRun,
}: {
  results: DnsPingResult[] | null
  testing: boolean
  onRun: () => void
}) {
  const best = results ? fastest(results) : null
  const max = Math.max(150, ...(results ?? []).map((r) => r.latencyMs ?? 0))
  return (
    <section className="card dns">
      <div className="cardHead">
        <h2>
          <Globe2 />
          Encrypted DNS benchmark
        </h2>
        <button className="btn" onClick={onRun} disabled={testing}>
          <RefreshCw className={testing ? 'animate-spin' : ''} />
          {testing
            ? 'Measuring…'
            : results
              ? 'Re-run benchmark'
              : 'Run benchmark'}
        </button>
      </div>
      <p>
        How quickly popular DNS-over-HTTPS resolvers answer from your browser.
        Each result is the median of 4 lookups after a warm-up.
      </p>
      <ul className="resolvers" aria-busy={testing}>
        {(
          results ??
          DNS_SERVERS.map((s) => ({ ...s, latencyMs: null, status: null }))
        ).map((r) => {
          const status = r.status as DnsPingResult['status'] | null
          const Icon = status ? statusIcon[status] : null
          const failed = status === 'failed' || status === 'timeout'
          return (
            <li key={r.id} data-status={status ?? 'pending'}>
              <div className="resolverName">
                <strong>
                  {r.name}
                  {best === r.id && (
                    <span className="badge">
                      <Trophy aria-hidden="true" />
                      Fastest
                    </span>
                  )}
                </strong>
                <small>
                  <code>{r.ip}</code> · {r.note}
                </small>
              </div>
              <div className="resolverBar" aria-hidden="true">
                <div
                  style={{
                    width:
                      r.latencyMs != null
                        ? Math.max(4, (r.latencyMs / max) * 100) + '%'
                        : '0%',
                  }}
                />
              </div>
              <div className="resolverValue">
                {testing && !results ? (
                  <span className="skeleton" />
                ) : status ? (
                  <>
                    {Icon && <Icon aria-hidden="true" />}
                    <span>
                      {failed ? statusText[status] : r.latencyMs + ' ms'}
                      <small>
                        {failed ? 'From this browser' : statusText[status]}
                      </small>
                    </span>
                  </>
                ) : (
                  '—'
                )}
              </div>
            </li>
          )
        })}
      </ul>
      <details>
        <summary>What does this measure?</summary>
        <p>
          Each resolver&apos;s HTTPS DNS API, measured from your browser. One
          untimed lookup opens the connection first, so connection setup is
          excluded. Under 35 ms is very fast and over 120 ms is slow. It does
          not test the DNS resolver your device is configured to use, and it is
          not a DNS leak test. &quot;Failed&quot; can mean a network, firewall
          or browser extension blocked the request.
        </p>
      </details>
    </section>
  )
}
