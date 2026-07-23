import { useEffect, useRef, useState } from 'react'
import { Command } from 'cmdk'
import { Globe2, Activity, ShieldCheck, Terminal, Moon, Sun, RefreshCw, Copy } from 'lucide-react'

type CommandMenuProps = {
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onSelectTab: (tab: 'overview' | 'webrtc' | 'dns' | 'cli') => void
  onRefresh: () => void
  onCopyIp: () => void
}

export function CommandMenu({ theme, onToggleTheme, onSelectTab, onRefresh, onCopyIp }: CommandMenuProps) {
  const [open, setOpen] = useState(false)
  const dialogRef = useRef<HTMLDivElement>(null)
  const previousFocus = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((open) => !open)
      }
    }
    document.addEventListener('keydown', down)
    return () => document.removeEventListener('keydown', down)
  }, [])

  useEffect(() => {
    if (!open) return

    previousFocus.current = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus.current?.focus()
    }
  }, [open])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[20vh] backdrop-blur-sm animate-fade-up"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false)
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-menu-title"
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-line bg-elevated shadow-2xl ring-1 ring-black/5"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            setOpen(false)
            return
          }
          if (event.key !== 'Tab') return

          const focusable = Array.from(
            dialogRef.current?.querySelectorAll<HTMLElement>(
              'button, [href], input, [tabindex]:not([tabindex="-1"])',
            ) ?? [],
          ).filter((element) => !element.hasAttribute('disabled'))
          const first = focusable[0]
          const last = focusable.at(-1)

          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last?.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first?.focus()
          }
        }}
      >
        <h2 id="command-menu-title" className="sr-only">
          MyIP Pro command menu
        </h2>
        <Command className="w-full bg-transparent">
          <div className="flex items-center border-b border-line px-4">
            <Command.Input
              autoFocus
              aria-label="Search commands"
              className="w-full bg-transparent py-4 text-sm text-ink outline-none placeholder:text-mute focus-visible:ring-0"
              placeholder="Type a command or search..."
            />
          </div>

          <Command.List className="max-h-[300px] overflow-y-auto p-2 scrollbar-none">
            <Command.Empty className="py-6 text-center text-sm text-mute">
              No results found.
            </Command.Empty>

            <Command.Group heading={<div className="px-2 py-1.5 text-[10px] font-semibold text-mute uppercase tracking-wider">Navigation</div>}>
              <Command.Item
                onSelect={() => {
                  onSelectTab('overview')
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                <Globe2 size={16} /> Overview
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onSelectTab('webrtc')
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                <ShieldCheck size={16} /> Privacy & WebRTC
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onSelectTab('dns')
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                <Activity size={16} /> DNS Benchmark
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onSelectTab('cli')
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                <Terminal size={16} /> CLI Commands
              </Command.Item>
            </Command.Group>

            <Command.Group heading={<div className="px-2 py-1.5 text-[10px] font-semibold text-mute uppercase tracking-wider mt-2">Actions</div>}>
              <Command.Item
                onSelect={() => {
                  onCopyIp()
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                <Copy size={16} /> Copy Public IP
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  onRefresh()
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                <RefreshCw size={16} /> Refresh Diagnostics
              </Command.Item>
            </Command.Group>

            <Command.Group heading={<div className="px-2 py-1.5 text-[10px] font-semibold text-mute uppercase tracking-wider mt-2">Preferences</div>}>
              <Command.Item
                onSelect={() => {
                  onToggleTheme()
                  setOpen(false)
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-sm text-ink hover:bg-soft/60 aria-selected:bg-accent/10 aria-selected:text-accent"
              >
                {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />} Toggle Theme
              </Command.Item>
            </Command.Group>
          </Command.List>
        </Command>
        
        <div className="border-t border-line bg-soft/30 px-4 py-2.5 text-[10px] text-mute flex justify-between">
          <span>Search or execute commands</span>
          <span className="flex gap-1 items-center"><kbd className="bg-soft px-1 rounded font-sans border border-line">ESC</kbd> to close</span>
        </div>
      </div>
    </div>
  )
}
