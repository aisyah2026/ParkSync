import { MapPin, Search, X } from 'lucide-react'
import { useId, useRef, useState, type KeyboardEvent } from 'react'
import type { CampusDestination } from '../../../types/parkingView'

interface DestinationSearchProps {
  /** Field label and placeholder. */
  label?: string
  /** Returns matches for the text, or suggestions when it is empty. */
  search: (query: string) => CampusDestination[]
  onSelect: (destination: CampusDestination) => void
  /** Called with the text so the page can show its own "no results" view. */
  onQueryChange?: (query: string) => void
  className?: string
}

/** Destination field with suggestions. Follows the ARIA combobox pattern. */
export function DestinationSearch({ label = 'Where are you going?', search, onSelect, onQueryChange, className = '' }: DestinationSearchProps) {
  const listId = useId()
  const input = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const matches = search(query)
  const showList = open && matches.length > 0

  const update = (text: string) => {
    setQuery(text)
    setActive(text.trim() ? 0 : -1)
    setOpen(true)
    onQueryChange?.(text)
  }
  const choose = (destination: CampusDestination) => {
    setOpen(false)
    onSelect(destination)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      const step = event.key === 'ArrowDown' ? 1 : -1
      if (matches.length) setActive((index) => (index + step + matches.length) % matches.length)
    } else if (event.key === 'Enter' && showList && matches[active]) {
      event.preventDefault()
      choose(matches[active])
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  return (
    <div className={`relative ${className}`} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false) }}>
      <div className="flex h-14 items-center gap-3 rounded-full border-2 border-sky-soft bg-white pr-2 pl-5 shadow-soft transition focus-within:border-royal focus-within:shadow-float">
        <Search size={22} strokeWidth={2.6} className="shrink-0 text-royal" aria-hidden="true" />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={label}
          aria-expanded={showList}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          placeholder={label}
          autoComplete="off"
          value={query}
          onChange={(event) => update(event.target.value)}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onKeyDown={onKeyDown}
          className="h-full min-w-0 flex-1 bg-transparent text-[1.05rem] font-medium outline-none! placeholder:text-ink-muted"
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            className="grid size-10 place-items-center rounded-full text-ink hover:bg-cloud"
            onClick={() => { update(''); input.current?.focus() }}
          >
            <X size={20} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul
        id={listId}
        role="listbox"
        aria-label="Destinations"
        hidden={!showList}
        className="ps-scroll absolute inset-x-0 top-full z-30 mt-2 max-h-[min(22rem,46dvh)] overflow-y-auto rounded-card border-2 border-white bg-white p-2 shadow-lift"
      >
        {matches.map((destination, index) => (
          <li
            key={destination.id}
            id={`${listId}-${index}`}
            role="option"
            aria-selected={index === active}
            onPointerDown={(event) => event.preventDefault()}
            onPointerMove={() => setActive(index)}
            onClick={() => choose(destination)}
            className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl px-3 py-2 ${index === active ? 'bg-cloud' : ''}`}
          >
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[var(--ps-tint-rose)] text-rose-deep" aria-hidden="true">
              <MapPin size={18} />
            </span>
            <span className="min-w-0">
              <span className="block leading-snug font-semibold">{destination.name}</span>
              <span className="block text-sm text-ink">{destination.category}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
