import { useDroppable } from '@dnd-kit/core'
import { TaskCard } from './TaskCard'
import type { Task, TaskStatus } from '../types/task'

interface BoardColumnProps {
  id: TaskStatus
  title: string
  tasks: Task[]
  disabled: boolean
  hasFilters: boolean
  onOpenTask: (task: Task) => void
  onAddTask: (status: TaskStatus) => void
}

export function BoardColumn({
  id,
  title,
  tasks,
  disabled,
  hasFilters,
  onOpenTask,
  onAddTask,
}: BoardColumnProps) {
  const { setNodeRef, isOver } = useDroppable({
    id,
    disabled,
  })

  return (
    <section
      ref={setNodeRef}
      className={`board-column column-${id}${isOver ? ' column-over' : ''}`}
      aria-labelledby={`column-heading-${id}`}
    >
      <header className="column-header">
        <div className="column-heading">
          <span className="status-dot" aria-hidden="true" />
          <h2 id={`column-heading-${id}`}>{title}</h2>
          <span className="column-count">{tasks.length}</span>
        </div>

        <button
          type="button"
          className="icon-button"
          aria-label={`Add task to ${title}`}
          disabled={disabled}
          onClick={() => onAddTask(id)}
        >
          +
        </button>
      </header>

      <div className="column-tasks">
        {tasks.map((task) => (
          <TaskCard
            key={task.id}
            task={task}
            disabled={disabled}
            onOpen={onOpenTask}
          />
        ))}

        {tasks.length === 0 && (
          <div className="column-empty">
            <span aria-hidden="true">＋</span>
            <p>
              {hasFilters
                ? 'No matching tasks'
                : 'A little space for what’s next'}
            </p>
            <small>
              {hasFilters
                ? 'Try adjusting your filters.'
                : 'Add a task or drop one here.'}
            </small>
          </div>
        )}
      </div>

      <button
        type="button"
        className="column-add-button"
        disabled={disabled}
        onClick={() => onAddTask(id)}
      >
        <span aria-hidden="true">+</span> Add task
      </button>
    </section>
  )
}
