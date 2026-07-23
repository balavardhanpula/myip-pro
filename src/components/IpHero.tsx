import { useEffect, useState } from 'react'
import { Check, Copy, RefreshCw, ShieldAlert, Wifi } from 'lucide-react'

type IpHeroProps = {
  ipv4: string | null
  ipv6: string | null
  latencyMs: number | null
  asn?: string | null
  isp?: string | null
  isProxyOrHosting?: boolean | null
  fetchedAt: string | null
  loading: boolean
  error: string | null
  onCopy: () => Promise<boolean>
  onRefresh: () => void
  onCopied?: () => void
}

function formatCheckedAt(iso: string | null): string {
  if (!iso) return 'Waiting…'
  const then = new Date(iso).getTime()
  const seconds = Math.max(0, Math.round((Date.now() - then) / 1000))
  if (seconds < 8) return 'Checked just now'
  if (seconds < 60) return `Checked ${seconds}s ago`
  const minutes = Math.round(seconds / 60)
  return `Checked ${minutes}m ago`
}

function StatusChip({
  label,
  tone = 'neutral',
}: {
  label: string
  tone?: 'ok' | 'warn' | 'neutral' | 'alert'
}) {
  const toneClass =
    tone === 'ok'
      ? 'border-success/30 bg-success/10 text-success'
      : tone === 'alert'
        ? 'border-danger/30 bg-danger/10 text-danger'
        : tone === 'warn'
          ? 'border-warning/30 bg-warning/10 text-warning'
          : 'border-line bg-soft text-mute'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${toneClass}`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          tone === 'ok'
            ? 'bg-success'
            : tone === 'alert'
              ? 'bg-danger'
              : tone === 'warn'
                ? 'bg-warning'
                : 'bg-mute/70'
        }`}
      />
      {label}
    </span>
  )
}

export function IpHero({
  ipv4,
  ipv6,
  latencyMs,
  asn,
  isp,
  isProxyOrHosting,
  fetchedAt,
  loading,
  error,
  onCopy,
  onRefresh,
  onCopied,
}: IpHeroProps) {
  const [copied, setCopied] = useState(false)
  const [tick, setTick] = useState(0)
  const hasIp = Boolean(ipv4)
  const refreshing = loading && hasIp

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(false), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  useEffect(() => {
    if (!fetchedAt) return
    const timer = window.setInterval(() => setTick((t) => t + 1), 10000)
    return () => window.clearInterval(timer)
  }, [fetchedAt])

  async function handleCopy() {
    const ok = await onCopy()
    if (ok) {
      setCopied(true)
      onCopied?.()
    }
  }

  return (
    <section className="mt-6 sm:mt-8">
      <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-accent uppercase">
          <span className="animate-pulse-dot h-2.5 w-2.5 rounded-full bg-accent" />
          Live Network Diagnostics
        </div>
        {asn ? (
          <span className="font-mono text-xs font-medium text-mute">
            ASN: <span className="text-ink">{asn}</span>
          </span>
        ) : null}
      </div>

      <div
        className={`ip-panel animate-fade-up animate-stagger-1 mt-4 overflow-hidden rounded-2xl ${
          refreshing ? 'ip-panel-refreshing' : ''
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <StatusChip
              label={hasIp ? 'IPv4 Active' : loading ? 'IPv4...' : 'IPv4 —'}
              tone={hasIp ? 'ok' : 'warn'}
            />
            <StatusChip
              label={ipv6 ? 'IPv6 Dual-Stack' : 'IPv6 Single-Stack'}
              tone={ipv6 ? 'ok' : 'neutral'}
            />
            <StatusChip
              label={
                latencyMs != null
                  ? `${latencyMs} ms RTT`
                  : loading
                    ? 'Measuring...'
                    : 'Latency —'
              }
              tone={latencyMs != null ? (latencyMs < 50 ? 'ok' : 'warn') : 'neutral'}
            />
            {isProxyOrHosting ? (
              <StatusChip label="Hosting / VPN IP" tone="alert" />
            ) : null}
          </div>

          <p className="font-mono text-xs text-mute" key={tick}>
            {loading && !hasIp ? 'Detecting...' : formatCheckedAt(fetchedAt)}
          </p>
        </div>

        <div className="px-5 py-6 sm:px-8 sm:py-8">
          {loading && !hasIp ? (
            <div className="space-y-4" aria-live="polite" aria-busy="true">
              <div className="h-12 w-72 max-w-full animate-pulse rounded-lg bg-soft sm:h-16 sm:w-[26rem]" />
              <div className="h-4 w-48 animate-pulse rounded bg-soft" />
            </div>
          ) : error && !hasIp ? (
            <div>
              <div className="flex items-center gap-2 text-danger font-medium">
                <ShieldAlert size={18} />
                <span>Could not detect public IP address</span>
              </div>
              <p className="mt-2 max-w-lg text-sm text-mute">{error}</p>
              <button
                type="button"
                onClick={onRefresh}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-[#041018] shadow-[0_0_24px_var(--glow)] transition hover:bg-accent-dim"
              >
                <RefreshCw size={16} />
                Retry Connection
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-4">
                <span className="text-[11px] font-semibold tracking-widest text-mute uppercase">
                  Public IPv4 Address
                </span>
                <span className="hidden text-xs text-mute sm:inline-flex items-center gap-1.5 font-mono">
                  <kbd className="rounded border border-line bg-soft px-1.5 py-0.5 text-[10px]">C</kbd>
                  to copy
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-4">
                <p
                  key={ipv4 ?? 'empty'}
                  className="font-mono text-3xl font-bold tracking-tight text-ink sm:text-5xl md:text-6xl"
                >
                  {ipv4 ?? '—'}
                </p>

                {isp ? (
                  <div className="flex items-center gap-2 text-xs font-medium text-mute">
                    <Wifi size={14} className="text-accent" />
                    <span>{isp}</span>
                  </div>
                ) : null}
              </div>

              <div className="mt-6 flex items-center justify-between gap-3 border-t border-line/80 pt-4">
                <div className="flex items-center gap-3">
                  <span className="shrink-0 font-mono text-xs font-semibold tracking-wider text-mute uppercase">
                    IPv6
                  </span>
                  <span className="font-mono text-xs break-all text-ink/90 sm:text-sm">
                    {loading && !ipv6 ? 'Scanning...' : ipv6 ?? 'Not active on current interface'}
                  </span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  disabled={!ipv4}
                  className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-2.5 text-sm font-semibold text-[#041018] shadow-[0_0_28px_var(--glow)] transition hover:bg-accent-dim disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Copied to Clipboard!' : 'Copy IPv4 Address'}
                </button>

                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-xl border border-line bg-soft/60 px-4 py-2.5 text-sm font-semibold text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-60"
                >
                  <RefreshCw size={16} className={loading ? 'animate-spin' : undefined} />
                  Refresh Diagnostics
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
