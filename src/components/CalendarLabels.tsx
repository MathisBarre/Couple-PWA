// Labels du calendrier commun : un nom et une couleur, partagés par l'espace.
// Par défaut un événement n'en a pas et garde son apparence habituelle.
import { useState } from 'react'
import { LABEL_COLOR_NAMES, LABEL_COLORS, MAX_LABEL, type CalLabel, type LabelColor } from '../../shared/calendar'
import { newEventId, type Calendar } from '../lib/calendar'
import { haptic } from '../lib/haptics'
import { Button, cx, Group, inputClass } from './ui'

/** Pastille de couleur ; sans label, la couleur par défaut de l'espace. */
export function LabelDot({ color, className }: { color?: LabelColor | null; className?: string }) {
  return <span aria-hidden data-lbl={color ?? undefined} className={cx('sk-lbl-dot shrink-0 rounded-full', className)} />
}

/** Nuancier : une goutte par couleur de la palette. */
function Swatches({ value, onChange }: { value: LabelColor; onChange: (c: LabelColor) => void }) {
  return (
    <div role="radiogroup" aria-label="Couleur" className="flex justify-between gap-1 px-1 py-1.5">
      {LABEL_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={c === value}
          aria-label={LABEL_COLOR_NAMES[c]}
          data-lbl={c}
          className="sk-swatch"
          onClick={() => {
            haptic()
            onChange(c)
          }}
        />
      ))}
    </div>
  )
}

/** Première couleur pas encore prise (sinon on recommence la palette). */
const freeColor = (labels: CalLabel[]) => LABEL_COLORS.find((c) => !labels.some((l) => l.color === c)) ?? LABEL_COLORS[labels.length % LABEL_COLORS.length]

const chip = 'sk-key sk-lbl-chip inline-flex min-h-10 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-medium data-pressed:font-semibold'

/**
 * Choix du label dans la fiche d'un événement : « Aucun », les labels déjà créés dans l'espace,
 * et « Nouveau label » (nom + couleur), créé à l'enregistrement de l'événement.
 */
export function LabelPicker({
  labels,
  value,
  draft,
  onChange,
}: {
  labels: CalLabel[]
  /** Label choisi (id), ou null. */
  value: string | null
  /** Nouveau label en cours de création (choisi), ou null. */
  draft: CalLabel | null
  onChange: (value: string | null, draft: CalLabel | null) => void
}) {
  const [creating, setCreating] = useState(draft !== null)
  const [name, setName] = useState(draft?.name ?? '')
  const [color, setColor] = useState<LabelColor>(draft?.color ?? freeColor(labels))
  const [draftId] = useState(() => draft?.id ?? newEventId())

  const pick = (id: string | null) => {
    haptic()
    setCreating(false)
    onChange(id, null)
  }
  const updateDraft = (n: string, c: LabelColor) => {
    setName(n)
    setColor(c)
    const clean = n.trim()
    // Le nom d'un label qui existe déjà : on reprend celui-là plutôt que d'en créer un double.
    const same = labels.find((l) => l.name.localeCompare(clean, 'fr', { sensitivity: 'base' }) === 0)
    if (same) onChange(same.id, null)
    else onChange(null, clean ? { id: draftId, name: clean, color: c } : null)
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-ink-2">Label (facultatif)</span>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Label">
        <button
          type="button"
          className={chip}
          data-pressed={(!creating && value === null) || undefined}
          aria-pressed={!creating && value === null}
          onClick={() => pick(null)}
        >
          Aucun
        </button>
        {labels.map((l) => (
          <button
            key={l.id}
            type="button"
            data-lbl={l.color}
            className={chip}
            data-pressed={(!creating && value === l.id) || undefined}
            aria-pressed={!creating && value === l.id}
            onClick={() => pick(l.id)}
          >
            <LabelDot color={l.color} className="size-3" />
            <span className="max-w-[12rem] truncate">{l.name}</span>
          </button>
        ))}
        <button
          type="button"
          className={cx(chip, 'text-accent')}
          data-pressed={creating || undefined}
          aria-pressed={creating}
          aria-expanded={creating}
          onClick={() => {
            haptic()
            setCreating(true)
            updateDraft(name, color)
          }}
        >
          + Nouveau label
        </button>
      </div>
      {creating && (
        <div className="mt-3 flex flex-col gap-2">
          <div className="flex items-center gap-2.5">
            <LabelDot color={color} className="size-4" />
            <input
              className={inputClass}
              value={name}
              maxLength={MAX_LABEL}
              enterKeyHint="done"
              aria-label="Nom du nouveau label"
              placeholder="Ex. travail, famille, sorties…"
              onChange={(e) => updateDraft(e.target.value, color)}
            />
          </div>
          <Swatches value={color} onChange={(c) => updateDraft(name, c)} />
          <p className="text-xs text-ink-2">
            {value ? 'Ce label existe déjà : c’est lui qui sera utilisé.' : 'Le label sera créé avec l’événement, et proposé ensuite pour les autres.'}
          </p>
        </div>
      )}
    </div>
  )
}

/** Réglages de l'espace Calendrier : renommer, changer la couleur ou supprimer un label. */
export function CalendarLabelsSettings({ calendar }: { calendar: Calendar }) {
  const { labels } = calendar
  const [open, setOpen] = useState<string | null>(null)
  const count = (id: string) => calendar.events.filter((e) => e.label_id === id).length
  return (
    <Group title="Labels">
      {labels.length ? (
        <>
          <p className="mb-2 text-sm text-ink-2">Les couleurs des événements, communes à l’espace.</p>
          <ul className="sk-list -mx-4">
            {labels.map((l) =>
              open === l.id ? (
                <li key={l.id} className="px-4 py-3">
                  <LabelEdit
                    label={l}
                    uses={count(l.id)}
                    onSave={(next) => {
                      calendar.saveLabel(next)
                      setOpen(null)
                    }}
                    onDelete={() => {
                      calendar.removeLabel(l.id)
                      setOpen(null)
                    }}
                    onCancel={() => setOpen(null)}
                  />
                </li>
              ) : (
                <li key={l.id}>
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center gap-3 px-4 py-2.5 text-left active:bg-surface-2"
                    onClick={() => setOpen(l.id)}
                  >
                    <LabelDot color={l.color} className="size-3.5" />
                    <span className="min-w-0 flex-1 truncate font-medium">{l.name}</span>
                    <span className="text-sm text-ink-2">
                      {count(l.id) || 'aucun'} événement
                      {count(l.id) > 1 ? 's' : ''}
                    </span>
                  </button>
                </li>
              ),
            )}
          </ul>
        </>
      ) : (
        <p className="text-sm text-ink-2">
          Aucun label pour l’instant. Dans la fiche d’un événement, choisissez « Nouveau label » pour lui donner un nom et une couleur.
        </p>
      )}
    </Group>
  )
}

function LabelEdit({
  label,
  uses,
  onSave,
  onDelete,
  onCancel,
}: {
  label: CalLabel
  uses: number
  onSave: (l: CalLabel) => void
  onDelete: () => void
  onCancel: () => void
}) {
  const [name, setName] = useState(label.name)
  const [color, setColor] = useState(label.color)
  const [armed, setArmed] = useState(false)
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault()
        if (!name.trim()) return
        haptic()
        onSave({ ...label, name: name.trim(), color })
      }}
    >
      <div className="flex items-center gap-2.5">
        <LabelDot color={color} className="size-4" />
        <input
          className={inputClass}
          value={name}
          maxLength={MAX_LABEL}
          enterKeyHint="done"
          aria-label="Nom du label"
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      <Swatches value={color} onChange={setColor} />
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" className="flex-1" disabled={!name.trim()}>
          Enregistrer
        </Button>
      </div>
      <Button
        type="button"
        variant="ghost"
        className={cx('self-center', armed && 'font-semibold text-accent')}
        onClick={() => (armed ? onDelete() : setArmed(true))}
      >
        {armed ? (uses ? `Confirmer : ${uses} événement${uses > 1 ? 's' : ''} perdront leur couleur` : 'Confirmer la suppression') : 'Supprimer le label'}
      </Button>
    </form>
  )
}
