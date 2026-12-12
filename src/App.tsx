import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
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
  AlertTriangle,
  Timer,
  FileText,
  FileJson,
  ClipboardCopy,
  ScanLine,
  Play,
} from 'lucide-react'
import { Speed, Plot, type Phase, type SpeedControl } from './components/Speed'
import { ExportMenu, History, useHistory } from './components/Reports'
import { stats, type Metrics } from './lib/metrics'
import { WebRtcPanel } from './components/WebRtcPanel'
import { DnsBenchmarkPanel } from './components/DnsBenchmarkPanel'
import { CliExportPanel } from './components/CliExportPanel'
import { Toast } from './components/Toast'
import { CommandMenu, type CommandItem } from './components/CommandMenu'
import {
  fetchNetworkInfo,
  NetworkFetchError,
  type NetworkInfo,
} from './lib/fetchNetworkInfo'
import { getDeviceInfo } from './lib/parseUserAgent'
import { checkWebRtcLeaks, type WebRtcResult } from './lib/webrtcLeak'
import { shouldHandleCopyShortcut } from './lib/diagnosticStatus'
import { runDnsBenchmark, type DnsPingResult } from './lib/dnsBenchmark'
import { downloadJson, downloadPdf, summaryText } from './lib/report'

// The globe and its map data load after the first paint.
const GlobeComponent = lazy(() => import('./components/Globe'))

const tabs = [
  ['overview', 'Overview', LayoutGrid],
  ['speed', 'Speed test', Gauge],
  ['webrtc', 'Privacy', Shield],
  ['dns', 'DNS', Globe2],
  ['cli', 'Commands', Terminal],
  ['history', 'History', Clock],
] as const
type TabId = (typeof tabs)[number][0]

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
  const speedControl = useRef<SpeedControl | null>(null)
  // DNS results live here so they survive tab changes.
  const [dns, setDns] = useState<DnsPingResult[] | null>(null)
  const [dnsTesting, setDnsTesting] = useState(false)
  const guard = useRef(false)
  const toastTimer = useRef<number | undefined>(undefined)

  const initialWebRtcScanStarted = useRef(false)
  const device = useMemo(getDeviceInfo, [])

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
        if (announce) showToast('WebRTC privacy check complete')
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

  const runDns = useCallback(async () => {
    setDnsTesting(true)
    try {
      setDns(await runDnsBenchmark())
    } finally {
      setDnsTesting(false)
    }
  }, [])

  // The DNS benchmark runs on the first visit to its tab only.
  useEffect(() => {
    if (activeTab === 'dns' && !dns && !dnsTesting) void runDns()
  }, [activeTab, dns, dnsTesting, runDns])

  const copy = useCallback(() => {
    if (hidden) {
      showToast('Reveal details first')
      return
    }
    void handleCopyIp().then((ok) =>
      showToast(ok ? 'IP address copied' : 'Copy unavailable'),
    )
  }, [hidden, handleCopyIp, showToast])

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      const targetIsEditable = Boolean(
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[role="dialog"]')),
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
      copy()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [copy])

  // Announce tab changes to screen readers.
  const [announcement, announce] = useState('')
  const goTo = useCallback((id: TabId) => {
    setActiveTab(id)
    announce(tabs.find(([t]) => t === id)![1] + ' view')
  }, [])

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
    } catch {
      /* ignore */
    }
  }
  function startTest(full: boolean) {
    goTo('speed')
    speedControl.current?.run(full)
  }
  function details(
    rows: (string | null | undefined)[][],
    { privateData = true } = {},
  ) {
    return (
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              {hidden && privateData ? (
                '••••••'
              ) : loading && privateData ? (
                <span className="skeleton line" aria-label="Loading" />
              ) : (
                v || 'Unavailable'
              )}
            </dd>
          </div>
        ))}
      </dl>
    )
  }

  const commands: CommandItem[] = [
    ...tabs.map(
      ([id, title, Icon]): CommandItem => ({
        id: 'tab-' + id,
        label: title,
        group: 'Go to',
        icon: Icon,
        keywords:
          id === 'webrtc'
            ? ['webrtc', 'leak', 'vpn']
            : id === 'cli'
              ? ['terminal', 'curl', 'cli']
              : id === 'dns'
                ? ['resolver', 'benchmark']
                : undefined,
        run: () => goTo(id),
      }),
    ),
    {
      id: 'run-full',
      label: 'Run full speed test',
      group: 'Actions',
      icon: Play,
      keywords: ['speed', 'bandwidth', 'download', 'upload'],
      run: () => startTest(true),
    },
    {
      id: 'run-latency',
      label: 'Run latency test',
      group: 'Actions',
      icon: Timer,
      keywords: ['ping', 'jitter', 'speed'],
      run: () => startTest(false),
    },
    {
      id: 'copy-ip',
      label: 'Copy IP address',
      group: 'Actions',
      icon: Copy,
      shortcut: 'C',
      run: copy,
    },
    {
      id: 'copy-summary',
      label: 'Copy results summary',
      group: 'Actions',
      icon: ClipboardCopy,
      keywords: ['share', 'clipboard'],
      run: () =>
        void navigator.clipboard.writeText(summaryText(reportMetrics)).then(
          () => showToast('Summary copied'),
          () => showToast('Copy unavailable'),
        ),
    },
    {
      id: 'pdf',
      label: 'Download PDF report',
      group: 'Actions',
      icon: FileText,
      keywords: ['export', 'report'],
      run: () =>
        void downloadPdf(info, reportMetrics, hidden).catch(() =>
          showToast('PDF unavailable. Try JSON instead.'),
        ),
    },
    {
      id: 'json',
      label: 'Download JSON report',
      group: 'Actions',
      icon: FileJson,
      keywords: ['export', 'report'],
      run: () => downloadJson(info, reportMetrics, hidden),
    },
    {
      id: 'webrtc',
      label: 'Check WebRTC privacy again',
      group: 'Actions',
      icon: ScanLine,
      keywords: ['leak', 'vpn'],
      run: () => {
        goTo('webrtc')
        void scanWebRtc()
      },
    },
    {
      id: 'dns',
      label: 'Run DNS benchmark',
      group: 'Actions',
      icon: Globe2,
      run: () => {
        goTo('dns')
        void runDns()
      },
    },
    {
      id: 'refresh',
      label: 'Refresh network details',
      group: 'Actions',
      icon: RefreshCw,
      keywords: ['reload', 'lookup'],
      run: () => {
        goTo('overview')
        void load()
      },
    },
    {
      id: 'hide',
      label: hidden ? 'Reveal details' : 'Hide details',
      group: 'Preferences',
      icon: hidden ? Eye : EyeOff,
      keywords: ['privacy', 'mask', 'screenshot'],
      run: mask,
    },
    {
      id: 'theme',
      label:
        theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme',
      group: 'Preferences',
      icon: theme === 'dark' ? Sun : Moon,
      keywords: ['theme', 'dark', 'light'],
      run: toggle,
    },
    {
      id: 'history',
      label: history.items ? 'Manage history' : 'Turn on history',
      group: 'Preferences',
      icon: Clock,
      run: () => {
        if (!history.items) history.record(reportMetrics, true)
        goTo('history')
      },
    },
  ]

  const errorNotice = error && (
    <div className="notice danger" role="alert">
      <AlertTriangle aria-hidden="true" />
      <span>{error}</span>
      <button className="btn" onClick={load}>
        <RefreshCw />
        Retry
      </button>
    </div>
  )
  const sameOrg = info?.org && info.org === info.isp

  return (
    <div className="shell">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header className="top">
        <div className="brand">
          <img src="/favicon.svg" alt="" />
          MyIP <b>Pro</b>
        </div>
        <h1 className="sr-only">MyIP Pro network diagnostics</h1>
        <nav aria-label="Sections">
          {tabs.map(([id, title, Icon]) => (
            <button
              key={id}
              aria-current={activeTab === id ? 'page' : undefined}
              onClick={() => goTo(id)}
            >
              <Icon aria-hidden="true" />
              {title}
            </button>
          ))}
        </nav>
        <CommandMenu commands={commands} />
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
            onClick={() => goTo('speed')}
            title="Return to the running speed test"
          >
            <i className="signalDot" aria-hidden="true" />
            Speed test running
          </button>
        )}
        <button
          className="btn"
          onClick={toggle}
          aria-label={
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
          title={
            theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
          }
        >
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
      </header>
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
      <main className="stack" id="main" tabIndex={-1}>
        {/* Kept mounted so a running test survives tab changes. */}
        <div className="view" hidden={activeTab !== 'speed'}>
          <h2 className="sr-only">Speed test</h2>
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
            control={speedControl}
            historyOn={Boolean(history.items)}
          />
        </div>
        {activeTab !== 'speed' && (
          <div key={activeTab} className="view">
            {activeTab === 'overview' && (
              <>
                {errorNotice}
                <section className="hero" aria-label="Your public address">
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
                    <h2
                      className={
                        'address ' +
                        (loading
                          ? 'skeleton'
                          : !info?.ipv4 && !hidden
                            ? 'v6'
                            : '')
                      }
                      aria-busy={loading}
                    >
                      {loading ? ' ' : hidden ? 'Hidden' : address || '—'}
                    </h2>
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
                      <ExportMenu
                        info={info}
                        metrics={reportMetrics}
                        hidden={hidden}
                        notify={showToast}
                      />
                    </div>
                    <div className="place">
                      <MapPin aria-hidden="true" />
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
                          className="mapLink"
                          aria-label="View location on OpenStreetMap (opens in a new tab)"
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
                    <Suspense fallback={<div className="planet" />}>
                      <GlobeComponent
                        key={String(hidden) + info?.fetchedAt}
                        latitude={hidden ? null : (info?.latitude ?? null)}
                        longitude={hidden ? null : (info?.longitude ?? null)}
                      />
                    </Suspense>
                    <small>
                      <span className="hintMouse">
                        Drag to rotate · Double-click to reset
                      </span>
                      <span className="hintTouch">
                        Drag to rotate · Double-tap to reset
                      </span>
                    </small>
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
                      ...(sameOrg ? [] : [['Organization', info?.org]]),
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
                    <details>
                      <summary>What do these mean?</summary>
                      <p>
                        <b>Provider</b> is the company that owns your public
                        address, usually your ISP or VPN. <b>ASN</b> is the
                        network number it routes under. <b>Proxy / hosting</b>{' '}
                        shows whether the address belongs to a data center,
                        proxy or VPN, when the lookup service reports it.{' '}
                        <b>IPv6</b> is the newer address format. Many networks
                        have both.
                      </p>
                    </details>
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
                        {loading
                          ? 'Measuring response time…'
                          : 'Run a test to chart response times and measure download and upload speeds.'}
                      </p>
                    )}
                    <button className="link" onClick={() => goTo('speed')}>
                      {lastRun ? 'View speed results' : 'Run a speed test'}{' '}
                      <ChevronRight />
                    </button>
                  </section>
                  <section className="card">
                    <h2>
                      <Monitor />
                      Device
                    </h2>
                    {details(
                      [
                        ['Browser', device.browser],
                        ['System', device.os],
                        ['Display', device.screen],
                      ],
                      { privateData: false },
                    )}
                    {!hidden && (
                      <details>
                        <summary>More device details</summary>
                        {details(
                          [
                            ['Language', device.language],
                            [
                              'Touch',
                              device.touchSupport
                                ? 'Supported'
                                : 'Not detected',
                            ],
                            [
                              'CPU threads',
                              String(device.hardwareConcurrency ?? 'Unknown'),
                            ],
                            ['Memory', device.deviceMemory],
                            ['Platform', device.platform],
                            ['User agent', device.userAgent],
                          ],
                          { privateData: false },
                        )}
                      </details>
                    )}
                  </section>
                </div>
              </>
            )}
            {activeTab === 'history' && (
              <History
                history={history}
                hidden={hidden}
                metrics={reportMetrics}
              />
            )}
            {activeTab === 'dns' && (
              <DnsBenchmarkPanel
                results={dns}
                testing={dnsTesting}
                onRun={() => void runDns()}
              />
            )}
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
          Cloudflare, Google, Quad9 and AdGuard. Hiding details masks this
          screen and downloads. Network requests still expose your IP to those
          providers. History is optional and stored on this device. Map data
          from Natural Earth.
        </details>
        <span>
          Press <kbd>C</kbd> to copy your IP
        </span>
      </footer>
      <Toast visible={toastVisible} message={toastMessage} />
    </div>
  )
}
