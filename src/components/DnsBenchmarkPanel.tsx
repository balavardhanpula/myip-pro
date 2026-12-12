import { useState, useCallback, useEffect } from 'react'
import { Activity, Play, Zap, CheckCircle2, AlertTriangle, XCircle } from 'lucide-react'
import { runDnsBenchmark, type DnsPingResult } from '../lib/dnsBenchmark'

export function DnsBenchmarkPanel() {
  const [results, setResults] = useState<DnsPingResult[]>([])
  const [testing, setTesting] = useState(false)
  const [testedOnce, setTestedOnce] = useState(false)

  const executeBenchmark = useCallback(async () => {
    setTesting(true)
    try {
      const data = await runDnsBenchmark()
      setResults(data)
      setTestedOnce(true)
    } finally {
      setTesting(false)
    }
  }, [])

  useEffect(() => {
    void executeBenchmark()
  }, [executeBenchmark])

  return (
    <div className="hud-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent">
            <Activity size={18} />
          </div>
          <div>
            <h3 className="font-display font-semibold tracking-tight text-ink sm:text-lg">
              Encrypted DNS Resolver Benchmark
            </h3>
            <p className="text-xs text-mute">
              Median of 4 warm DNS-over-HTTPS lookups from your browser
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void executeBenchmark()}
          disabled={testing}
          className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-semibold text-accent transition hover:bg-accent hover:text-[#041018] disabled:opacity-50"
        >
          <Play size={13} className={testing ? 'animate-spin' : undefined} />
          {testing ? 'Benchmarking…' : 'Run Ping Test'}
        </button>
      </div>

      <div className="mt-5 space-y-3">
        {!testedOnce && testing ? (
          <div className="space-y-3">
            {Array.from({ length: 2 }).map((_, i) => (
              <div key={i} className="h-12 w-full animate-pulse rounded-xl bg-soft" />
            ))}
          </div>
        ) : (
          results.map((res) => {
            const isFast = res.status === 'ultra-fast'
            const isSlow = res.status === 'slow'
            const isUnreachable = res.status === 'unreachable'

            const badgeColor = isUnreachable
              ? 'border-danger/30 bg-danger/10 text-danger'
              : isFast
                ? 'border-success/30 bg-success/10 text-success'
                : isSlow
                  ? 'border-warning/30 bg-warning/10 text-warning'
                  : 'border-accent/30 bg-accent/10 text-accent'

            const barWidth = res.latencyMs
              ? `${Math.min(100, Math.max(8, (res.latencyMs / 180) * 100))}%`
              : '0%'

            return (
              <div
                key={res.id}
                className="flex flex-col gap-2 rounded-xl border border-line bg-soft/40 p-3.5 transition hover:border-line/80 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  {isUnreachable ? (
                    <XCircle size={16} className="text-danger shrink-0" />
                  ) : isFast ? (
                    <Zap size={16} className="text-success shrink-0" />
                  ) : isSlow ? (
                    <AlertTriangle size={16} className="text-warning shrink-0" />
                  ) : (
                    <CheckCircle2 size={16} className="text-accent shrink-0" />
                  )}
                  <div>
                    <p className="text-sm font-medium text-ink">
                      {res.name}{' '}
                      <span className="font-mono text-xs text-mute">({res.ip})</span>
                    </p>
                    <p className="text-[11px] text-mute">{res.region} · {res.provider}</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 sm:w-56 sm:justify-end">
                  <div className="hidden flex-1 rounded-full bg-line/60 h-2 overflow-hidden sm:block">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isFast ? 'bg-success' : isSlow ? 'bg-warning' : 'bg-accent'
                      }`}
                      style={{ width: barWidth }}
                    />
                  </div>

                  <span
                    className={`inline-flex shrink-0 items-center rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${badgeColor}`}
                  >
                    {res.latencyMs != null ? `${res.latencyMs} ms` : 'Timeout'}
                  </span>
                </div>
              </div>
            )
          })
        )}
      </div>

      <p className="mt-4 border-t border-line pt-4 text-[11px] leading-relaxed text-mute">
        This measures each provider&apos;s HTTPS DNS API from your browser. One untimed lookup
        opens the connection first, so the result is the median of 4 lookups without connection
        setup. It does not test your operating system&apos;s configured DNS resolver or ICMP ping.
      </p>
    </div>
  )
}
