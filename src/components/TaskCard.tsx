import { useWorkspaceCatalog, initials } from './CatalogContext'
import { useDraggable } from '@dnd-kit/core'
import { PRIORITY_LABELS } from '../types/task'
import type { Task } from '../types/task'
import { getDueDateInfo } from '../lib/taskDates'

interface TaskCardProps {
  task: Task
  disabled?: boolean
  onOpen: (task: Task) => void
}

export function TaskCard({ task, disabled = false, onOpen }: TaskCardProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: task.id,
      disabled,
    })

  const { labels, members } = useWorkspaceCatalog()
  const taskLabels = labels.filter((label) => task.label_ids.includes(label.id))
  const assignee = members.find((member) => member.id === task.assignee_id)
  const dueDateInfo = getDueDateInfo(task)

  return (
    <article
      ref={setNodeRef}
      className={`task-card${isDragging ? ' task-card-dragging' : ''}`}
    >
      <div className="task-card-top">
        <span className={`priority-badge priority-${task.priority}`}>
          {PRIORITY_LABELS[task.priority]}
        </span>

        <button
          ref={setActivatorNodeRef}
          type="button"
          className="drag-handle"
          disabled={disabled}
          {...attributes}
          {...listeners}
          aria-label={`Move task: ${task.title}`}
        >
          <span aria-hidden="true">⠿</span>
        </button>
      </div>

      <button
        type="button"
        className="task-open-button"
        disabled={disabled}
        onClick={() => onOpen(task)}
      >
        <h3>{task.title}</h3>

        {task.description && (
          <p className="task-description">{task.description}</p>
        )}
      </button>

      {taskLabels.length > 0 && (
        <div className="card-labels">
          {taskLabels.map((label) => (
            <span key={label.id} className="card-label">
              <span
                className="label-dot"
                style={{ backgroundColor: label.color }}
                aria-hidden="true"
              />
              {label.name}
            </span>
          ))}
        </div>
      )}
      {assignee && (
        <div className="card-assignee">
          <span
            className="member-avatar"
            style={{ backgroundColor: assignee.color }}
            aria-hidden="true"
          >
            {initials(assignee.name)}
          </span>
          <span>{assignee.name}</span>
        </div>
      )}
      {task.due_date && dueDateInfo && (
        <div className="task-card-footer">
          <time
            dateTime={task.due_date}
            className={`due-badge due-${dueDateInfo.tone}`}
          >
            {dueDateInfo.label}
          </time>
        </div>
      )}
    </article>
  )
}

// A noninteractive copy follows the pointer during dragging.
export function TaskCardPreview({ task }: { task: Task }) {
  return (
    <div className="task-card task-card-overlay" aria-hidden="true">
      <span className={`priority-badge priority-${task.priority}`}>
        {PRIORITY_LABELS[task.priority]}
      </span>
      <h3>{task.title}</h3>
    </div>
  )
}
