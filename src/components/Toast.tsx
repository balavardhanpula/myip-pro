import { Check } from 'lucide-react'

type ToastProps = {
  message: string
  visible: boolean
}

export function Toast({ message, visible }: ToastProps) {
  if (!visible) return null

  return (
    <div
      role="status"
      className="animate-toast fixed right-4 bottom-4 z-50 flex items-center gap-2 rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-sm text-ink shadow-[0_12px_40px_-16px_rgba(0,0,0,0.55)] sm:right-6 sm:bottom-6"
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/15 text-success">
        <Check size={14} strokeWidth={2.25} />
      </span>
      {message}
    </div>
  )
}
