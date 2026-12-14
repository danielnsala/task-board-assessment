import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
assert.ok(url && key, 'Missing .env.local settings')
const client = () =>
  createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
const a = client(),
  b = client(),
  visitor = client()
const memberId = randomUUID(),
  labelId = randomUUID(),
  commentId = randomUUID()
let taskId
async function ok(result) {
  assert.equal(result.error, null, result.error?.message)
  return result.data
}
async function denied(result, message) {
  assert.ok(result.error, message)
}
try {
  const userA = (await ok(await a.auth.signInAnonymously())).user.id
  const userB = (await ok(await b.auth.signInAnonymously())).user.id
  await ok(
    await a
      .from('team_members')
      .insert({ id: memberId, name: 'Security check member' }),
  )
  await ok(
    await a
      .from('labels')
      .insert({ id: labelId, name: 'Security check label' }),
  )
  const input = {
    title: 'Extras security check',
    description: '',
    status: 'todo',
    priority: 'normal',
    due_date: null,
    assignee_id: memberId,
  }
  const task = await ok(
    await a.rpc('save_task', {
      p_id: null,
      p_task: input,
      p_label_ids: [labelId],
    }),
  )
  taskId = task.id
  assert.deepEqual(task.label_ids, [labelId])
  assert.equal(task.assignee_id, memberId)
  await ok(
    await a
      .from('comments')
      .insert({ id: commentId, task_id: taskId, body: 'Private note' }),
  )
  console.log('PASS: Owner can save a task, member, label, and comment.')
  const history = await ok(
    await a.from('task_activity').select('*').eq('task_id', taskId),
  )
  assert.ok(history.some((row) => row.message === 'Created task'))
  assert.ok(
    history.some((row) => row.message === 'Assigned to Security check member'),
  )
  assert.ok(
    history.some((row) => row.message === 'Added label: Security check label'),
  )
  console.log(
    'PASS: Database-generated activity includes creation, assignment, and labels.',
  )
  for (const [table, column, id] of [
    ['team_members', 'id', memberId],
    ['labels', 'id', labelId],
    ['comments', 'id', commentId],
    ['task_labels', 'task_id', taskId],
    ['task_activity', 'task_id', taskId],
  ]) {
    assert.deepEqual(
      await ok(await b.from(table).select('*').eq(column, id)),
      [],
      table,
    )
    await denied(
      await visitor.from(table).select('*').eq(column, id),
      `Visitor must not read ${table}`,
    )
  }
  for (const [table, id] of [
    ['team_members', memberId],
    ['labels', labelId],
    ['comments', commentId],
  ]) {
    assert.deepEqual(
      await ok(await b.from(table).delete().eq('id', id).select('id')),
      [],
    )
  }
  for (const table of ['team_members', 'labels']) {
    const id = table === 'labels' ? labelId : memberId
    assert.deepEqual(
      await ok(
        await b
          .from(table)
          .update({ name: 'Foreign edit' })
          .eq('id', id)
          .select('id'),
      ),
      [],
    )
  }
  console.log(
    'PASS: Catalogs, links, comments, and history are isolated; foreign edits/deletes affect no rows.',
  )
  await denied(
    await b.from('comments').insert({ task_id: taskId, body: 'Cross-owner' }),
    'Foreign comment should fail',
  )
  await denied(
    await b
      .from('tasks')
      .insert({ title: 'Foreign assignee', assignee_id: memberId }),
    'Foreign assignment should fail',
  )
  await denied(
    await b.from('task_labels').insert({ task_id: taskId, label_id: labelId }),
    'Foreign link should fail',
  )
  await denied(
    await b.rpc('save_task', {
      p_id: null,
      p_task: { ...input, assignee_id: null },
      p_label_ids: [labelId],
    }),
    'Foreign label save should fail',
  )
  await denied(
    await b.rpc('save_task', {
      p_id: taskId,
      p_task: { ...input, assignee_id: null },
      p_label_ids: [],
    }),
    'Foreign task save should fail',
  )
  await denied(
    await a.from('labels').update({ user_id: userB }).eq('id', labelId),
    'Owner identity change must fail',
  )
  await denied(
    await a
      .from('task_activity')
      .insert({ user_id: userA, task_id: taskId, message: 'Forged' }),
    'Client history insert must fail',
  )
  await denied(
    await a
      .from('task_activity')
      .update({ message: 'Forged' })
      .eq('task_id', taskId),
    'Client history update must fail',
  )
  await denied(
    await a.from('task_activity').delete().eq('task_id', taskId),
    'Client history delete must fail',
  )
  console.log('PASS: Cross-owner references and forged activity are rejected.')
  await ok(await a.from('team_members').delete().eq('id', memberId))
  const unassigned = await ok(
    await a.from('tasks').select('assignee_id').eq('id', taskId).single(),
  )
  assert.equal(unassigned.assignee_id, null)
  await ok(await a.from('labels').delete().eq('id', labelId))
  assert.deepEqual(
    await ok(await a.from('task_labels').select('*').eq('task_id', taskId)),
    [],
  )
  await ok(await a.from('tasks').delete().eq('id', taskId))
  assert.deepEqual(
    await ok(await a.from('comments').select('*').eq('task_id', taskId)),
    [],
  )
  assert.deepEqual(
    await ok(await a.from('task_activity').select('*').eq('task_id', taskId)),
    [],
  )
  console.log(
    'PASS: Member removal unassigns; label and task deletion clean up dependent rows.',
  )
  console.log('\nAll extras ownership checks passed.')
} catch (error) {
  console.error('FAIL:', error.message)
  process.exitCode = 1
} finally {
  if (taskId) {
    const result = await a.from('tasks').delete().eq('id', taskId)
    if (result.error) {
      console.error('Task cleanup:', result.error.message)
      process.exitCode = 1
    }
  }
  for (const [table, id] of [
    ['team_members', memberId],
    ['labels', labelId],
  ]) {
    const result = await a.from(table).delete().eq('id', id)
    if (result.error) {
      console.error('Cleanup:', result.error.message)
      process.exitCode = 1
    }
  }
}
