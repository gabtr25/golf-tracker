import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router'
import { Icon, type IconName } from './Icon'
import { t } from '../i18n/fr'

type Variant = 'primary' | 'cta' | 'secondary' | 'ghost' | 'danger'

const variantClass: Record<Variant, string> = {
  primary: 'bg-green text-white hover:bg-green-dark border border-green',
  cta: 'bg-yellow text-ink hover:bg-yellow-dark border border-yellow-dark/40',
  secondary: 'bg-white text-green border border-line hover:border-green hover:bg-green-soft',
  ghost: 'bg-transparent text-green border border-transparent hover:bg-green-soft',
  danger: 'bg-white text-danger border border-danger/40 hover:bg-danger-bg',
}

const sizeClass = {
  md: 'min-h-11 px-4 py-2 text-[0.98rem] gap-2 rounded-xl',
  lg: 'min-h-14 px-6 py-3 text-lg gap-2.5 rounded-2xl',
}

export function btnClass(variant: Variant = 'secondary', size: 'md' | 'lg' = 'md', extra = '') {
  return `inline-flex items-center justify-center font-semibold transition-[color,background-color,border-color,transform] duration-200 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50 ${variantClass[variant]} ${sizeClass[size]} ${extra}`
}

export function Button({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  size?: 'md' | 'lg'
  icon?: IconName
}) {
  return (
    <button type={type} className={btnClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'lg' ? 24 : 20} />}
      {children}
    </button>
  )
}

export function ButtonLink({
  variant = 'secondary',
  size = 'md',
  icon,
  className = '',
  children,
  ...rest
}: LinkProps & { variant?: Variant; size?: 'md' | 'lg'; icon?: IconName }) {
  return (
    <Link className={btnClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} size={size === 'lg' ? 24 : 20} />}
      {children}
    </Link>
  )
}

export function Card({
  className = '',
  tight = false,
  children,
}: {
  className?: string
  /** Marges réduites (carte de pointage). */
  tight?: boolean
  children: ReactNode
}) {
  return <section className={`card ${tight ? 'p-4' : 'p-5 md:p-6'} ${className}`}>{children}</section>
}

export function PageHeader({
  title,
  subtitle,
  back,
  actions,
}: {
  title: string
  subtitle?: string
  back?: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {back && (
          <Link
            to={back}
            className="mb-2 inline-flex min-h-11 items-center gap-1 font-semibold text-green hover:underline"
          >
            <Icon name="chevronLeft" size={20} />
            {t.common.back}
          </Link>
        )}
        <h1 className="text-[2rem] leading-tight font-bold text-ink md:text-[2.3rem]">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
    </header>
  )
}

type BadgeTone = 'neutral' | 'green' | 'blue' | 'orange' | 'yellow'
const badgeTone: Record<BadgeTone, string> = {
  neutral: 'bg-page text-ink-2 border-line',
  green: 'bg-green-soft text-green border-green/20',
  blue: 'bg-birdie-bg text-birdie-ink border-birdie/20',
  orange: 'bg-double-bg text-double border-double/20',
  yellow: 'bg-bogey-bg text-[#7a5408] border-bogey/30',
}

export function Badge({ tone = 'neutral', children }: { tone?: BadgeTone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[0.82rem] font-semibold whitespace-nowrap ${badgeTone[tone]}`}
    >
      {children}
    </span>
  )
}

/** Contrôle segmenté (choix exclusif) accessible : groupe de boutons radio. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  name,
}: {
  label: string
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (v: T) => void
  name: string
}) {
  return (
    <fieldset>
      <legend className="field-label">{label}</legend>
      <div className="inline-flex flex-wrap gap-1 rounded-2xl border border-line bg-page p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className={`flex min-h-11 cursor-pointer items-center rounded-xl px-4 font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-yellow ${
              value === o.value ? 'bg-green text-white' : 'text-ink-2 hover:bg-white'
            } ${o.disabled ? 'cursor-not-allowed opacity-40' : ''}`}
          >
            <input
              type="radio"
              className="sr-only"
              name={name}
              value={o.value}
              checked={value === o.value}
              disabled={o.disabled}
              onChange={() => onChange(o.value)}
            />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
}) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 font-semibold text-ink select-none">
      <input
        type="checkbox"
        role="switch"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span
        aria-hidden="true"
        className={`relative h-7 w-12 rounded-full transition-colors peer-focus-visible:outline-3 peer-focus-visible:outline-yellow ${
          checked ? 'bg-green' : 'bg-line'
        }`}
      >
        <span
          className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-5' : ''
          }`}
        />
      </span>
      {label}
    </label>
  )
}

export function Stat({
  label,
  value,
  hint,
}: {
  label: ReactNode
  value: ReactNode
  hint?: ReactNode
}) {
  return (
    <div className="card p-5">
      <div className="text-[0.95rem] font-semibold text-ink-2">{label}</div>
      <div className="font-display mt-1 text-[2.4rem] leading-none font-bold text-ink">{value}</div>
      {hint && <div className="mt-2 text-sm text-ink-2">{hint}</div>}
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: IconName
  title?: string
  text: string
  action?: ReactNode
}) {
  return (
    <div className="card flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-soft text-green">
        <Icon name={icon} size={32} />
      </div>
      {title && <h2 className="mb-2 text-2xl font-bold">{title}</h2>}
      <p className="max-w-md text-ink-2">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}
