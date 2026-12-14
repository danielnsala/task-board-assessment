export const TASK_STATUSES = [
  'todo',
  'in_progress',
  'in_review',
  'done',
] as const

export type TaskStatus = (typeof TASK_STATUSES)[number]

export const TASK_PRIORITIES = ['low', 'normal', 'high'] as const

export type TaskPriority = (typeof TASK_PRIORITIES)[number]

export const BOARD_COLUMNS: {
  id: TaskStatus
  title: string
}[] = [
  { id: 'todo', title: 'To Do' },
  { id: 'in_progress', title: 'In Progress' },
  { id: 'in_review', title: 'In Review' },
  { id: 'done', title: 'Done' },
]

export const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
}

export interface Task {
  id: string
  user_id: string
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
  assignee_id: string | null
  label_ids: string[]
  created_at: string
  updated_at: string
}

// Only these fields may be supplied by the task form.
// IDs, ownership, and timestamps are managed separately.
export interface TaskInput {
  assignee_id: string | null
  label_ids: string[]
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  due_date: string | null
}
export interface WorkspaceItem {
  id: string
  user_id: string
  name: string
  color: string
  created_at: string
}
export interface TaskComment {
  id: string
  task_id: string
  body: string
  created_at: string
}
export interface TaskActivity {
  id: string
  task_id: string
  message: string
  created_at: string
}
