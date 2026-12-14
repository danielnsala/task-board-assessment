import { useCallback, useEffect, useRef, useState } from 'react'
import {
  fetchCatalog,
  saveCatalogItem,
  removeCatalogItem,
} from '../services/extras'
import type { CatalogTable } from '../services/extras'
import type { WorkspaceItem } from '../types/task'

export function useCatalogs() {
  const [labels, setLabels] = useState<WorkspaceItem[]>([])
  const [members, setMembers] = useState<WorkspaceItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const active = useRef(false)
  const sequence = useRef(0)
  const lock = useRef(false)

  const reload = useCallback(async () => {
    const version = ++sequence.current
    setLoading(true)
    setError(null)
    try {
      const [nextLabels, nextMembers] = await Promise.all([
        fetchCatalog('labels'),
        fetchCatalog('team_members'),
      ])
      if (!active.current || version !== sequence.current) return
      setLabels(nextLabels)
      setMembers(nextMembers)
    } catch (cause) {
      if (active.current && version === sequence.current)
        setError(
          cause instanceof Error
            ? cause.message
            : 'Unable to load workspace items.',
        )
    } finally {
      if (active.current && version === sequence.current) setLoading(false)
    }
  }, [])
  useEffect(() => {
    active.current = true
    const version = ++sequence.current
    void Promise.all([fetchCatalog('labels'), fetchCatalog('team_members')])
      .then(([nextLabels, nextMembers]) => {
        if (active.current && version === sequence.current) {
          setLabels(nextLabels)
          setMembers(nextMembers)
        }
      })
      .catch((cause: unknown) => {
        if (active.current && version === sequence.current)
          setError(
            cause instanceof Error
              ? cause.message
              : 'Unable to load workspace items.',
          )
      })
      .finally(() => {
        if (active.current && version === sequence.current) setLoading(false)
      })
    return () => {
      active.current = false
      sequence.current += 1
    }
  }, [reload])

  async function mutate(operation: () => Promise<void>): Promise<boolean> {
    if (lock.current || loading) return false
    lock.current = true
    setBusy(true)
    setError(null)
    try {
      await operation()
      return true
    } catch (cause) {
      if (active.current)
        setError(
          cause instanceof Error
            ? cause.message
            : 'Unable to save workspace item.',
        )
      return false
    } finally {
      lock.current = false
      if (active.current) setBusy(false)
    }
  }
  function save(table: CatalogTable, name: string, color: string, id?: string) {
    return mutate(async () => {
      const saved = await saveCatalogItem(table, name, color, id)
      if (!active.current) return
      const setter = table === 'labels' ? setLabels : setMembers
      setter((current) =>
        [...current.filter((item) => item.id !== saved.id), saved].sort(
          (a, b) => a.name.localeCompare(b.name),
        ),
      )
    })
  }
  function remove(table: CatalogTable, id: string) {
    return mutate(async () => {
      await removeCatalogItem(table, id)
      if (!active.current) return
      const setter = table === 'labels' ? setLabels : setMembers
      setter((current) => current.filter((item) => item.id !== id))
    })
  }
  return { labels, members, loading, busy, error, reload, save, remove }
}
