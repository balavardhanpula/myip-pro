import { useEffect, useRef } from 'react'
import { Command } from 'cmdk'
import type { CommandItem } from './CommandMenu'

const groups = ['Go to', 'Actions', 'Preferences'] as const

export default function CommandDialog({
  commands,
  onClose,
}: {
  commands: CommandItem[]
  onClose: () => void
}) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [])

  return (
    <div
      className="cmdkOverlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="command-menu-title"
        className="cmdkPanel"
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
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
          Search commands
        </h2>
        <Command loop>
          <div className="cmdkSearch">
            <Command.Input
              autoFocus
              aria-label="Search commands"
              placeholder="Search tabs and actions…"
            />
          </div>
          <Command.List className="cmdkList">
            <Command.Empty className="cmdkEmpty">
              No matching commands.
            </Command.Empty>
            {groups.map((group) => (
              <Command.Group key={group} heading={group}>
                {commands
                  .filter((c) => c.group === group)
                  .map(({ id, label, icon: Icon, keywords, shortcut, run }) => (
                    <Command.Item
                      key={id}
                      value={label}
                      keywords={keywords}
                      onSelect={() => {
                        onClose()
                        run()
                      }}
                    >
                      <Icon aria-hidden="true" />
                      {label}
                      {shortcut && <kbd>{shortcut}</kbd>}
                    </Command.Item>
                  ))}
              </Command.Group>
            ))}
          </Command.List>
        </Command>
        <div className="cmdkFooter">
          <span>↑ ↓ to move · Enter to run</span>
          <span>
            <kbd>Esc</kbd> to close
          </span>
        </div>
      </div>
    </div>
  )
}
