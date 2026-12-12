import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Network,
  MapPin,
  Shield,
  LayoutGrid,
  Gauge,
  History as Clock,
  Terminal,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Copy,
  RefreshCw,
  ArrowUpRight,
  Monitor,
  Activity,
  Globe2,
  ChevronRight,
} from 'lucide-react'
import { Speed, Plot, type Phase } from './components/Speed'
import { Reports, History, useHistory } from './components/Reports'
import { stats, type Metrics } from './lib/metrics'
const tabs = [
  ['overview', 'Overview', LayoutGrid],
  ['speed', 'Speed test', Gauge],
  ['webrtc', 'Privacy', Shield],
  ['dns', 'DNS', Globe2],
  ['cli', 'Commands', Terminal],
  ['history', 'History', Clock],
] as const
type TabId = (typeof tabs)[number][0]
import { WebRtcPanel } from './components/WebRtcPanel'
import { DnsBenchmarkPanel } from './components/DnsBenchmarkPanel'
import { CliExportPanel } from './components/CliExportPanel'
import { Toast } from './components/Toast'
import { CommandMenu } from './components/CommandMenu'
import { Globe as GlobeComponent } from './components/Globe'

import {
  fetchNetworkInfo,
  NetworkFetchError,
  type NetworkInfo,
} from './lib/fetchNetworkInfo'
import { getDeviceInfo } from './lib/parseUserAgent'
import { checkWebRtcLeaks, type WebRtcResult } from './lib/webrtcLeak'
import { shouldHandleCopyShortcut } from './lib/diagnosticStatus'

type Theme = 'dark' | 'light'

function getInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem('myip-pro-theme')
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    /* ignore */
  }
  return 'dark'
}

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const [activeTab, setActiveTab] = useState<TabId>('overview')
  const [info, setInfo] = useState<NetworkInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [webrtc, setWebrtc] = useState<WebRtcResult | null>(null)
  const [webrtcScanning, setWebrtcScanning] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [toastVisible, setToastVisible] = useState(false)
  const [toastMessage, setToastMessage] = useState('Copied to clipboard')
  const [hidden, hide] = useState(() => {
    try {
      return localStorage.getItem('myip-hidden') === '1'
    } catch {
      return false
    }
  })
  // `metrics` is the speed test shown on the Speed tab, possibly in progress.
  // `lastRun` is the latest completed test, the only one exported or saved.
  const [metrics, setMetrics] = useState<Metrics>({ samples: [] })
  const [lastRun, setLastRun] = useState<Metrics | null>(null)
  const [speedPhase, setSpeedPhase] = useState<Phase>('ready')
  const guard = useRef(false)
  const toastTimer = useRef<number | undefined>(undefined)

  const initialWebRtcScanStarted = useRef(false)
  const device = getDeviceInfo()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#0b0e12' : '#f8fafc')
    try {
      localStorage.setItem('myip-pro-theme', theme)
    } catch {
      /* ignore */
    }
  }, [theme])

  const load = useCallback(async () => {
    if (guard.current) return
    guard.current = true
    setLoading(true)
    setInfo(null)
    setError(null)
    try {
      const result = await fetchNetworkInfo(getDeviceInfo())
      setInfo(result)
    } catch (err) {
      const message =
        err instanceof NetworkFetchError
          ? err.message
          : 'Something went wrong while fetching network info.'
      setError(message)
    } finally {
      guard.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCopyIp = useCallback(async () => {
    const ip = hidden ? null : (info?.ipv4 ?? info?.ipv6)
    if (!ip) return false
    try {
      await navigator.clipboard.writeText(ip)
      return true
    } catch {
      return false
    }
  }, [info, hidden])

  const showToast = useCallback((msg = 'Copied to clipboard') => {
    setToastMessage(msg)
    setToastVisible(true)
    window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToastVisible(false), 1800)
  }, [])

  const scanWebRtc = useCallback(
    async (announce = true) => {
      setWebrtcScanning(true)
      try {
        const webrtcResult = await checkWebRtcLeaks()
        setWebrtc(webrtcResult)
        if (announce) showToast('WebRTC privacy scan complete')
      } finally {
        setWebrtcScanning(false)
      }
    },
    [showToast],
  )

  useEffect(() => {
    if (initialWebRtcScanStarted.current) return
    initialWebRtcScanStarted.current = true
    void scanWebRtc(false)
  }, [scanWebRtc])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const targetIsEditable = Boolean(
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable),
      )
      const hasSelection = Boolean(window.getSelection()?.toString())
      if (
        !shouldHandleCopyShortcut({
          key: event.key,
          ctrlKey: event.ctrlKey,
          metaKey: event.metaKey,
          altKey: event.altKey,
          shiftKey: event.shiftKey,
          targetIsEditable,
          hasSelection,
        })
      ) {
        return
      }

      event.preventDefault()
      void handleCopyIp().then((ok) => {
        if (ok) showToast('IP address copied!')
      })
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleCopyIp, showToast])

  const history = useHistory(info, showToast)
  const address = info?.ipv4 ?? info?.ipv6
  const location = [info?.city, info?.region, info?.country]
    .filter(Boolean)
    .join(', ')
  // Overview and reports use the last completed test, else the quick check.
  const quick: Metrics = { samples: info?.latencySamples ?? [] }
  const reportMetrics = lastRun ?? quick
  const { latency, jitter } = stats(reportMetrics.samples)
  const speedRunning = ['ping', 'down', 'up'].includes(speedPhase)
  const toggle = () => setTheme(theme === 'dark' ? 'light' : 'dark')
  const coords =
    info?.latitude != null && info.longitude != null
      ? info.latitude + ', ' + info.longitude
      : null
  function mask() {
    hide(!hidden)
    try {
      localStorage.setItem('myip-hidden', hidden ? '0' : '1')
    } catch {}
  }
  function copy() {
    if (hidden) {
      showToast('Reveal details first')
      return
    }
    void handleCopyIp().then((ok) =>
      showToast(ok ? 'Address copied' : 'Copy unavailable'),
    )
  }
  function details(rows: (string | null | undefined)[][]) {
    return (
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{hidden ? '••••••' : loading ? '…' : v || 'Unavailable'}</dd>
          </div>
        ))}
      </dl>
    )
  }
  return (
    <div className="shell">
      <header className="top">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          MyIP <b>Pro</b>
        </div>
        <nav>
          {tabs.map(([id, title, Icon]) => (
            <button
              key={id}
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={() => setActiveTab(id)}
            >
              <Icon />
              {title}
            </button>
          ))}
        </nav>
        <button
          className="btn"
          aria-pressed={hidden}
          onClick={mask}
          title={hidden ? 'Reveal details' : 'Hide details'}
        >
          {hidden ? <Eye /> : <EyeOff />}
          {hidden ? 'Reveal' : 'Hide'}
          <span> details</span>
        </button>
        {speedRunning && activeTab !== 'speed' && (
          <button
            className="btn runPill"
            onClick={() => setActiveTab('speed')}
            title="Return to the running speed test"
          >
            <i className="signalDot" aria-hidden="true" />
            Speed test running
          </button>
        )}
        <button className="btn" onClick={toggle} title="Switch theme">
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
      </header>
      <CommandMenu
        theme={theme}
        onToggleTheme={toggle}
        onSelectTab={setActiveTab}
        onRefresh={() => {
          setActiveTab('overview')
          void load()
        }}
        onCopyIp={copy}
      />
      <main className="stack">
        {error && (
          <div className="notice" role="alert">
            {error}
            <button className="btn" onClick={load}>
              Retry
            </button>
          </div>
        )}
        {/* Kept mounted so a running test survives tab changes. */}
        <div className="view" hidden={activeTab !== 'speed'}>
          <Speed
            previous={history.items?.find(
              (row) =>
                row.testMode === metrics.mode &&
                row.runId !== metrics.runId &&
                row.downloadMbps != null &&
                !row.partial,
            )}
            data={metrics}
            set={setMetrics}
            done={(m) => {
              setLastRun(m)
              history.record(m)
            }}
            onPhase={setSpeedPhase}
          />
        </div>
        {activeTab !== 'speed' && (
          <div key={activeTab} className="view">
            {activeTab === 'overview' && (
              <>
                <section className="hero">
                  <div className="identity">
                    <div className="eyebrow">
                      <span
                        className={'pulse ' + (!address ? 'waiting' : '')}
                      />
                      {loading
                        ? 'Checking connection'
                        : address
                          ? 'Public ' +
                            (info?.ipv4 ? 'IPv4' : 'IPv6') +
                            ' address'
                          : 'Address unavailable'}
                    </div>
                    <h1
                      className={
                        loading
                          ? 'skeleton'
                          : !info?.ipv4 && !hidden
                            ? 'v6'
                            : ''
                      }
                    >
                      {loading
                        ? ' '
                        : hidden
                          ? '•••.•••.•••.•••'
                          : address || '—'}
                    </h1>
                    <div className="ip6">
                      {info?.ipv4 || !address ? 'IPv6' : 'IPv4'}{' '}
                      <code>
                        {hidden
                          ? 'Hidden'
                          : loading
                            ? 'Checking…'
                            : info?.ipv4 && info.ipv6
                              ? info.ipv6
                              : 'Not detected'}
                      </code>
                    </div>
                    <div className="actions">
                      <button
                        className="btn primary"
                        disabled={!address || hidden}
                        onClick={copy}
                      >
                        <Copy />
                        Copy IP
                      </button>
                      <button className="btn" disabled={loading} onClick={load}>
                        <RefreshCw className={loading ? 'animate-spin' : ''} />
                        Refresh
                      </button>
                    </div>
                    <div className="place">
                      <MapPin />
                      <div>
                        <strong>
                          {hidden
                            ? 'Location hidden'
                            : location ||
                              (loading ? 'Locating…' : 'Location unavailable')}
                        </strong>
                        <small>
                          {info?.geoError && !hidden
                            ? info.geoError
                            : 'Approximate IP location'}
                        </small>
                      </div>
                      {!hidden && coords && (
                        <a
                          title="View on OpenStreetMap"
                          target="_blank"
                          rel="noreferrer"
                          href={
                            'https://www.openstreetmap.org/?mlat=' +
                            info?.latitude +
                            '&mlon=' +
                            info?.longitude
                          }
                        >
                          <ArrowUpRight />
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="map">
                    <GlobeComponent
                      key={String(hidden) + info?.fetchedAt}
                      latitude={hidden ? null : (info?.latitude ?? null)}
                      longitude={hidden ? null : (info?.longitude ?? null)}
                    />
                    <small>Drag to rotate · Double-click to reset</small>
                  </div>
                </section>
                <div className="cards">
                  <section className="card">
                    <h2>
                      <Network />
                      Network
                    </h2>
                    {details([
                      ['Provider', info?.isp],
                      ['Organization', info?.org],
                      ['ASN', info?.asn],
                      ['Timezone', info?.timezone],
                      [
                        'Proxy / hosting',
                        info?.isProxyOrHosting == null
                          ? 'Unknown'
                          : info.isProxyOrHosting
                            ? 'Flagged'
                            : 'Not flagged',
                      ],
                    ])}
                    {!hidden && coords && (
                      <button
                        className="link"
                        onClick={() =>
                          navigator.clipboard.writeText(coords).then(
                            () => showToast('Coordinates copied'),
                            () => showToast('Copy unavailable'),
                          )
                        }
                      >
                        Copy coordinates <Copy />
                      </button>
                    )}
                  </section>
                  <section className="card">
                    <h2>
                      <Activity />
                      Performance
                    </h2>
                    <div className="numbers">
                      {[latency, jitter].map((n, i) => (
                        <div key={i}>
                          {i ? 'Jitter' : 'Latency'}
                          <strong>
                            {n ?? '—'} {n != null && <small>ms</small>}
                          </strong>
                        </div>
                      ))}
                    </div>
                    {reportMetrics.samples.length > 1 ? (
                      <>
                        <Plot values={reportMetrics.samples} />
                        <small className="caption">
                          {lastRun
                            ? 'From your last speed test'
                            : 'Quick check · ' +
                              reportMetrics.samples.length +
                              ' warm round trips to Cloudflare'}
                        </small>
                      </>
                    ) : (
                      <p>
                        Run a test to chart response times and measure download
                        and upload speeds.
                      </p>
                    )}
                    <button
                      className="link"
                      onClick={() => setActiveTab('speed')}
                    >
                      Open speed test <ChevronRight />
                    </button>
                  </section>
                  <section className="card">
                    <h2>
                      <Monitor />
                      Device
                    </h2>
                    {details([
                      ['Browser', device.browser],
                      ['System', device.os],
                      ['Display', device.screen],
                      ['Language', device.language],
                      [
                        'Touch',
                        device.touchSupport ? 'Supported' : 'Not detected',
                      ],
                    ])}
                    {!hidden && (
                      <details>
                        <summary>More details</summary>
                        {details([
                          [
                            'CPU threads',
                            String(device.hardwareConcurrency ?? 'Unknown'),
                          ],
                          ['Memory', device.deviceMemory],
                          ['Platform', device.platform],
                          ['User agent', device.userAgent],
                        ])}
                      </details>
                    )}
                  </section>
                </div>
                {info && (
                  <Reports
                    info={{ ...info, webrtc }}
                    metrics={reportMetrics}
                    hidden={hidden}
                    notify={showToast}
                  />
                )}
              </>
            )}
            {activeTab === 'history' && (
              <History
                history={history}
                hidden={hidden}
                info={info}
                metrics={reportMetrics}
              />
            )}
            {activeTab === 'dns' && <DnsBenchmarkPanel />}
            {activeTab === 'cli' && (
              <CliExportPanel onCopied={() => showToast('Command copied')} />
            )}
            {activeTab === 'webrtc' && (
              <WebRtcPanel
                hidden={hidden}
                webrtc={webrtc}
                loading={webrtcScanning}
                onRecheck={() => scanWebRtc()}
                seen={[info?.ipv4, info?.ipv6]}
              />
            )}
          </div>
        )}
      </main>
      <footer>
        <span>
          {info
            ? 'Checked ' + new Date(info.fetchedAt).toLocaleTimeString()
            : loading
              ? 'Checking…'
              : 'Offline or unavailable'}
        </span>
        <details>
          <summary>About your data</summary>Lookups contact ipify, ipwho.is,
          Cloudflare and Google. Hiding details masks this screen and downloads.
          Network requests still expose your IP to providers. History is
          optional and stored on this device. Map data from Natural Earth.
        </details>
        <span>Ctrl / ⌘ K</span>
      </footer>
      <Toast visible={toastVisible} message={toastMessage} />
    </div>
  )
}
