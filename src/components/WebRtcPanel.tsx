import {
  ShieldCheck,
  ShieldAlert,
  ShieldQuestion,
  ScanLine,
  RefreshCw,
  Globe2,
  Router,
  Workflow,
} from 'lucide-react'
import type { WebRtcResult } from '../lib/webrtcLeak'
export function WebRtcPanel({
  webrtc,
  loading,
  onRecheck,
  hidden,
}: {
  webrtc: WebRtcResult | null
  loading: boolean
  onRecheck: () => void
  hidden: boolean
}) {
  const state = loading
    ? 'scanning'
    : !webrtc?.supported
      ? 'unsupported'
      : !webrtc.candidatesCount
        ? 'unknown'
        : webrtc.localIps.length
          ? 'warning'
          : 'clear'
  const [title, description, Icon] = {
    scanning: [
      'Checking your browser',
      'Looking for addresses shared during a peer connection.',
      ScanLine,
    ],
    unsupported: [
      'WebRTC unavailable',
      'This browser does not support WebRTC or has disabled it.',
      ShieldQuestion,
    ],
    unknown: [
      'No connection data',
      'The browser returned no connection candidates. This check is inconclusive.',
      ShieldQuestion,
    ],
    warning: [
      'Local address visible',
      'A peer connection revealed a local network address. Review browser privacy settings if you prefer to keep it hidden.',
      ShieldAlert,
    ],
    clear: [
      'No local IP detected',
      'This check found no local IP address in the connection details returned by your browser.',
      ShieldCheck,
    ],
  }[state] as [string, string, typeof ShieldCheck]
  return (
    <section className="instrument privacy" data-state={state}>
      <div className="dialArea">
        <div className="orb">
          <Icon />
        </div>
        <h2 role="status">{title}</h2>
        <p>{description}</p>
        <button className="btn" disabled={loading} onClick={onRecheck}>
          <RefreshCw className={loading ? 'animate-spin' : ''} />
          {loading ? 'Checking…' : 'Check again'}
        </button>
      </div>
      <div className="performance">
        <h2>WebRTC privacy</h2>
        <p>
          Voice and video apps use WebRTC to connect browsers. This check looks
          at the connection options your browser offers.
        </p>
        {[
          { name: 'Local addresses', icon: Router, values: webrtc?.localIps },
          { name: 'Public addresses', icon: Globe2, values: webrtc?.publicIps },
          { name: 'Connection candidates', icon: Workflow, values: undefined },
        ].map(({ name, icon: RowIcon, values }) => (
          <div className="finding" key={name}>
            <RowIcon />
            <div>
              {name}
              <small>
                {loading
                  ? 'Checking…'
                  : !webrtc?.supported
                    ? 'Unavailable'
                    : values
                      ? values.length
                        ? hidden
                          ? 'Hidden'
                          : values.join(' · ')
                        : 'None detected'
                      : webrtc.candidatesCount}
              </small>
            </div>
            <b>
              {loading || !webrtc?.supported
                ? '—'
                : (values?.length ?? webrtc.candidatesCount)}
            </b>
          </div>
        ))}
        <details>
          <summary>What does this result mean?</summary>
          <p>
            Public addresses can appear during normal connections. Local
            addresses identify devices within a network. Browsers can also
            substitute temporary hostnames. This test cannot confirm VPN
            coverage or anonymity.
          </p>
        </details>
      </div>
    </section>
  )
}
