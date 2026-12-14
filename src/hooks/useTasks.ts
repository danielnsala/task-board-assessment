import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createTask,
  deleteTask,
  fetchTasks,
  moveTask,
  updateTask,
} from '../services/tasks'
import type { Task, TaskInput, TaskStatus } from '../types/task'

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.'
}

// Mount this hook inside a workspace keyed by the guest's user ID.
// That ensures task state is discarded when the guest changes.
export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const mounted = useRef(false)
  const loading = useRef(true)
  const saving = useRef(false)
  const loadVersion = useRef(0)
  const tasksRef = useRef<Task[]>([])

  const replaceTasks = useCallback(
    (change: (current: Task[]) => Task[]) => {
      const next = change(tasksRef.current)
      tasksRef.current = next

      if (mounted.current) {
        setTasks(next)
      }
    },
    [],
  )

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  const reload = useCallback(async (): Promise<void> => {
    // Avoid a fetch overwriting a change that is still being saved.
    if (saving.current) return

    const version = ++loadVersion.current
    loading.current = true

    if (mounted.current) {
      setIsLoading(true)
      setError(null)
    }

    try {
      const result = await fetchTasks()

      if (!mounted.current || version !== loadVersion.current) return

      replaceTasks(() => result)
    } catch (cause: unknown) {
      if (mounted.current && version === loadVersion.current) {
        setError(errorMessage(cause))
      }
    } finally {
      if (mounted.current && version === loadVersion.current) {
        loading.current = false
        setIsLoading(false)
      }
    }
  }, [replaceTasks])

  useEffect(() => {
    mounted.current = true
    void reload()

    return () => {
      mounted.current = false
      loadVersion.current += 1
    }
  }, [reload])

  const runMutation = useCallback(
    async (operation: () => Promise<void>): Promise<boolean> => {
      // The ref blocks double clicks before React renders again.
      if (!mounted.current || loading.current || saving.current) {
        return false
      }

      saving.current = true
      setIsSaving(true)
      setError(null)

      try {
        await operation()
        return true
      } catch (cause: unknown) {
        if (mounted.current) {
          setError(errorMessage(cause))
        }

        return false
      } finally {
        saving.current = false

        if (mounted.current) {
          setIsSaving(false)
        }
      }
    },
    [],
  )

  const addTask = useCallback(
    (input: TaskInput): Promise<boolean> =>
      runMutation(async () => {
        const created = await createTask(input)

        if (mounted.current) {
          replaceTasks((current) => [created, ...current])
        }
      }),
    [replaceTasks, runMutation],
  )

  const editTask = useCallback(
    (id: string, input: TaskInput): Promise<boolean> =>
      runMutation(async () => {
        const updated = await updateTask(id, input)

        if (mounted.current) {
          replaceTasks((current) =>
            current.map((task) => (task.id === id ? updated : task)),
          )
        }
      }),
    [replaceTasks, runMutation],
  )

  const removeTask = useCallback(
    (id: string): Promise<boolean> =>
      runMutation(async () => {
        await deleteTask(id)

        if (mounted.current) {
          replaceTasks((current) =>
            current.filter((task) => task.id !== id),
          )
        }
      }),
    [replaceTasks, runMutation],
  )

  const changeStatus = useCallback(
    (id: string, status: TaskStatus): Promise<boolean> => {
      const previous = tasksRef.current.find((task) => task.id === id)

      if (!previous) return Promise.resolve(false)
      if (previous.status === status) return Promise.resolve(true)

      return runMutation(async () => {
        // Move immediately so dragging feels responsive.
        replaceTasks((current) =>
          current.map((task) =>
            task.id === id ? { ...task, status } : task,
          ),
        )

        try {
          const updated = await moveTask(id, status)

          if (mounted.current) {
            replaceTasks((current) =>
              current.map((task) => (task.id === id ? updated : task)),
            )
          }
        } catch (cause: unknown) {
          // Restore the original task if saving fails.
          if (mounted.current) {
            replaceTasks((current) =>
              current.map((task) => (task.id === id ? previous : task)),
            )
          }

          throw cause
        }
      })
    },
    [replaceTasks, runMutation],
  )

  return {
    tasks,
    isLoading,
    isSaving,
    error,
    reload,
    clearError,
    addTask,
    editTask,
    removeTask,
    changeStatus,
  }
}