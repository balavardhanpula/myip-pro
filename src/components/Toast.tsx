import { Check } from 'lucide-react'

type ToastProps = {
  message: string
  visible: boolean
}

// The live region stays mounted so screen readers announce each new message.
export function Toast({ message, visible }: ToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed right-4 bottom-4 z-50 sm:right-6 sm:bottom-6"
    >
      {visible && (
        <div className="animate-toast flex items-center gap-2 rounded-xl border border-line bg-elevated px-3.5 py-2.5 text-sm text-ink shadow-[0_12px_40px_-16px_rgba(0,0,0,0.55)]">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-success/15 text-success">
            <Check size={14} strokeWidth={2.25} aria-hidden="true" />
          </span>
          {message}
        </div>
      )}
    </div>
  )
}
