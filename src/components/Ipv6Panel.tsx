import {
  RefreshCw,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Network,
} from 'lucide-react'
import { ipv6Score, type Ipv6Readiness } from '../lib/ipv6'

export function Ipv6Panel({
  result,
  testing,
  onRun,
  hidden,
}: {
  result: Ipv6Readiness | null
  testing: boolean
  onRun: () => void
  hidden: boolean
}) {
  const scored = result && ipv6Score(result)
  const state =
    testing || !scored ? 'scanning' : scored.score >= 9 ? 'clear' : 'warning'
  return (
    <section className="instrument privacy ipv6" data-state={state}>
      <div className="dialArea">
        <div className="orb score10">
          <strong>{testing || !scored ? '…' : scored.score}</strong>
          <span>/ 10</span>
        </div>
        <h2 role="status">
          {testing || !scored ? 'Testing IPv6…' : 'IPv6 readiness'}
        </h2>
        <p>
          {testing || !scored
            ? 'Contacting IPv4-only, IPv6-only and dual-stack test sites.'
            : scored.summary}
        </p>
        <button className="btn" disabled={testing} onClick={onRun}>
          <RefreshCw className={testing ? 'animate-spin' : ''} />
          {testing ? 'Testing…' : 'Test again'}
        </button>
      </div>
      <div className="performance">
        <h2>Connectivity</h2>
        {[
          ['IPv4', result?.ipv4],
          ['IPv6', result?.ipv6],
        ].map(([label, probe]) => {
          const p = probe as Ipv6Readiness['ipv4'] | undefined
          return (
            <div className="finding" key={label as string}>
              <Network />
              <div>
                {label as string}
                <small>
                  {testing || !p
                    ? 'Checking…'
                    : p.ok
                      ? (hidden ? 'Hidden' : p.ip) +
                        (p.ms != null ? ' · ' + p.ms + ' ms' : '')
                      : 'Not available'}
                </small>
              </div>
              <b>{testing || !p ? '—' : p.ok ? 'Works' : 'No'}</b>
            </div>
          )
        })}
        {scored?.checks.map((c) => {
          const Icon =
            c.passed == null ? MinusCircle : c.passed ? CheckCircle2 : XCircle
          return (
            <div
              className="finding"
              key={c.label}
              data-status={
                c.passed == null ? 'unknown' : c.passed ? 'ok' : 'flag'
              }
            >
              <Icon />
              <div>
                {c.label}
                <small>{c.detail}</small>
              </div>
              <b>+{c.points}</b>
            </div>
          )
        })}
        <details>
          <summary>How we score</summary>
          <p>
            Reaching an IPv6-only site earns 6 points. Using IPv6 when a site
            offers both earns 2, native IPv6 rather than a 6to4 or Teredo tunnel
            earns 1, and IPv6 latency close to IPv4 earns 1. The HTTPS handshake
            to the IPv6-only site also needs full-size packets, so broken path
            MTU usually shows up as a failed test. Your provider's DNS servers
            cannot be tested from a browser. Test sites: ipify (api.ipify.org,
            api6.ipify.org, api64.ipify.org).
          </p>
        </details>
      </div>
    </section>
  )
}
