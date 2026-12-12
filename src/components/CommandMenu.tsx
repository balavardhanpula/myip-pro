import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Search, type LucideIcon } from 'lucide-react'

export type CommandItem = {
  id: string
  label: string
  group: 'Go to' | 'Actions' | 'Preferences'
  icon: LucideIcon
  keywords?: string[]
  /** Keyboard shortcut shown next to the item. */
  shortcut?: string
  run: () => void
}

// The dialog and cmdk load on first use.
const CommandDialog = lazy(() => import('./CommandDialog'))

const isMac =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

export function CommandMenu({ commands }: { commands: CommandItem[] }) {
  const [open, setOpen] = useState(false)
  const returnFocus = useRef<HTMLElement | null>(null)

  const show = useCallback(() => {
    // Remember focus before the dialog's input takes it.
    returnFocus.current = document.activeElement as HTMLElement | null
    setOpen(true)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        if (open) setOpen(false)
        else show()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, show])

  useEffect(() => {
    if (open) return
    const target = returnFocus.current
    returnFocus.current = null
    if (target?.isConnected) target.focus()
  }, [open])

  return (
    <>
      <button
        className="btn searchBtn"
        onClick={show}
        aria-haspopup="dialog"
        aria-label="Search commands"
        title={'Search commands (' + (isMac ? '⌘' : 'Ctrl+') + 'K)'}
      >
        <Search />
        <span>Search</span>
        <kbd aria-hidden="true">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
      </button>
      {open && (
        <Suspense fallback={null}>
          <CommandDialog commands={commands} onClose={close} />
        </Suspense>
      )}
    </>
  )
}
