import { Download } from 'lucide-react'
import type { NetworkInfo } from '../lib/fetchNetworkInfo'

type JsonExportProps = {
  data: NetworkInfo | null
  disabled?: boolean
}

export function JsonExport({ data, disabled }: JsonExportProps) {
  function handleDownload() {
    if (!data) return

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    const stamp = data.fetchedAt.replace(/[:.]/g, '-').slice(0, 19)
    anchor.href = url
    anchor.download = `myip-pro-report-${stamp}.json`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={disabled || !data}
      className="inline-flex items-center gap-2 rounded-xl border border-line bg-elevated px-4 py-2.5 text-sm font-medium text-ink transition hover:border-accent/40 hover:text-accent disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Download size={16} />
      Download JSON
    </button>
  )
}
