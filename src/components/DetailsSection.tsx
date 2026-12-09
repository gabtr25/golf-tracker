import { useId, useState, type KeyboardEvent } from 'react'
import type { Weather } from '../data/db'
import { Icon } from './Icon'
import { t } from '../i18n/fr'

export const WEATHERS: Weather[] = ['soleil', 'nuageux', 'pluie', 'vent', 'chaud', 'froid']

interface Patch {
  partners: string[]
  weather?: Weather
  mood?: number
  notes: string
}

interface Props {
  partners: string[]
  suggestions: string[]
  weather?: Weather
  mood?: number
  notes: string
  onChange: (p: Partial<Patch>) => void
}

/** Section facultative « Détails » : partenaires, météo, humeur, notes. */
export function DetailsSection({ partners, suggestions, weather, mood, notes, onChange }: Props) {
  const hasAny = partners.length > 0 || !!weather || !!mood || notes.trim() !== ''
  const [open, setOpen] = useState(hasAny)
  const [draft, setDraft] = useState('')
  const listId = useId()
  const panelId = useId()

  const addPartner = (name: string) => {
    const clean = name.trim().replace(/\s+/g, ' ')
    if (!clean) return
    if (!partners.some((p) => p.toLocaleLowerCase('fr-CA') === clean.toLocaleLowerCase('fr-CA')))
      onChange({ partners: [...partners, clean] })
    setDraft('')
  }

  const onPartnerKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault()
      addPartner(draft)
    } else if (e.key === 'Backspace' && draft === '' && partners.length) {
      onChange({ partners: partners.slice(0, -1) })
    }
  }

  const quick = suggestions.filter((s) => !partners.includes(s)).slice(0, 6)

  return (
    <section className="card">
      <button
        type="button"
        className="flex min-h-16 w-full items-center justify-between gap-3 px-5 py-3 text-left md:px-6"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((o) => !o)}
      >
        <span>
          <span className="font-display block text-xl font-bold">{t.entry.details}</span>
          <span className="text-ink-2">
            {t.entry.detailsHint} · {t.common.optional}
          </span>
        </span>
        <Icon name={open ? 'chevronUp' : 'chevronDown'} className="text-green" />
      </button>

      {open && (
        <div id={panelId} className="grid gap-6 border-t border-line px-5 pt-5 pb-6 md:px-6 lg:grid-cols-2">
          {/* Partenaires */}
          <div>
            <label htmlFor={`${listId}-in`} className="field-label">
              {t.entry.partners}
            </label>
            <div className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-line bg-white p-1.5 focus-within:border-green">
              {partners.map((p) => (
                <span
                  key={p}
                  className="inline-flex items-center gap-1 rounded-full bg-green-soft py-1 pr-1 pl-3 font-semibold text-green"
                >
                  {p}
                  <button
                    type="button"
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white"
                    aria-label={t.entry.removePartner(p)}
                    onClick={() => onChange({ partners: partners.filter((x) => x !== p) })}
                  >
                    <Icon name="x" size={16} />
                  </button>
                </span>
              ))}
              <input
                id={`${listId}-in`}
                list={listId}
                className="min-h-9 min-w-40 flex-1 px-2 outline-none"
                value={draft}
                placeholder={t.entry.partnersPlaceholder}
                onChange={(e) => {
                  const v = e.target.value
                  // Choix dans la liste d'autocomplétion : ajout immédiat
                  if (suggestions.includes(v) && !partners.includes(v)) addPartner(v)
                  else setDraft(v)
                }}
                onKeyDown={onPartnerKey}
                onBlur={() => addPartner(draft)}
              />
              <datalist id={listId}>
                {suggestions
                  .filter((s) => !partners.includes(s))
                  .map((s) => (
                    <option key={s} value={s} />
                  ))}
              </datalist>
            </div>
            {quick.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {quick.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => addPartner(s)}
                    className="inline-flex min-h-11 items-center gap-1 rounded-full border border-line bg-white px-3 font-semibold text-ink-2 hover:border-green hover:text-green"
                  >
                    <Icon name="plus" size={16} />
                    {s}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Météo */}
          <fieldset>
            <legend className="field-label">{t.entry.weather}</legend>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {WEATHERS.map((w) => {
                const on = weather === w
                return (
                  <button
                    key={w}
                    type="button"
                    aria-pressed={on}
                    onClick={() => onChange({ weather: on ? undefined : w })}
                    className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border text-[0.85rem] font-semibold transition-colors ${
                      on ? 'border-green bg-green text-white' : 'border-line bg-white text-ink-2 hover:border-green'
                    }`}
                  >
                    <Icon name={w} size={24} />
                    {t.weather[w]}
                  </button>
                )
              })}
            </div>
          </fieldset>

          {/* Humeur */}
          <fieldset>
            <legend className="field-label">{t.entry.mood}</legend>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((m) => {
                const on = mood === m
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    aria-label={`${m} — ${t.entry.moodLabels[m - 1]}`}
                    title={t.entry.moodLabels[m - 1]}
                    onClick={() => onChange({ mood: on ? undefined : m })}
                    className={`font-display flex h-12 w-12 items-center justify-center rounded-full border-2 text-lg font-bold transition-colors ${
                      on
                        ? 'border-yellow-dark bg-yellow text-ink'
                        : mood && m < mood
                          ? 'border-yellow-dark/50 bg-bogey-bg text-ink'
                          : 'border-line bg-white text-ink-2 hover:border-green'
                    }`}
                  >
                    {m}
                  </button>
                )
              })}
            </div>
            <p className="mt-2 min-h-6 font-semibold text-ink-2">{mood ? t.entry.moodLabels[mood - 1] : ''}</p>
          </fieldset>

          {/* Notes */}
          <div>
            <label htmlFor={`${listId}-notes`} className="field-label">
              {t.entry.notes}
            </label>
            <textarea
              id={`${listId}-notes`}
              className="input min-h-24"
              value={notes}
              placeholder={t.entry.notesPlaceholder}
              onChange={(e) => onChange({ notes: e.target.value })}
            />
          </div>
        </div>
      )}
    </section>
  )
}
