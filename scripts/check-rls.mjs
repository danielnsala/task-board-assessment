import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const url = process.env.VITE_SUPABASE_URL
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY

assert.ok(url && key, 'Missing Supabase settings in .env.local')

function makeClient() {
  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}

const guestA = makeClient()
const guestB = makeClient()
const visitor = makeClient()

const taskAId = randomUUID()
const taskBId = randomUUID()

async function signIn(client, label) {
  const { data, error } = await client.auth.signInAnonymously()
  assert.equal(error, null, `${label}: ${error?.message}`)
  assert.ok(data.user, `${label}: no user returned`)
  return data.user.id
}

async function createOwnTask(client, id, label) {
  const { data, error } = await client
    .from('tasks')
    .insert({ id, title: label })
    .select('id,user_id,title,status')
    .single()

  assert.equal(error, null, `${label}: ${error?.message}`)
  return data
}

try {
  const userAId = await signIn(guestA, 'Guest A sign-in')
  const userBId = await signIn(guestB, 'Guest B sign-in')

  assert.notEqual(userAId, userBId)

  const taskA = await createOwnTask(guestA, taskAId, 'RLS check A')
  const taskB = await createOwnTask(guestB, taskBId, 'RLS check B')

  assert.equal(taskA.user_id, userAId)
  assert.equal(taskB.user_id, userBId)
  console.log('PASS: Guests can create tasks with their own ownership.')

  const ownRead = await guestA
    .from('tasks')
    .select('id')
    .eq('id', taskAId)

  assert.equal(ownRead.error, null)
  assert.equal(ownRead.data.length, 1)
  console.log('PASS: Owner can read their task.')

  const foreignRead = await guestB
    .from('tasks')
    .select('id')
    .eq('id', taskAId)

  assert.equal(foreignRead.error, null)
  assert.deepEqual(foreignRead.data, [])
  console.log('PASS: Another guest cannot read the task.')

  const foreignUpdate = await guestB
    .from('tasks')
    .update({ title: 'Unauthorized change' })
    .eq('id', taskAId)
    .select('id')

  assert.equal(foreignUpdate.error, null)
  assert.deepEqual(foreignUpdate.data, [])
  console.log('PASS: Another guest cannot update the task.')

  const foreignDelete = await guestB
    .from('tasks')
    .delete()
    .eq('id', taskAId)
    .select('id')

  assert.equal(foreignDelete.error, null)
  assert.deepEqual(foreignDelete.data, [])
  console.log('PASS: Another guest cannot delete the task.')

  const spoofedInsert = await guestB
    .from('tasks')
    .insert({
      id: randomUUID(),
      title: 'Ownership spoof check',
      user_id: userAId,
    })

  assert.equal(
    spoofedInsert.error?.code,
    '42501',
    'Expected an RLS permission error for spoofed ownership.',
  )
  console.log('PASS: A guest cannot create a task owned by another guest.')

  const visitorRead = await visitor
    .from('tasks')
    .select('id')
    .eq('id', taskAId)

  assert.equal(
    visitorRead.error?.code,
    '42501',
    'Expected a permission error for an unauthenticated visitor.',
  )
  console.log('PASS: Unauthenticated visitors cannot read tasks.')

  const ownerUpdate = await guestA
    .from('tasks')
    .update({ title: 'Owner edit succeeded', status: 'in_progress' })
    .eq('id', taskAId)
    .select('id,title,status')
    .single()

  assert.equal(ownerUpdate.error, null)
  assert.equal(ownerUpdate.data.title, 'Owner edit succeeded')
  assert.equal(ownerUpdate.data.status, 'in_progress')
  console.log('PASS: Owner can update the task; foreign attempts did not delete it.')

  const ownershipChange = await guestA
    .from('tasks')
    .update({ user_id: userBId })
    .eq('id', taskAId)
    .select('user_id')
    .single()

  assert.equal(ownershipChange.error, null)
  assert.equal(ownershipChange.data.user_id, userAId)
  console.log('PASS: The database trigger preserves task ownership.')

  const ownerDelete = await guestA
    .from('tasks')
    .delete()
    .eq('id', taskAId)
    .select('id')

  assert.equal(ownerDelete.error, null)
  assert.equal(ownerDelete.data.length, 1)
  console.log('PASS: Owner can delete their task.')

  console.log('\nAll task ownership checks passed.')
} catch (error) {
  console.error('\nFAIL:', error.message)
  process.exitCode = 1
} finally {
  // Remove only the two task IDs reserved for this test.
  const cleanup = await Promise.all([
    guestA.from('tasks').delete().in('id', [taskAId, taskBId]),
    guestB.from('tasks').delete().in('id', [taskAId, taskBId]),
  ])

  for (const result of cleanup) {
    if (result.error) {
      console.error('Cleanup warning:', result.error.message)
      process.exitCode = 1
    }
  }
}