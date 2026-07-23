import type { ReactNode } from 'react'

type InfoCardProps = {
  title: string
  icon: ReactNode
  children: ReactNode
  className?: string
  dense?: boolean
}

export function InfoCard({ title, icon, children, className = '', dense }: InfoCardProps) {
  return (
    <article
      className={`hud-card rounded-2xl ${
        dense ? 'p-4 sm:p-5' : 'p-5 sm:p-6'
      } ${className}`}
    >
      <div className={`flex items-center gap-2.5 ${dense ? 'mb-3' : 'mb-4'}`}>
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent/10 text-accent border border-accent/20">
          {icon}
        </span>
        <h2 className="font-display text-xs font-semibold tracking-[0.14em] text-ink uppercase">
          {title}
        </h2>
      </div>
      <div>{children}</div>
    </article>
  )
}

type MetaRowProps = {
  label: string
  value: ReactNode
  mono?: boolean
}

export function MetaRow({ label, value, mono }: MetaRowProps) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6">
      <dt className="text-xs sm:text-sm text-mute">{label}</dt>
      <dd
        className={`text-xs sm:text-sm font-medium break-all text-ink sm:text-right ${
          mono ? 'font-mono' : ''
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

export function MetaList({ children }: { children: ReactNode }) {
  return <dl className="meta-divider">{children}</dl>
}
