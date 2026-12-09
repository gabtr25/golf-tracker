import { t } from '../i18n/fr'

const LOCALE = 'fr-CA'

/** Date locale du jour au format ISO AAAA-MM-JJ (sans décalage UTC). */
export function todayIso(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Convertit 'AAAA-MM-JJ' en Date locale (midi, pour éviter les surprises de fuseau). */
export function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1, 12)
}

/** « 14 juin 2026 » */
export function formatDate(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString(LOCALE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/** « 14 juin » */
export function formatDateShort(iso: string): string {
  return parseIsoDate(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' })
}

/** « lundi 8 décembre 2026 » */
export function formatLongDate(d = new Date()): string {
  const s = d.toLocaleDateString(LOCALE, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

export function seasonOf(iso: string): number {
  return Number(iso.slice(0, 4))
}

export function greeting(d = new Date()): string {
  const h = d.getHours()
  if (h < 12) return t.greeting.morning
  if (h < 18) return t.greeting.afternoon
  return t.greeting.evening
}

/** Nombre de jours entiers entre deux dates. */
export function daysBetween(fromIso: string, to = new Date()): number {
  return Math.floor((to.getTime() - new Date(fromIso).getTime()) / 86_400_000)
}

export function formatAverage(n: number | null): string {
  if (n === null) return t.home.kpiNone
  return n.toLocaleString(LOCALE, { maximumFractionDigits: 1, minimumFractionDigits: 1 })
}
