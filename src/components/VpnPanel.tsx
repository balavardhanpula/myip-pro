import {
  CheckCircle2,
  AlertTriangle,
  Info,
  HelpCircle,
  Fingerprint,
} from 'lucide-react'
import type { VpnVerdict, SignalStatus } from '../lib/vpnCheck'

const ICON: Record<SignalStatus, typeof Info> = {
  ok: CheckCircle2,
  flag: AlertTriangle,
  info: Info,
  unknown: HelpCircle,
}
const STATUS: Record<SignalStatus, string> = {
  ok: 'Consistent',
  flag: 'VPN sign',
  info: 'Weak clue',
  unknown: 'Unknown',
}

export function VpnPanel({
  result,
  loading,
  hidden,
}: {
  result: VpnVerdict | null
  loading: boolean
  hidden: boolean
}) {
  return (
    <section className="card vpn" data-verdict={result?.verdict ?? 'pending'}>
      <div className="cardHead">
        <h2>
          <Fingerprint />
          VPN &amp; proxy check
        </h2>
        {result && !loading && (
          <span className="consistency">
            Consistency <b>{result.consistency}</b>/100
          </span>
        )}
      </div>
      <p className="verdict" role="status">
        {loading ? (
          'Comparing your connection details…'
        ) : !result ? (
          'This check needs your IP details. Retry the lookup on the Overview tab.'
        ) : (
          <>
            <strong>{result.title}.</strong>{' '}
            {result.verdict === 'direct'
              ? 'Your time zone, network and browser agree with your IP address.'
              : result.verdict === 'possible'
                ? 'Some details do not match your IP address. This can be a VPN, or simply travel or browser settings.'
                : 'Websites can likely tell that you use a VPN, proxy, Tor or a cloud network, even if they cannot see your real address.'}
          </>
        )}
      </p>
      <ul className="signals">
        {(result?.signals ?? []).map((s) => {
          const Icon = ICON[s.status]
          return (
            <li key={s.id} data-status={s.status}>
              <Icon aria-hidden="true" />
              <div>
                {s.label}
                <small>
                  {hidden && (s.id === 'rdns' || s.id === 'network')
                    ? 'Hidden'
                    : s.detail}
                </small>
              </div>
              <b>{STATUS[s.status]}</b>
            </li>
          )
        })}
      </ul>
      <details>
        <summary>How this works</summary>
        <p>
          A VPN changes the address websites see, but not your device clock,
          your browser languages or what WebRTC reveals. Sites compare these to
          spot VPNs. We also check whether the provider is a data centre or a
          known VPN operator, whether Cloudflare WARP is on, and the reverse DNS
          name of your address. Tor is caught only when the exit relay's network
          or name gives it away. Everything runs in your browser and no extra
          service is contacted. These are clues, not proof: travel, workplace
          networks and some mobile carriers can look like a VPN.
        </p>
        <p>
          To look less like a VPN, set your device time zone to match the VPN
          location and turn on your VPN's WebRTC leak protection.
        </p>
      </details>
    </section>
  )
}
