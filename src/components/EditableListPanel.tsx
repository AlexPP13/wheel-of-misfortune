import { useId, useRef, type FormEvent } from 'react'

type EditableItem = {
  id: string
  name: string
  meta: string
  highlighted?: boolean
  disabled?: boolean
}

type EditableListPanelProps = {
  buttonLabel: string
  count: number
  inputLabel: string
  inputPlaceholder: string
  items: EditableItem[]
  onInputChange: (value: string) => void
  onRemove: (id: string) => void
  onToggleDisabled?: (id: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  panelLabel: string
  title: string
  value: string
  disabled?: boolean
  tone?: 'fuchsia' | 'orange'
}

function EditableListPanel({
  buttonLabel,
  count,
  disabled = false,
  inputLabel,
  inputPlaceholder,
  items,
  onInputChange,
  onRemove,
  onToggleDisabled,
  onSubmit,
  panelLabel,
  title,
  tone = 'fuchsia',
  value,
}: EditableListPanelProps) {
  const labelClass = tone === 'orange' ? 'text-amber-800/70' : 'text-stone-700/75'
  const headingId = useId()
  const movedUserId = useRef<string | null>(null)
  const groups = [
    {
      id: 'available',
      title: 'Available users',
      items: items.filter((item) => item.disabled),
      emptyMessage: 'No users waiting to join the round.',
      headingClass: 'border-[#8f6a3a]/55',
      action: 'Select for round',
      actionClass: 'dramatic-button-emerald',
    },
    {
      id: 'selected',
      title: 'Selected for the round',
      items: items.filter((item) => !item.disabled),
      emptyMessage: 'Select an available user to add them to the round.',
      headingClass: 'border-[#727436]',
      action: 'Move to available',
      actionClass: 'dramatic-button-muted',
    },
  ]

  return (
    <div className="glass-panel p-6">
      <div className="mb-5 flex items-center justify-between">
        <div>
          <p className={`text-xs font-semibold uppercase tracking-[0.3em] ${labelClass}`}>{panelLabel}</p>
          <h2 className="mt-2 text-2xl font-black uppercase tracking-[-0.03em] text-stone-900">{title}</h2>
        </div>
        <span className="count-pill">{count}</span>
      </div>

      <form className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto]" onSubmit={onSubmit}>
        <input
          className="dramatic-input"
          value={value}
          onChange={(event) => onInputChange(event.target.value)}
          placeholder={inputPlaceholder}
          aria-label={inputLabel}
          disabled={disabled}
        />
        <button type="submit" className="dramatic-button dramatic-button-emerald" disabled={disabled}>
          {buttonLabel}
        </button>
      </form>

      <div className="grid gap-6 md:grid-cols-2">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`${headingId}-${group.id}`} className="min-w-0">
            <div className={`mb-3 flex items-center justify-between gap-3 border-b-2 pb-2 ${group.headingClass}`}>
              <h3 id={`${headingId}-${group.id}`} className="text-lg font-bold text-stone-900">
                {group.title}
              </h3>
              <span className="count-pill">{group.items.length}</span>
            </div>
            {group.items.length === 0 ? (
              <p className="px-1 py-3 text-sm text-stone-700">{group.emptyMessage}</p>
            ) : (
              <ul className="space-y-3">
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className={`list-card sm:flex-wrap ${item.highlighted ? 'list-card-active' : ''}`}
                  >
                    <div className="min-w-0 wrap-anywhere">
                      <strong className="text-stone-900">{item.name}</strong>
                      <span className="mt-1 block text-sm text-stone-700/80">{item.meta}</span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {onToggleDisabled ? (
                        <button
                          ref={(button) => {
                            if (button && movedUserId.current === item.id) {
                              movedUserId.current = null
                              button.focus()
                            }
                          }}
                          type="button"
                          className={`dramatic-button dramatic-button-small ${group.actionClass}`}
                          aria-label={`${group.action}: ${item.name}`}
                          onClick={() => {
                            movedUserId.current = item.id
                            onToggleDisabled(item.id)
                          }}
                          disabled={disabled}
                        >
                          {group.action}
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="dramatic-button dramatic-button-danger dramatic-button-small"
                        aria-label={`Remove ${item.name} from roster`}
                        onClick={() => onRemove(item.id)}
                        disabled={disabled}
                      >
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </div>
  )
}

export default EditableListPanel
