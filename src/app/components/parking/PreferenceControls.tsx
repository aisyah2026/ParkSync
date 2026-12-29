import { Check } from 'lucide-react'
import type { PreferenceOption } from './preferenceOptions'

interface PreferenceControlProps<T extends string> {
  legend: string
  name: string
  options: PreferenceOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** Large picture cards for the first screen. Native radios give keyboard support. */
export function PreferenceCards<T extends string>({ legend, name, options, value, onChange }: PreferenceControlProps<T>) {
  return (
    <fieldset>
      <legend className="font-heading text-subtitle font-extrabold tracking-tight">{legend}</legend>
      <div className="mt-3 grid grid-flow-col auto-cols-fr gap-2.5 sm:gap-4">
        {options.map((option) => {
          const selected = option.value === value
          return (
            <label
              key={option.value}
              className={`relative flex cursor-pointer flex-col items-center rounded-3xl border-2 px-1.5 pt-2 pb-4 text-center transition duration-300 ease-[var(--ps-ease-out)] has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-royal sm:rounded-card sm:px-4 sm:pb-5 ${
                selected
                  ? 'border-royal bg-white shadow-float'
                  : 'border-white bg-white/55 shadow-soft hover:-translate-y-1 hover:bg-white/85 motion-reduce:transform-none'
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={selected}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              <span
                className={`absolute top-2.5 right-2.5 grid size-6 place-items-center rounded-full border-2 sm:top-3.5 sm:right-3.5 sm:size-7 ${selected ? 'border-royal bg-royal text-white' : 'border-sky-soft bg-white'}`}
                aria-hidden="true"
              >
                {selected && <Check size={16} strokeWidth={3.2} />}
              </span>
              <img
                src={`/images/app/pick-${option.value}.webp`}
                width={640}
                height={540}
                alt=""
                className={`h-auto w-full max-w-[12.5rem] transition duration-500 motion-reduce:transition-none ${selected ? 'scale-105' : 'opacity-85 saturate-[0.75]'}`}
              />
              <span className="font-heading text-[1.02rem] font-extrabold sm:text-xl">{option.label}</span>
              <span className="mt-0.5 hidden text-sm text-ink sm:block">{option.hint}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

/** Compact version for the preferences menu. */
export function PreferenceSwitch<T extends string>({ legend, name, options, value, onChange }: PreferenceControlProps<T>) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-bold">{legend}</legend>
      <div className="flex rounded-full bg-powder p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-full px-3 text-[0.95rem] font-semibold text-ink transition has-checked:bg-white has-checked:text-royal-deep has-checked:shadow-soft has-focus-visible:outline-3 has-focus-visible:outline-royal"
          >
            <input type="radio" name={name} value={option.value} checked={option.value === value} onChange={() => onChange(option.value)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
