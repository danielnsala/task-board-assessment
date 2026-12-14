import { supabase } from '../lib/supabase'
import type { WorkspaceItem, TaskComment, TaskActivity } from '../types/task'

export type CatalogTable = 'labels' | 'team_members'

export async function fetchCatalog(
  table: CatalogTable,
): Promise<WorkspaceItem[]> {
  const { data, error } = await supabase
    .from(table)
    .select('*')
    .order('name')
    .returns<WorkspaceItem[]>()
  if (error) throw new Error(error.message)
  return data ?? []
}
export async function saveCatalogItem(
  table: CatalogTable,
  name: string,
  color: string,
  id?: string,
): Promise<WorkspaceItem> {
  const values = { name: name.trim(), color }
  const query = id
    ? supabase.from(table).update(values).eq('id', id)
    : supabase.from(table).insert(values)
  const { data, error } = await query
    .select('*')
    .returns<WorkspaceItem[]>()
    .single()
  if (error)
    throw new Error(
      error.code === '23505'
        ? 'That name already exists in your workspace.'
        : error.message,
    )
  return data
}
export async function removeCatalogItem(
  table: CatalogTable,
  id: string,
): Promise<void> {
  const { data, error } = await supabase
    .from(table)
    .delete()
    .eq('id', id)
    .select('id')
  if (error) throw new Error(error.message)
  if (!data?.length) throw new Error('This item is no longer available.')
}
export async function fetchTaskDiscussion(taskId: string) {
  const [comments, activity] = await Promise.all([
    supabase
      .from('comments')
      .select('id,task_id,body,created_at')
      .eq('task_id', taskId)
      .order('created_at')
      .order('id')
      .returns<TaskComment[]>(),
    supabase
      .from('task_activity')
      .select('id,task_id,message,created_at')
      .eq('task_id', taskId)
      .order('created_at')
      .order('id')
      .returns<TaskActivity[]>(),
  ])
  if (comments.error) throw new Error(comments.error.message)
  if (activity.error) throw new Error(activity.error.message)
  return { comments: comments.data ?? [], activity: activity.data ?? [] }
}
export async function addComment(
  taskId: string,
  body: string,
): Promise<TaskComment> {
  const trimmed = body.trim()
  if (!trimmed || trimmed.length > 2000)
    throw new Error('Enter a comment of 1–2,000 characters.')
  const { data, error } = await supabase
    .from('comments')
    .insert({ task_id: taskId, body: trimmed })
    .select('id,task_id,body,created_at')
    .returns<TaskComment[]>()
    .single()
  if (error) throw new Error(error.message)
  return data
}
