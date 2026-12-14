import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { WorkspaceItem } from '../types/task'
import type { CatalogTable } from '../services/extras'
import { initials } from './CatalogContext'

interface Props {
  table: CatalogTable
  items: WorkspaceItem[]
  busy: boolean
  error: string | null
  onSave: (
    table: CatalogTable,
    name: string,
    color: string,
    id?: string,
  ) => Promise<boolean>
  onRemove: (table: CatalogTable, id: string) => Promise<boolean>
  onClose: () => void
}
export function CatalogManager({
  table,
  items,
  busy,
  error,
  onSave,
  onRemove,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const heading = useId()
  const [editing, setEditing] = useState<string | undefined>()
  const [name, setName] = useState('')
  const [color, setColor] = useState('#27644c')
  const [deleting, setDeleting] = useState<string | null>(null)
  const [localBusy, setLocalBusy] = useState(false)
  const lock = useRef(false)
  const disabled = busy || localBusy
  const isLabels = table === 'labels'
  useEffect(() => {
    const previous = document.activeElement
    ref.current?.showModal()
    const element = ref.current
    return () => {
      element?.close()
      if (previous instanceof HTMLElement && previous.isConnected)
        previous.focus()
    }
  }, [])
  function reset() {
    setEditing(undefined)
    setName('')
    setColor('#27644c')
  }
  async function save(event: FormEvent) {
    event.preventDefault()
    if (disabled || lock.current || !name.trim()) return
    lock.current = true
    setLocalBusy(true)
    try {
      if (await onSave(table, name, color, editing)) reset()
    } finally {
      lock.current = false
      setLocalBusy(false)
    }
  }
  async function remove(id: string) {
    if (disabled || lock.current) return
    lock.current = true
    setLocalBusy(true)
    try {
      if (await onRemove(table, id)) {
        setDeleting(null)
        if (editing === id) reset()
      }
    } finally {
      lock.current = false
      setLocalBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      className="task-dialog catalog-dialog"
      aria-labelledby={heading}
      onCancel={(event) => {
        event.preventDefault()
        if (!disabled) onClose()
      }}
    >
      <div className="catalog-content">
        <header className="dialog-header">
          <div>
            <p className="eyebrow">YOUR WORKSPACE</p>
            <h2 id={heading}>{isLabels ? 'Labels' : 'Team members'}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close manager"
            disabled={disabled}
            onClick={onClose}
          >
            ×
          </button>
        </header>
        <p className="catalog-hint">
          {isLabels
            ? 'Organize tasks with reusable, colored labels.'
            : 'Create assignee records for your private board. These do not invite people or share access.'}
        </p>
        <form className="catalog-form" onSubmit={(event) => void save(event)}>
          <fieldset disabled={disabled} className="catalog-fields">
            <label>
              Name
              <input
                autoFocus
                required
                maxLength={isLabels ? 30 : 60}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder={isLabels ? 'e.g. Design' : 'e.g. Alex Morgan'}
              />
            </label>
            <label>
              Color
              <input
                type="color"
                value={color}
                onChange={(event) => setColor(event.target.value)}
              />
            </label>
            <button className="button button-primary" type="submit">
              {disabled ? 'Saving…' : editing ? 'Save' : 'Add'}
            </button>
            {editing && (
              <button type="button" className="text-button" onClick={reset}>
                Cancel edit
              </button>
            )}
          </fieldset>
        </form>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <ul className="catalog-list">
          {items.map((item) => (
            <li key={item.id}>
              <div className="catalog-item-name">
                <span
                  className={isLabels ? 'label-dot' : 'member-avatar'}
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                >
                  {isLabels ? '' : initials(item.name)}
                </span>
                <span>{item.name}</span>
              </div>
              <div className="dialog-actions">
                <button
                  type="button"
                  className="text-button"
                  disabled={disabled}
                  onClick={() => {
                    setEditing(item.id)
                    setName(item.name)
                    setColor(item.color)
                    setDeleting(null)
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="text-button text-danger"
                  disabled={disabled}
                  onClick={() => setDeleting(item.id)}
                >
                  Remove
                </button>
              </div>
              {deleting === item.id && (
                <div className="catalog-delete">
                  <p>
                    {isLabels
                      ? 'Remove this label from every task?'
                      : 'Remove this member? Their tasks will become unassigned.'}
                  </p>
                  <button
                    type="button"
                    className="button button-danger"
                    disabled={disabled}
                    onClick={() => void remove(item.id)}
                  >
                    Confirm removal
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    disabled={disabled}
                    onClick={() => setDeleting(null)}
                  >
                    Keep
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
        {items.length === 0 && (
          <p className="catalog-hint">
            Nothing here yet. Add your first {isLabels ? 'label' : 'member'}{' '}
            above.
          </p>
        )}
      </div>
    </dialog>
  )
}
