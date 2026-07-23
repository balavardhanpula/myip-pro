import { useCallback, useEffect, useRef, useState } from 'react'
import { Network, MapPin, Shield } from 'lucide-react'
import { Header, type TabId } from './components/Header'
import { IpHero } from './components/IpHero'
import { InfoCard, MetaList, MetaRow } from './components/InfoCard'
import { DevicePanel } from './components/DevicePanel'
import { JsonExport } from './components/JsonExport'
import { WebRtcPanel } from './components/WebRtcPanel'
import { DnsBenchmarkPanel } from './components/DnsBenchmarkPanel'
import { CliExportPanel } from './components/CliExportPanel'
import { Toast } from './components/Toast'
import { CommandMenu } from './components/CommandMenu'
import { Globe as GlobeComponent } from './components/Globe'
import { motion, AnimatePresence } from 'framer-motion'
import {
  fetchNetworkInfo,
  NetworkFetchError,
  type NetworkInfo,
} from './lib/fetchNetworkInfo'
import { getDeviceInfo } from './lib/parseUserAgent'
import { checkWebRtcLeaks, type WebRtcResult } from './lib/webrtcLeak'
import { getWebRtcStatus, shouldHandleCopyShortcut } from './lib/diagnosticStatus'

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

function display(value: string | number | null | undefined, fallback = 'Unavailable') {
  if (value === null || value === undefined || value === '') return fallback
  return String(value)
}

function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex justify-between gap-4">
          <div className="h-3.5 w-20 animate-pulse rounded bg-soft" />
          <div className="h-3.5 w-36 max-w-[55%] animate-pulse rounded bg-soft" />
        </div>
      ))}
    </div>
  )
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
  const [coordCopied, setCoordCopied] = useState(false)
  const initialWebRtcScanStarted = useRef(false)
  const device = getDeviceInfo()

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme === 'dark' ? '#070d18' : '#f8fafc')
    try {
      localStorage.setItem('myip-pro-theme', theme)
    } catch {
      /* ignore */
    }
  }, [theme])

  const load = useCallback(async () => {
    setLoading(true)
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
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const handleCopyIp = useCallback(async () => {
    const ip = info?.ipv4
    if (!ip) return false
    try {
      await navigator.clipboard.writeText(ip)
      return true
    } catch {
      return false
    }
  }, [info?.ipv4])

  const showToast = useCallback((msg = 'Copied to clipboard') => {
    setToastMessage(msg)
    setToastVisible(true)
    window.setTimeout(() => setToastVisible(false), 1800)
  }, [])

  const scanWebRtc = useCallback(async (announce = true) => {
    setWebrtcScanning(true)
    try {
      const webrtcResult = await checkWebRtcLeaks()
      setWebrtc(webrtcResult)
      if (announce) showToast('WebRTC privacy scan complete')
    } finally {
      setWebrtcScanning(false)
    }
  }, [showToast])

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
        if (ok) showToast('IPv4 address copied!')
      })
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleCopyIp, showToast])

  const locationLine = [info?.city, info?.region, info?.country]
    .filter(Boolean)
    .join(', ')

  const mapUrl =
    info?.latitude != null && info?.longitude != null
      ? `https://www.openstreetmap.org/?mlat=${info.latitude}&mlon=${info.longitude}#map=11/${info.latitude}/${info.longitude}`
      : null

  const webrtcStatus = getWebRtcStatus(webrtc, webrtcScanning)
  const reportData = info ? { ...info, webrtc } : null

  const handleCopyCoords = async () => {
    if (info?.latitude != null && info?.longitude != null) {
      const text = `${info.latitude}, ${info.longitude}`
      await navigator.clipboard.writeText(text)
      setCoordCopied(true)
      showToast('Coordinates copied!')
      setTimeout(() => setCoordCopied(false), 1800)
    }
  }

  return (
    <div className="atmosphere min-h-screen">
      <div className="atmosphere-bg" aria-hidden="true" />
      <div className="atmosphere-content mx-auto flex min-h-screen max-w-6xl flex-col px-4 py-5 sm:px-8 sm:py-8">
        <Header
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          webrtcStatus={webrtcStatus}
        />

        <CommandMenu
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onSelectTab={setActiveTab}
          onRefresh={() => void load()}
          onCopyIp={handleCopyIp}
        />

        <main className="flex-1 mt-6">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            <div className="flex flex-col gap-6">
              <IpHero
                ipv4={info?.ipv4 ?? null}
                ipv6={info?.ipv6 ?? null}
                latencyMs={info?.latencyMs ?? null}
                asn={info?.asn}
                isp={info?.isp}
                isProxyOrHosting={info?.isProxyOrHosting}
                fetchedAt={info?.fetchedAt ?? null}
                loading={loading}
                error={error}
                onCopy={handleCopyIp}
                onRefresh={() => void load()}
                onCopied={() => showToast('IPv4 address copied!')}
              />

              {error && info?.ipv4 ? (
                <p className="text-sm text-danger" role="alert">
                  Partial refresh failed — showing last successful result. {error}
                </p>
              ) : null}

              {/* Main Content Area based on Tab selection */}
              <AnimatePresence mode="wait">
                <motion.section
                  key={activeTab}
                  initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, y: -10, filter: 'blur(4px)' }}
                  transition={{ duration: 0.3, ease: 'easeOut' }}
                  className="w-full"
                >
                  {activeTab === 'overview' && (
                    <div className="grid gap-6">
                      <div className="grid gap-6 sm:grid-cols-2">
                        <InfoCard title="Autonomous System & Provider" icon={<Network size={16} strokeWidth={1.75} />}>
                          {loading && !info ? (
                            <SkeletonRows count={4} />
                          ) : (
                            <MetaList>
                              <MetaRow label="ISP Name" value={display(info?.isp)} />
                              <MetaRow label="Organization" value={display(info?.org)} />
                              <MetaRow label="ASN Number" value={display(info?.asn)} mono />
                              <MetaRow
                                label="Latency RTT"
                                value={
                                  info?.latencyMs != null ? `${info.latencyMs} ms` : 'Unavailable'
                                }
                                mono
                              />
                              <MetaRow
                                label="Privacy Threat"
                                value={
                                  info?.isProxyOrHosting == null ? (
                                    <span className="font-semibold text-mute">Not evaluated</span>
                                  ) : info.isProxyOrHosting ? (
                                    <span className="font-semibold text-warning">VPN / Datacenter</span>
                                  ) : (
                                    <span className="font-semibold text-success">Residential / Standard</span>
                                  )
                                }
                              />
                            </MetaList>
                          )}
                        </InfoCard>

                        <DevicePanel device={info?.device ?? device} />
                      </div>
                    </div>
                  )}

                  {activeTab === 'webrtc' && (
                    <WebRtcPanel
                      webrtc={webrtc}
                      loading={webrtcScanning}
                      onRecheck={() => void scanWebRtc()}
                    />
                  )}

                  {activeTab === 'dns' && (
                    <DnsBenchmarkPanel />
                  )}

                  {activeTab === 'cli' && (
                    <CliExportPanel onCopied={() => showToast('Command snippet copied!')} />
                  )}
                </motion.section>
              </AnimatePresence>
            </div>

            {/* Bento Sidebar for Map & Location */}
            <div className="flex flex-col gap-6">
              <InfoCard title="Location Radar" icon={<MapPin size={16} strokeWidth={1.75} />} className="flex-1 flex flex-col relative overflow-hidden">
                {loading && !info ? (
                  <SkeletonRows count={3} />
                ) : (
                  <div className="flex flex-col h-full z-10">
                    <div>
                      <p className="text-[11px] font-semibold tracking-widest text-mute uppercase">
                        Routing Location
                      </p>
                      <p className="mt-1 font-display text-lg font-bold tracking-tight text-ink">
                        {locationLine ? (
                          <>
                            {info?.flag ? <span className="mr-2 text-xl">{info.flag}</span> : null}
                            {locationLine}
                          </>
                        ) : (
                          <span className="text-mute">Location Unavailable</span>
                        )}
                      </p>
                    </div>

                    <div className="flex-1 -mx-4 -mb-4 mt-2 flex items-center justify-center min-h-[220px]">
                      {info?.latitude != null && info?.longitude != null ? (
                        <GlobeComponent latitude={info.latitude} longitude={info.longitude} />
                      ) : (
                        <div className="text-center text-mute text-sm">Waiting for coordinates...</div>
                      )}
                    </div>

                    <div className="mt-auto pt-4 border-t border-line/40 z-10 relative bg-elevated/80 backdrop-blur-md -mx-2 px-2 -mb-2 pb-2 rounded-b-xl">
                      <MetaList>
                        <MetaRow
                          label="Geo Coordinates"
                          value={
                            info?.latitude != null && info?.longitude != null
                              ? `${info.latitude.toFixed(4)}, ${info.longitude.toFixed(4)}`
                              : 'Unavailable'
                          }
                          mono
                        />
                        <MetaRow
                          label="Timezone"
                          value={display(info?.timezone)}
                          mono
                        />
                      </MetaList>
                      <div className="mt-3 flex justify-between gap-2">
                         {mapUrl ? (
                            <a
                              href={mapUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="flex-1 text-center rounded-lg bg-soft/50 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-soft"
                            >
                              Open Map
                            </a>
                          ) : null}
                          {info?.latitude != null && info?.longitude != null ? (
                            <button
                              type="button"
                              onClick={() => void handleCopyCoords()}
                              className="flex-1 rounded-lg bg-soft/50 px-3 py-1.5 text-xs font-semibold text-ink hover:bg-soft"
                            >
                              {coordCopied ? 'Copied!' : 'Copy Coords'}
                            </button>
                          ) : null}
                      </div>
                    </div>
                  </div>
                )}
              </InfoCard>
            </div>
          </div>
          {/* Export & Client-Side Privacy Bar */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-soft/30 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <JsonExport data={reportData} disabled={loading || !reportData} />
            </div>

            <div className="flex items-center gap-2 text-xs text-mute">
              <span className="hidden sm:inline-block font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-soft border border-line mr-1">⌘K</span>
              <Shield size={14} className="text-success" />
              <span>No first-party storage · No analytics</span>
            </div>
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-mute">
            Diagnostics run in your browser. Requests are sent directly to{' '}
            <a
              className="text-accent hover:underline"
              href="https://www.ipify.org/"
              target="_blank"
              rel="noreferrer"
            >
              ipify
            </a>
            ,{' '}
            <a
              className="text-accent hover:underline"
              href="https://ipwho.is/"
              target="_blank"
              rel="noreferrer"
            >
              ipwho.is
            </a>
            , Cloudflare, and Google; those providers may process connection data under their own
            policies.
          </p>
        </main>

        <footer className="mt-12 border-t border-line pt-6 text-center text-xs text-mute sm:text-left">
          <p>
            MyIP Pro — Built for developers, network engineers, and privacy-conscious users.
          </p>
        </footer>
      </div>

      <Toast message={toastMessage} visible={toastVisible} />
    </div>
  )
}
