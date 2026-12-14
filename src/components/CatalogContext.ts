import { createContext, useContext } from 'react'
import type { WorkspaceItem } from '../types/task'

export const CatalogContext = createContext<{
  labels: WorkspaceItem[]
  members: WorkspaceItem[]
}>({ labels: [], members: [] })
export function useWorkspaceCatalog() {
  return useContext(CatalogContext)
}
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join('')
    .toUpperCase()
}
