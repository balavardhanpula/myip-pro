import { useState } from 'react'
import { Terminal, Copy, Check } from 'lucide-react'

type CliCommand = {
  id: string
  label: string
  command: string
  description: string
}

const COMMANDS: CliCommand[] = [
  {
    id: 'curl-ipv4',
    label: 'curl (IPv4)',
    command: 'curl -4 https://api.ipify.org',
    description: 'Prints your public IPv4 address as plain text.',
  },
  {
    id: 'curl-json',
    label: 'curl (JSON)',
    command: 'curl -s https://ipwho.is/ | jq',
    description: 'Fetches address, location and network details as JSON.',
  },
  {
    id: 'powershell',
    label: 'PowerShell',
    command:
      '(Invoke-WebRequest -UseBasicParsing https://api.ipify.org).Content',
    description: 'Prints your public IPv4 address on Windows.',
  },
  {
    id: 'fetch-js',
    label: 'JavaScript',
    command:
      'fetch("https://api.ipify.org?format=json").then(r => r.json()).then(console.log)',
    description: 'Works in browsers and Node.js 18 or later.',
  },
]

export function CliExportPanel({ onCopied }: { onCopied?: () => void }) {
  const [copiedId, setCopiedId] = useState<string | null>(null)

  async function handleCopy(cmd: CliCommand) {
    try {
      await navigator.clipboard.writeText(cmd.command)
      setCopiedId(cmd.id)
      onCopied?.()
      setTimeout(() => setCopiedId(null), 1800)
    } catch {
      /* ignore */
    }
  }

  return (
    <section className="card">
      <h2>
        <Terminal />
        Command line
      </h2>
      <p>Check your public address from a terminal or script.</p>
      <div className="snippets">
        {COMMANDS.map((cmd) => {
          const copied = copiedId === cmd.id
          return (
            <div key={cmd.id} className="snippet">
              <div className="snippetHead">
                <strong>{cmd.label}</strong>
                <button
                  className="btn"
                  onClick={() => void handleCopy(cmd)}
                  aria-label={'Copy ' + cmd.label + ' command'}
                >
                  {copied ? <Check /> : <Copy />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <small>{cmd.description}</small>
              <pre>
                <code>{cmd.command}</code>
              </pre>
            </div>
          )
        })}
      </div>
    </section>
  )
}
