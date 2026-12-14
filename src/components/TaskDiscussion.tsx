import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { addComment, fetchTaskDiscussion } from '../services/extras'
import type { TaskActivity, TaskComment } from '../types/task'

export function TaskDiscussion({
  taskId,
  onBusyChange,
  disabled = false,
}: {
  taskId: string
  disabled?: boolean
  onBusyChange: (busy: boolean) => void
}) {
  const [comments, setComments] = useState<TaskComment[]>([])
  const [activity, setActivity] = useState<TaskActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [tab, setTab] = useState<'comments' | 'activity'>('comments')
  const active = useRef(false)
  const generation = useRef(0)
  const lock = useRef(false)
  const load = useCallback(async () => {
    const version = ++generation.current
    setLoading(true)
    setError(null)
    try {
      const data = await fetchTaskDiscussion(taskId)
      if (active.current && version === generation.current) {
        setComments(data.comments)
        setActivity(data.activity)
      }
    } catch (cause) {
      if (active.current && version === generation.current)
        setError(
          cause instanceof Error
            ? cause.message
            : 'Unable to load task history.',
        )
    } finally {
      if (active.current && version === generation.current) setLoading(false)
    }
  }, [taskId])
  useEffect(() => {
    active.current = true
    const version = ++generation.current
    void fetchTaskDiscussion(taskId)
      .then((data) => {
        if (active.current && version === generation.current) {
          setComments(data.comments)
          setActivity(data.activity)
        }
      })
      .catch((cause: unknown) => {
        if (active.current && version === generation.current)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Unable to load task history.',
          )
      })
      .finally(() => {
        if (active.current && version === generation.current) setLoading(false)
      })
    return () => {
      active.current = false
      generation.current += 1
    }
  }, [taskId])
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (disabled || !draft.trim() || posting || lock.current) return
    lock.current = true
    setPosting(true)
    onBusyChange(true)
    setError(null)
    try {
      const added = await addComment(taskId, draft)
      if (active.current) {
        setComments((current) => [...current, added])
        setDraft('')
      }
    } catch (cause) {
      if (active.current)
        setError(
          cause instanceof Error ? cause.message : 'Unable to post comment.',
        )
    } finally {
      lock.current = false
      if (active.current) {
        setPosting(false)
        onBusyChange(false)
      }
    }
  }
  return (
    <section className="discussion" aria-label="Task comments and activity">
      <div className="discussion-tabs">
        <button
          type="button"
          aria-pressed={tab === 'comments'}
          onClick={() => setTab('comments')}
        >
          Comments ({comments.length})
        </button>
        <button
          type="button"
          aria-pressed={tab === 'activity'}
          onClick={() => setTab('activity')}
        >
          Activity ({activity.length})
        </button>
        <button
          type="button"
          className="text-button"
          disabled={disabled || loading || posting}
          onClick={() => void load()}
        >
          Refresh
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {loading ? (
        <p role="status" className="catalog-hint">
          Loading conversation and history…
        </p>
      ) : tab === 'comments' ? (
        <>
          <ol className="comment-list">
            {comments.map((comment) => (
              <li key={comment.id}>
                <div>
                  <strong>You · Guest</strong>
                  <time dateTime={comment.created_at}>
                    {new Date(comment.created_at).toLocaleString()}
                  </time>
                </div>
                <p>{comment.body}</p>
              </li>
            ))}
          </ol>
          {!comments.length && (
            <p className="catalog-hint">
              No comments yet. Leave some context for your future self.
            </p>
          )}
        </>
      ) : (
        <>
          <ol className="activity-list">
            {activity.map((item) => (
              <li key={item.id}>
                <span aria-hidden="true">•</span>
                <div>
                  <p>{item.message}</p>
                  <time dateTime={item.created_at}>
                    {new Date(item.created_at).toLocaleString()}
                  </time>
                </div>
              </li>
            ))}
          </ol>
          {!activity.length && (
            <p className="catalog-hint">
              No recorded activity yet. History starts when this feature is
              installed.
            </p>
          )}
        </>
      )}
      {tab === 'comments' && (
        <form className="comment-form" onSubmit={(event) => void submit(event)}>
          <label>
            Add a comment
            <textarea
              required
              maxLength={2000}
              rows={3}
              value={draft}
              disabled={disabled || posting}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Add a note or update…"
            />
          </label>
          <button
            className="button button-primary"
            type="submit"
            disabled={disabled || posting || !draft.trim()}
          >
            {posting ? 'Posting…' : 'Post comment'}
          </button>
        </form>
      )}
    </section>
  )
}
