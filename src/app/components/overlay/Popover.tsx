import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

interface PopoverProps {
  /** Contents and classes of the button that opens it. */
  trigger: ReactNode
  triggerClassName: string
  triggerLabel: string
  title: string
  align?: 'left' | 'right'
  /** Which way it opens. */
  side?: 'bottom' | 'top'
  children: (close: () => void) => ReactNode
}

/** Small floating panel. Closes on Escape, an outside press, or a choice. */
export function Popover({ trigger, triggerClassName, triggerLabel, title, align = 'right', side = 'bottom', children }: PopoverProps) {
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" aria-label={triggerLabel} aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)} className={triggerClassName}>
        {trigger}
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={title}
          // Solid, because glass cannot blur the glass panels behind it.
          style={{ background: 'var(--ps-gradient-solid)' }}
          className={`ps-panel ps-enter ps-scroll absolute z-50 max-h-[70dvh] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-card p-5 text-left ${align === 'right' ? 'right-0' : 'left-0'} ${side === 'bottom' ? 'top-full mt-3' : 'bottom-full mb-3'}`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
