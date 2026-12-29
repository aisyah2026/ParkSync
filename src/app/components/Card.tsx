import type { HTMLAttributes, ReactNode } from 'react'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export function Card({ className = '', children, ...rest }: CardProps) {
  return (
    <div
      className={`rounded-[var(--ps-radius-lg)] border border-[var(--ps-border)] bg-[var(--ps-surface)] p-6 shadow-[var(--ps-shadow-sm)] ${className}`}
      {...rest}
    >
      {children}
    </div>
  )
}
