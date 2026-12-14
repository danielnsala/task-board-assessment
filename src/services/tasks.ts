import { supabase } from '../lib/supabase'
import { TASK_PRIORITIES, TASK_STATUSES } from '../types/task'
import type { Task, TaskInput, TaskStatus } from '../types/task'

const TASK_FIELDS =
  'id,user_id,title,description,status,priority,due_date,assignee_id,created_at,updated_at,task_labels(label_id)'

type TaskRow = Omit<Task, 'label_ids'> & { task_labels: { label_id: string }[] }
function fromRow(row: TaskRow): Task {
  const { task_labels, ...task } = row
  return { ...task, label_ids: task_labels.map((link) => link.label_id) }
}

function validateTask(input: TaskInput): TaskInput {
  const title = input.title.trim()

  if (!title) {
    throw new Error('Please enter a task title.')
  }

  if (title.length > 200) {
    throw new Error('The title must be 200 characters or fewer.')
  }

  if (input.description.length > 5000) {
    throw new Error('The description must be 5,000 characters or fewer.')
  }

  if (!TASK_STATUSES.includes(input.status)) {
    throw new Error('Please select a valid status.')
  }

  if (!TASK_PRIORITIES.includes(input.priority)) {
    throw new Error('Please select a valid priority.')
  }

  if (input.due_date !== null) {
    const value = input.due_date
    const parsed = new Date(`${value}T00:00:00.000Z`)

    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== value
    ) {
      throw new Error('Please enter a valid due date.')
    }
  }

  return { ...input, title }
}

export async function fetchTasks(): Promise<Task[]> {
  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_FIELDS)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .returns<TaskRow[]>()

  if (error) {
    throw new Error(`Unable to load tasks: ${error.message}`)
  }

  return (data ?? []).map(fromRow)
}

async function saveTask(id: string | null, input: TaskInput): Promise<Task> {
  const { label_ids, ...values } = validateTask(input)
  const { data, error } = await supabase.rpc('save_task', {
    p_id: id,
    p_task: values,
    p_label_ids: label_ids,
  })
  if (error) throw new Error(`Unable to save task: ${error.message}`)
  if (!data) throw new Error('No saved task returned.')
  return data as Task
}

export function createTask(input: TaskInput): Promise<Task> {
  return saveTask(null, input)
}

export function updateTask(id: string, input: TaskInput): Promise<Task> {
  return saveTask(id, input)
}

export async function moveTask(id: string, status: TaskStatus): Promise<Task> {
  if (!TASK_STATUSES.includes(status)) {
    throw new Error('Please select a valid status.')
  }

  // Update only status so dragging cannot overwrite other task fields.
  const { data, error } = await supabase
    .from('tasks')
    .update({ status })
    .eq('id', id)
    .select(TASK_FIELDS)
    .returns<TaskRow[]>()
    .single()

  if (error) {
    throw new Error(`Unable to move the task: ${error.message}`)
  }

  return fromRow(data)
}

export async function deleteTask(id: string): Promise<void> {
  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', id)
    .select('id')

  if (error) {
    throw new Error(`Unable to delete the task: ${error.message}`)
  }

  if (!data?.length) {
    throw new Error(
      'The task could not be deleted. It may no longer be available.',
    )
  }
}
