import type { HTMLAttributes, ReactNode } from 'react'
import { GlassPanel } from './GlassPanel'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export function Card({ className = '', ...rest }: CardProps) {
  return <GlassPanel className={`p-6 ${className}`} {...rest} />
}
