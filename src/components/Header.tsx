import { ThemeToggle } from './ThemeToggle'
import { ShieldCheck, Activity, Terminal, LayoutGrid } from 'lucide-react'
import type { WebRtcStatus } from '../lib/diagnosticStatus'

export type TabId = 'overview' | 'webrtc' | 'dns' | 'cli'

type HeaderProps = {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  activeTab: TabId
  onSelectTab: (tab: TabId) => void
  webrtcStatus: WebRtcStatus
}

export function Header({
  theme,
  onToggleTheme,
  activeTab,
  onSelectTab,
  webrtcStatus,
}: HeaderProps) {
  const webrtcTone =
    webrtcStatus === 'warning'
      ? 'bg-danger'
      : webrtcStatus === 'safe'
        ? 'bg-success'
        : webrtcStatus === 'checking'
          ? 'animate-pulse bg-accent'
          : 'bg-mute'
  const webrtcLabel =
    webrtcStatus === 'warning'
      ? 'WebRTC warning detected'
      : webrtcStatus === 'safe'
        ? 'WebRTC scan passed'
        : webrtcStatus === 'checking'
          ? 'WebRTC scan in progress'
          : webrtcStatus === 'unavailable'
            ? 'WebRTC unavailable'
            : 'WebRTC not yet evaluated'

  return (
    <header className="flex flex-col gap-4 border-b border-line pb-5">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-accent/30 bg-accent/10 shadow-[0_0_16px_var(--glow)]"
            aria-hidden="true"
          >
            <svg viewBox="0 0 32 32" className="h-6 w-6 text-accent" fill="none">
              <path
                d="M16 2.5L27.5 9v14L16 29.5 4.5 23V9L16 2.5z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <circle cx="16" cy="16" r="3.5" className="animate-pulse-dot fill-accent" />
            </svg>
          </span>

          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
                MyIP <span className="text-accent">Pro</span>
              </h1>
              <span className="rounded-md border border-accent/40 bg-accent/10 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-accent uppercase">
                Console
              </span>
            </div>
            <p className="text-xs text-mute">Network Intelligence & Privacy Suite</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
      </div>

      <nav className="grid grid-cols-2 gap-1.5 pt-2 sm:flex sm:items-center" aria-label="Console Views">
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          aria-pressed={activeTab === 'overview'}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'overview'
              ? 'hud-tab-active'
              : 'border-transparent text-mute hover:border-line hover:text-ink'
          }`}
        >
          <LayoutGrid size={14} />
          Overview
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('webrtc')}
          aria-pressed={activeTab === 'webrtc'}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'webrtc'
              ? 'hud-tab-active'
              : 'border-transparent text-mute hover:border-line hover:text-ink'
          }`}
        >
          <ShieldCheck size={14} />
          Privacy & WebRTC
          <span className={`h-2 w-2 rounded-full ${webrtcTone}`} aria-hidden="true" />
          <span className="sr-only">{webrtcLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('dns')}
          aria-pressed={activeTab === 'dns'}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'dns'
              ? 'hud-tab-active'
              : 'border-transparent text-mute hover:border-line hover:text-ink'
          }`}
        >
          <Activity size={14} />
          DNS Benchmark
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('cli')}
          aria-pressed={activeTab === 'cli'}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
            activeTab === 'cli'
              ? 'hud-tab-active'
              : 'border-transparent text-mute hover:border-line hover:text-ink'
          }`}
        >
          <Terminal size={14} />
          CLI Commands
        </button>
      </nav>
    </header>
  )
}
