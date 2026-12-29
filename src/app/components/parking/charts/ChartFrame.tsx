import { useId, useState, type ReactNode } from 'react'

interface ChartFrameProps {
  title: string
  /** Marks where the figures come from, so current and predicted never blur together. */
  tag: string
  summary: ReactNode
  children: ReactNode
  table: { head: [string, string]; rows: [string, string][] }
  legend?: ReactNode
}

/** Title, plain-language summary, plot, and the same figures as a table. */
export function ChartFrame({ title, tag, summary, children, table, legend }: ChartFrameProps) {
  const [showTable, setShowTable] = useState(false)
  const id = useId()
  return (
    <section aria-labelledby={id} className="flex h-full min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 id={id} className="font-heading text-[1.05rem] font-extrabold tracking-tight">{title}</h3>
        <span className="rounded-full border border-dashed border-royal px-2.5 py-0.5 text-xs font-semibold text-royal-deep">{tag}</span>
      </div>
      <p className="mt-1.5 text-[0.95rem] leading-snug text-ink">{summary}</p>
      {showTable ? (
        <div className="ps-scroll mt-3 h-44 overflow-y-auto rounded-2xl bg-white px-4 py-1" tabIndex={0} role="region" aria-label={`${title}, as a table`}>
          <table className="w-full text-sm">
            <thead><tr className="text-left text-ink"><th className="py-2 font-semibold">{table.head[0]}</th><th className="py-2 text-right font-semibold">{table.head[1]}</th></tr></thead>
            <tbody>{table.rows.map(([label, value]) => <tr key={label} className="border-t border-line"><td className="py-1.5">{label}</td><td className="py-1.5 text-right font-semibold tabular-nums">{value}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div className="mt-3 h-44">{children}</div>
      )}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-ink">
        <span className="flex flex-wrap gap-x-4 gap-y-1">{!showTable && legend}</span>
        <button type="button" onClick={() => setShowTable((value) => !value)} className="ml-auto min-h-11 rounded-full px-2 font-semibold text-royal-deep hover:underline">
          {showTable ? 'Show chart' : 'Show figures'}
        </button>
      </div>
    </section>
  )
}

export function LegendKey({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={className} aria-hidden="true" />
      {children}
    </span>
  )
}

export function ChartTooltip({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div className="rounded-2xl border border-line bg-white px-3 py-2 text-sm shadow-float">
      <p className="font-bold text-navy">{title}</p>
      {lines.map((line) => <p key={line} className="text-ink">{line}</p>)}
    </div>
  )
}
