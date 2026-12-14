import { TaskDiscussion } from './TaskDiscussion'
import { useWorkspaceCatalog } from './CatalogContext'
import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { BOARD_COLUMNS, PRIORITY_LABELS, TASK_PRIORITIES } from '../types/task'
import type { Task, TaskInput, TaskPriority, TaskStatus } from '../types/task'

interface TaskDialogProps {
  task?: Task
  initialStatus?: TaskStatus
  isSaving: boolean
  onSave: (input: TaskInput) => Promise<boolean>
  onDelete?: () => Promise<boolean>
  onClose: () => void
}

// The parent mounts a fresh dialog for each create/edit action.
export function TaskDialog({
  task,
  initialStatus = 'todo',
  isSaving,
  onSave,
  onDelete,
  onClose,
}: TaskDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const actionInFlight = useRef(false)
  const headingId = useId()
  const errorId = useId()

  const { labels, members } = useWorkspaceCatalog()
  const [assigneeId, setAssigneeId] = useState(task?.assignee_id ?? '')
  const [labelIds, setLabelIds] = useState<string[]>(task?.label_ids ?? [])
  const [discussionBusy, setDiscussionBusy] = useState(false)
  const [title, setTitle] = useState(task?.title ?? '')
  const [description, setDescription] = useState(task?.description ?? '')
  const [status, setStatus] = useState<TaskStatus>(
    task?.status ?? initialStatus,
  )
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? 'normal',
  )
  const [dueDate, setDueDate] = useState(task?.due_date ?? '')
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)

  const disabled = isSaving || busy || discussionBusy

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const previousFocus = document.activeElement

    dialog.showModal()

    return () => {
      dialog.close()

      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus()
      }
    }
  }, [])

  function requestClose() {
    if (!disabled && !actionInFlight.current) {
      onClose()
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (disabled || actionInFlight.current) return

    if (!title.trim()) {
      setError('Please enter a task title.')
      return
    }

    actionInFlight.current = true
    setBusy(true)
    setError(null)

    try {
      const saved = await onSave({
        title: title.trim(),
        description,
        status,
        priority,
        due_date: dueDate || null,
        assignee_id: assigneeId || null,
        label_ids: labelIds,
      })

      if (saved) {
        onClose()
      } else {
        setError(
          'The task was not saved. Your changes are still here—please retry.',
        )
      }
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to save the task. Please retry.',
      )
    } finally {
      actionInFlight.current = false
      setBusy(false)
    }
  }

  async function handleDelete() {
    if (!onDelete || disabled || actionInFlight.current) return

    actionInFlight.current = true
    setBusy(true)
    setError(null)

    try {
      const deleted = await onDelete()

      if (deleted) {
        onClose()
      } else {
        setError('The task was not deleted. Please retry.')
      }
    } catch (cause: unknown) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'Unable to delete the task. Please retry.',
      )
    } finally {
      actionInFlight.current = false
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="task-dialog"
      aria-labelledby={headingId}
      aria-describedby={error ? errorId : undefined}
      onCancel={(event) => {
        event.preventDefault()
        requestClose()
      }}
    >
      <form onSubmit={handleSubmit} aria-busy={disabled}>
        <header className="dialog-header">
          <div>
            <p className="eyebrow">
              {task ? 'Task details' : 'Make room for your next idea'}
            </p>
            <h2 id={headingId}>{task ? 'Edit task' : 'Create a task'}</h2>
          </div>

          <button
            type="button"
            className="icon-button"
            aria-label="Close task dialog"
            disabled={disabled}
            onClick={requestClose}
          >
            ×
          </button>
        </header>

        <fieldset className="task-fields" disabled={disabled}>
          <label>
            Title <span aria-hidden="true">*</span>
            <input
              autoFocus
              required
              maxLength={200}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="What needs to get done?"
            />
          </label>

          <label>
            Description
            <textarea
              rows={5}
              maxLength={5000}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add context, notes, or a definition of done…"
            />
          </label>

          <div className="form-row">
            <label>
              Status
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as TaskStatus)
                }
              >
                {BOARD_COLUMNS.map((column) => (
                  <option key={column.id} value={column.id}>
                    {column.title}
                  </option>
                ))}
              </select>
            </label>

            <label>
              Priority
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as TaskPriority)
                }
              >
                {TASK_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label>
            Due date
            <input
              type="date"
              min="0001-01-01"
              max="9999-12-31"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
          </label>
          <label>
            Assignee
            <select
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </select>
          </label>
          <div className="label-picker">
            <p>
              Labels <small>Choose up to 20</small>
            </p>
            {labels.length ? (
              <div>
                {labels.map((label) => (
                  <label className="label-choice" key={label.id}>
                    <input
                      type="checkbox"
                      checked={labelIds.includes(label.id)}
                      disabled={
                        disabled ||
                        (!labelIds.includes(label.id) && labelIds.length >= 20)
                      }
                      onChange={(event) =>
                        setLabelIds((current) =>
                          event.target.checked
                            ? [...current, label.id]
                            : current.filter((id) => id !== label.id),
                        )
                      }
                    />
                    <span
                      className="label-dot"
                      style={{ backgroundColor: label.color }}
                      aria-hidden="true"
                    />
                    {label.name}
                  </label>
                ))}
              </div>
            ) : (
              <small>Create labels using Manage labels on your board.</small>
            )}
          </div>
        </fieldset>

        {error && (
          <p id={errorId} className="form-error" role="alert">
            {error}
          </p>
        )}

        {confirmDelete && (
          <div className="delete-confirmation">
            <p>Delete this task permanently? This cannot be undone.</p>

            <div className="dialog-actions">
              <button
                type="button"
                className="button button-secondary"
                disabled={disabled}
                onClick={() => setConfirmDelete(false)}
              >
                Keep task
              </button>

              <button
                type="button"
                className="button button-danger"
                disabled={disabled}
                onClick={() => void handleDelete()}
              >
                {disabled ? 'Please wait…' : 'Yes, delete task'}
              </button>
            </div>
          </div>
        )}

        <footer className="dialog-footer">
          <div>
            {task && onDelete && !confirmDelete && (
              <button
                type="button"
                className="button button-danger-quiet"
                disabled={disabled}
                onClick={() => setConfirmDelete(true)}
              >
                Delete task
              </button>
            )}
          </div>

          <div className="dialog-actions">
            <button
              type="button"
              className="button button-secondary"
              disabled={disabled}
              onClick={requestClose}
            >
              Cancel
            </button>

            <button
              type="submit"
              className="button button-primary"
              disabled={disabled || confirmDelete}
            >
              {disabled
                ? 'Please wait…'
                : task
                  ? 'Save changes'
                  : 'Create task'}
            </button>
          </div>
        </footer>
      </form>
      {task && (
        <TaskDiscussion
          taskId={task.id}
          disabled={isSaving || busy}
          onBusyChange={setDiscussionBusy}
        />
      )}
    </dialog>
  )
}
