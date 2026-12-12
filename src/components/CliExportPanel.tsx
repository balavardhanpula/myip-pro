import { useState } from 'react'
import { Terminal, Copy, Check, Code } from 'lucide-react'

type CliCommand = {
  id: string
  label: string
  command: string
  description: string
}

const COMMANDS: CliCommand[] = [
  {
    id: 'curl-ipv4',
    label: 'cURL (IPv4)',
    command: 'curl -4 https://api.ipify.org',
    description: 'Returns raw public IPv4 address in text',
  },
  {
    id: 'curl-json',
    label: 'cURL (JSON)',
    command: 'curl -s https://ipwho.is/ | jq',
    description: 'Fetch full JSON network & geo object',
  },
  {
    id: 'powershell',
    label: 'PowerShell',
    command: '(Invoke-WebRequest -UseBasicParsing https://api.ipify.org).Content',
    description: 'Windows native PowerShell single-line IP fetch',
  },
  {
    id: 'fetch-js',
    label: 'JavaScript Fetch',
    command: 'fetch("https://api.ipify.org?format=json").then(r => r.json()).then(console.log)',
    description: 'Browser & Node.js 18+ async fetch snippet',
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
    <div className="hud-card rounded-2xl p-5 sm:p-6">
      <div className="flex items-center gap-2.5 border-b border-line pb-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent-secondary/15 text-accent-secondary">
          <Terminal size={18} />
        </div>
        <div>
          <h3 className="font-display font-semibold tracking-tight text-ink sm:text-lg">
            Developer CLI & Terminal Commands
          </h3>
          <p className="text-xs text-mute">Instant command line snippets for script integration</p>
        </div>
      </div>

      <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
        {COMMANDS.map((cmd) => {
          const isCopied = copiedId === cmd.id
          return (
            <div
              key={cmd.id}
              className="flex min-w-0 flex-col justify-between rounded-xl border border-line bg-soft/40 p-4 transition hover:border-accent-secondary/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-xs font-semibold text-accent-secondary">
                    <Code size={13} />
                    {cmd.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(cmd)}
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-soft px-2.5 py-1 text-xs font-medium text-ink transition hover:border-accent/40 hover:text-accent"
                  >
                    {isCopied ? <Check size={13} className="text-success" /> : <Copy size={13} />}
                    {isCopied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1 text-[11px] text-mute">{cmd.description}</p>
              </div>

              <div className="mt-3 overflow-x-auto rounded-lg border border-line/60 bg-[#040812] p-2.5">
                <code className="font-mono text-xs text-[#38bdf8] whitespace-nowrap">{cmd.command}</code>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
