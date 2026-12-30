import { X } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'

interface NoticeDialogProps {
  title: string
  icon: ReactNode
  tone: 'danger' | 'unverified'
  description: ReactNode
  children: ReactNode
  footer: ReactNode
  onClose: () => void
}

const tones = {
  danger: 'bg-[image:var(--ps-gradient-action)]',
  unverified: 'bg-[var(--ps-status-unverified)]',
} as const

/** Notification that asks for a decision. A sheet on phones, a floating card elsewhere. */
export function NoticeDialog({ title, icon, tone, description, children, footer, onClose }: NoticeDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const textId = useId()

  useEffect(() => {
    const node = dialog.current
    if (node && !node.open) node.showModal()
    return () => node?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={textId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      className="ps-sheet-in fixed inset-x-0 top-auto bottom-0 m-0 mx-auto flex max-h-[92dvh] w-full max-w-none flex-col overflow-hidden rounded-t-[1.9rem] border-2 border-white bg-[#f5f8fe] p-0 text-navy shadow-lift backdrop:bg-navy/35 backdrop:backdrop-blur-[3px] md:inset-0 md:m-auto md:h-fit md:max-w-[33rem] md:rounded-panel"
    >
      <div className="ps-scroll min-h-0 overflow-y-auto px-5 pt-5 sm:px-7 sm:pt-7">
        <div className="flex items-start gap-4">
          <span className={`grid size-13 shrink-0 place-items-center rounded-2xl text-white shadow-soft ${tones[tone]}`} aria-hidden="true">{icon}</span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-heading text-[1.4rem] leading-tight font-extrabold tracking-tight text-balance">{title}</h2>
            <div id={textId} className="mt-1.5 leading-relaxed text-ink">{description}</div>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="-mt-1 -mr-2 grid size-11 shrink-0 place-items-center rounded-full text-ink hover:bg-white">
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <div className="mt-5 pb-5">{children}</div>
      </div>
      <div className="flex flex-col gap-2.5 border-t border-line bg-white/80 p-4 sm:flex-row sm:px-7">{footer}</div>
    </dialog>
  )
}
