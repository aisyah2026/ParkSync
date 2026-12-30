import type { ReactNode } from 'react'

export interface LegendItem {
  id: string
  symbol: ReactNode
  label: string
  note?: string
}

/** Symbol, word and optional note for each status. */
export function StatusLegend({ items, className = '' }: { items: LegendItem[]; className?: string }) {
  return (
    <ul className={className}>
      {items.map((item) => (
        <li key={item.id} className="flex items-center gap-2.5 text-sm">
          <span className="grid shrink-0 place-items-center" aria-hidden="true">{item.symbol}</span>
          <span className="font-semibold text-navy">{item.label}</span>
          {item.note && <span className="ml-auto pl-3 text-ink">{item.note}</span>}
        </li>
      ))}
    </ul>
  )
}
