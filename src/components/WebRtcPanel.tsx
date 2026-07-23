import { ShieldCheck, ShieldAlert, ShieldX, RefreshCw, Cpu, Lock } from 'lucide-react'
import type { WebRtcResult } from '../lib/webrtcLeak'

type WebRtcPanelProps = {
  webrtc: WebRtcResult | null | undefined
  loading?: boolean
  onRecheck?: () => void
}

export function WebRtcPanel({ webrtc, loading, onRecheck }: WebRtcPanelProps) {
  const isLeaking = webrtc?.leaking ?? false
  const isSupported = webrtc?.supported ?? true

  return (
    <div className="hud-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2.5">
          <div
            className={`flex h-9 w-9 items-center justify-center rounded-xl ${
              isLeaking
                ? 'bg-danger/15 text-danger'
                : !isSupported
                  ? 'bg-mute/15 text-mute'
                  : 'bg-success/15 text-success'
            }`}
          >
            {isLeaking ? (
              <ShieldAlert size={18} />
            ) : !isSupported ? (
              <ShieldX size={18} />
            ) : (
              <ShieldCheck size={18} />
            )}
          </div>
          <div>
            <h3 className="font-display font-semibold tracking-tight text-ink sm:text-lg">
              WebRTC Leak Security Test
            </h3>
            <p className="text-xs text-mute">Browser real-time communication privacy check</p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRecheck}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-soft/60 px-3 py-1.5 text-xs font-medium text-ink transition hover:border-accent/40 hover:text-accent disabled:opacity-50"
        >
          <RefreshCw size={13} className={loading ? 'animate-spin' : undefined} />
          Scan WebRTC
        </button>
      </div>

      <div className="mt-5 space-y-4">
        {loading ? (
          <div className="space-y-3">
            <div className="h-4 w-48 animate-pulse rounded bg-soft" />
            <div className="h-10 w-full animate-pulse rounded-lg bg-soft" />
          </div>
        ) : !webrtc ? (
          <div className="rounded-xl border border-line bg-soft/40 p-4 text-sm text-mute">
            <p className="font-medium text-ink">WebRTC has not been evaluated yet.</p>
            <p className="mt-1">
              Run the privacy scan to check whether the browser exposes local network addresses.
            </p>
          </div>
        ) : (
          <>
            <div
              className={`flex items-start gap-3 rounded-xl border p-3.5 ${
                isLeaking
                  ? 'border-danger/30 bg-danger/10 text-danger'
                  : !isSupported
                    ? 'border-line bg-soft/50 text-mute'
                    : 'border-success/30 bg-success/10 text-success'
              }`}
            >
              <div className="mt-0.5 shrink-0">
                {isLeaking ? (
                  <ShieldAlert size={16} />
                ) : !isSupported ? (
                  <ShieldX size={16} />
                ) : (
                  <ShieldCheck size={16} />
                )}
              </div>
              <div className="text-xs sm:text-sm">
                <p className="font-medium">
                  {isLeaking
                    ? '⚠️ WebRTC Leak Detected'
                    : !isSupported
                      ? 'WebRTC Disabled'
                      : '✅ Pass — No WebRTC IP Leaks Detected'}
                </p>
                <p className="mt-1 opacity-90">{webrtc?.statusMessage}</p>
              </div>
            </div>

            {webrtc?.localIps && webrtc.localIps.length > 0 ? (
              <div className="rounded-xl border border-line bg-soft/40 p-3.5">
                <div className="flex items-center justify-between text-xs text-mute">
                  <span className="font-medium uppercase tracking-wider text-ink/80">
                    Exposed LAN / Private Addresses
                  </span>
                  <span className="flex items-center gap-1">
                    <Cpu size={12} />
                    {webrtc.localIps.length} candidate(s)
                  </span>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {webrtc.localIps.map((ip) => (
                    <span
                      key={ip}
                      className="rounded-lg border border-danger/25 bg-danger/10 px-2.5 py-1 font-mono text-xs font-medium text-danger"
                    >
                      {ip}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-soft/30 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-mute">
                  ICE Candidate Telemetry
                </p>
                <p className="mt-1 font-mono text-base font-semibold text-ink">
                  {webrtc?.candidatesCount ?? 0} gathered
                </p>
              </div>
              <div className="rounded-xl border border-line bg-soft/30 p-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-mute">
                  STUN Protocol Status
                </p>
                <p
                  className={`mt-1 flex items-center gap-1.5 text-xs font-medium ${
                    isSupported ? 'text-success' : 'text-mute'
                  }`}
                >
                  <Lock size={13} />
                  {isSupported ? 'STUN/ICE Active' : 'Not available'}
                </p>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
