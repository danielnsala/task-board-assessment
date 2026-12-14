import type { Task } from '../types/task'

export interface DueDateInfo {
  label: string
  tone: 'neutral' | 'overdue' | 'today' | 'soon'
}

function calendarDayNumber(date: Date): number {
  return Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
  ) / 86_400_000
}

export function getDueDateInfo(
  task: Task,
  now = new Date(),
): DueDateInfo | null {
  if (!task.due_date) return null

  const due = new Date(`${task.due_date}T12:00:00`)

  const formatted = new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(due)

  if (task.status === 'done') {
    return { label: `Due ${formatted}`, tone: 'neutral' }
  }

  const daysAway = calendarDayNumber(due) - calendarDayNumber(now)

  if (daysAway < 0) {
    return { label: `Overdue · ${formatted}`, tone: 'overdue' }
  }

  if (daysAway === 0) {
    return { label: 'Due today', tone: 'today' }
  }

  if (daysAway <= 3) {
    return { label: `Due soon · ${formatted}`, tone: 'soon' }
  }

  return { label: `Due ${formatted}`, tone: 'neutral' }
}