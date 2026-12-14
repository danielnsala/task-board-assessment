import { useCallback, useEffect, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type GuestState =
  | { status: 'loading'; session: null; error: null }
  | { status: 'ready'; session: Session; error: null }
  | { status: 'error'; session: null; error: string }

// Share an in-flight request between hook instances.
// This also prevents duplicate sign-ins during React Strict Mode checks.
let pendingSession: Promise<Session> | null = null

async function restoreOrCreateSession(): Promise<Session> {
  const { data: existing, error: restoreError } =
    await supabase.auth.getSession()

  if (restoreError) throw restoreError
  if (existing.session) return existing.session

  const { data, error } = await supabase.auth.signInAnonymously()

  if (error) throw error
  if (!data.session) {
    throw new Error('Supabase did not return a guest session.')
  }

  return data.session
}

function ensureGuestSession(): Promise<Session> {
  if (!pendingSession) {
    pendingSession = restoreOrCreateSession().finally(() => {
      pendingSession = null
    })
  }

  return pendingSession
}

export function useGuestSession() {
  const [attempt, setAttempt] = useState(0)

  const [state, setState] = useState<GuestState>({
    status: 'loading',
    session: null,
    error: null,
  })

  const retry = useCallback(() => {
    setState({
      status: 'loading',
      session: null,
      error: null,
    })
    setAttempt((current) => current + 1)
  }, [])

  useEffect(() => {
    let active = true

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return

      if (session) {
        setState({
          status: 'ready',
          session,
          error: null,
        })
      } else if (event === 'SIGNED_OUT') {
        setState({
          status: 'error',
          session: null,
          error:
            'Your guest session ended. Retry to start a new guest board.',
        })
      }
    })

    void ensureGuestSession()
      .then((session) => {
        if (!active) return

        setState({
          status: 'ready',
          session,
          error: null,
        })
      })
      .catch((error: unknown) => {
        if (!active) return

        setState({
          status: 'error',
          session: null,
          error:
            error instanceof Error
              ? error.message
              : 'Unable to start your guest session. Please retry.',
        })
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [attempt])

  return { ...state, retry }
}