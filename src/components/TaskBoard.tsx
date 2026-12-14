import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import type { DragEndEvent } from '@dnd-kit/core'
import { BOARD_COLUMNS } from '../types/task'
import type { Task, TaskStatus } from '../types/task'
import { BoardColumn } from './BoardColumn'
import { TaskCardPreview } from './TaskCard'

interface TaskBoardProps {
  tasks: Task[]
  disabled: boolean
  hasFilters: boolean
  onOpenTask: (task: Task) => void
  onAddTask: (status: TaskStatus) => void
  onMoveTask: (id: string, status: TaskStatus) => Promise<boolean>
}

export function TaskBoard({
  tasks,
  disabled,
  hasFilters,
  onOpenTask,
  onAddTask,
  onMoveTask,
}: TaskBoardProps) {
  const [activeId, setActiveId] = useState<string | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor),
  )

  const activeTask = tasks.find((task) => task.id === activeId)

  function handleDragEnd(event: DragEndEvent) {
    setActiveId(null)

    if (disabled || !event.over) return

    const destination = BOARD_COLUMNS.find(
      (column) => column.id === event.over?.id,
    )

    if (!destination) return

    const task = tasks.find(
      (item) => item.id === String(event.active.id),
    )

    if (!task || task.status === destination.id) return

    void onMoveTask(task.id, destination.id)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={rectIntersection}
      onDragStart={(event) => {
        if (!disabled) setActiveId(String(event.active.id))
      }}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="task-board" aria-label="Task board">
        {BOARD_COLUMNS.map((column) => (
          <BoardColumn
            key={column.id}
            id={column.id}
            title={column.title}
            tasks={tasks.filter((task) => task.status === column.id)}
            disabled={disabled}
            hasFilters={hasFilters}
            onOpenTask={onOpenTask}
            onAddTask={onAddTask}
          />
        ))}
      </div>

      <DragOverlay dropAnimation={null}>
        {activeTask ? <TaskCardPreview task={activeTask} /> : null}
      </DragOverlay>
    </DndContext>
  )
}