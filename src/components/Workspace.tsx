import { CatalogContext, initials } from './CatalogContext'
import { CatalogManager } from './CatalogManager'
import { useCatalogs } from '../hooks/useCatalogs'
import type { CatalogTable } from '../services/extras'
import { useState } from 'react'
import { useTasks } from '../hooks/useTasks'
import { PRIORITY_LABELS, TASK_PRIORITIES } from '../types/task'
import type { Task, TaskPriority, TaskStatus } from '../types/task'
import { TaskBoard } from './TaskBoard'
import { TaskDialog } from './TaskDialog'

type DialogState =
  { mode: 'create'; status: TaskStatus } | { mode: 'edit'; task: Task } | null

function localDateKey(): string {
  const today = new Date()
  const year = today.getFullYear()
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export function Workspace() {
  const {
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
  } = useTasks()

  const catalog = useCatalogs()
  const [manager, setManager] = useState<CatalogTable | null>(null)
  const [labelFilter, setLabelFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const disabled = isLoading || isSaving || catalog.loading || catalog.busy
  const [search, setSearch] = useState('')
  const [priority, setPriority] = useState<TaskPriority | 'all'>('all')
  const [dialog, setDialog] = useState<DialogState>(null)

  const query = search.trim().toLowerCase()
  const hasFilters =
    query.length > 0 ||
    priority !== 'all' ||
    labelFilter !== 'all' ||
    assigneeFilter !== 'all'
  const today = localDateKey()

  const visibleTasks = tasks.filter(
    (task) =>
      task.title.toLowerCase().includes(query) &&
      (priority === 'all' || task.priority === priority) &&
      (labelFilter === 'all' || task.label_ids.includes(labelFilter)) &&
      (assigneeFilter === 'all' ||
        (assigneeFilter === 'unassigned'
          ? task.assignee_id === null
          : task.assignee_id === assigneeFilter)),
  )

  const completed = tasks.filter((task) => task.status === 'done').length

  const overdue = tasks.filter(
    (task) =>
      task.status !== 'done' && task.due_date !== null && task.due_date < today,
  ).length

  const completion =
    tasks.length === 0 ? 0 : Math.round((completed / tasks.length) * 100)

  function openCreate(status: TaskStatus = 'todo') {
    clearError()
    setDialog({ mode: 'create', status })
  }

  function openEdit(task: Task) {
    clearError()
    setDialog({ mode: 'edit', task })
  }

  function resetFilters() {
    setSearch('')
    setPriority('all')
    setLabelFilter('all')
    setAssigneeFilter('all')
  }

  return (
    <CatalogContext.Provider
      value={{ labels: catalog.labels, members: catalog.members }}
    >
      <div className="app-shell">
        <aside className="sidebar" aria-label="Workspace information">
          <a className="brand" href="#main-content">
            <span className="brand-mark" aria-hidden="true">
              ▥
            </span>
            <span>
              Daymark<span className="brand-period">.</span>
            </span>
          </a>

          <div className="sidebar-section">
            <p className="sidebar-label">WORKSPACE</p>
            <div className="sidebar-current">
              <span aria-hidden="true">▦</span>
              My task board
            </div>
          </div>

          <div className="sidebar-note">
            <span className="note-symbol" aria-hidden="true">
              ✳
            </span>
            <h2>
              A little clarity.
              <br />A lot of possibility.
            </h2>
            <p>Give every idea a place, then move it forward.</p>
          </div>

          <div className="guest-profile">
            <span className="guest-avatar" aria-hidden="true">
              G
            </span>
            <div>
              <strong>Guest workspace</strong>
              <span>Private to this guest account</span>
            </div>
          </div>
        </aside>

        <main id="main-content" className="workspace">
          <div className="workspace-topline">
            <span>
              Personal workspace <span aria-hidden="true">/</span> Overview
            </span>
            <span className="connection-status" role="status">
              <span aria-hidden="true" />
              {isLoading
                ? 'Loading workspace'
                : isSaving
                  ? 'Saving changes'
                  : 'Connected'}
            </span>
          </div>

          <header className="workspace-header">
            <div>
              <p className="eyebrow">A PLACE TO MAKE PROGRESS</p>
              <h1>My task board</h1>
              <p className="workspace-subtitle">
                From a first thought to a job well done.
              </p>
            </div>

            <button
              type="button"
              className="button button-primary"
              disabled={disabled}
              onClick={() => openCreate()}
            >
              <span aria-hidden="true">+</span> New task
            </button>
          </header>

          <section className="board-summary" aria-label="Board summary">
            <div className="summary-card">
              <span className="summary-label">Total tasks</span>
              <strong>{tasks.length}</strong>
              <span className="summary-caption">Ideas with a place to go</span>
            </div>

            <div className="summary-card">
              <span className="summary-label">Completed</span>
              <strong>{completed}</strong>
              <span className="summary-caption">One step closer</span>
            </div>

            <div className="summary-card">
              <span className="summary-label">Overdue</span>
              <strong className={overdue > 0 ? 'text-danger' : ''}>
                {overdue}
              </strong>
              <span className="summary-caption">
                Open tasks past their due date
              </span>
            </div>

            <div className="summary-card summary-progress">
              <span className="summary-label">Board progress</span>
              <strong>
                {completion}
                <small>%</small>
              </strong>
              <progress
                max={100}
                value={completion}
                aria-label={`${completion}% of tasks completed`}
              />
            </div>
          </section>

          <section className="board-section" aria-labelledby="board-heading">
            <div className="board-section-heading">
              <div>
                <h2 id="board-heading">The board</h2>
                <p>Small steps. Steady momentum.</p>
              </div>
              <span className="board-view-label">▦ Board view</span>
            </div>

            <div className="board-toolbar">
              <label className="search-field">
                <span aria-hidden="true">⌕</span>
                <span className="sr-only">Search tasks by title</span>
                <input
                  type="search"
                  placeholder="Search tasks…"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>

              <div className="toolbar-filters">
                <label className="priority-filter">
                  <span className="sr-only">Filter by priority</span>
                  <select
                    value={priority}
                    onChange={(event) =>
                      setPriority(event.target.value as TaskPriority | 'all')
                    }
                  >
                    <option value="all">All priorities</option>
                    {TASK_PRIORITIES.map((value) => (
                      <option key={value} value={value}>
                        {PRIORITY_LABELS[value]} priority
                      </option>
                    ))}
                  </select>
                </label>

                <label className="priority-filter">
                  <span className="sr-only">Filter by label</span>
                  <select
                    value={labelFilter}
                    onChange={(event) => setLabelFilter(event.target.value)}
                  >
                    <option value="all">All labels</option>
                    {catalog.labels.map((label) => (
                      <option key={label.id} value={label.id}>
                        {label.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="priority-filter">
                  <span className="sr-only">Filter by assignee</span>
                  <select
                    value={assigneeFilter}
                    onChange={(event) => setAssigneeFilter(event.target.value)}
                  >
                    <option value="all">All assignees</option>
                    <option value="unassigned">Unassigned</option>
                    {catalog.members.map((member) => (
                      <option key={member.id} value={member.id}>
                        {member.name}
                      </option>
                    ))}
                  </select>
                </label>
                {hasFilters && (
                  <button
                    type="button"
                    className="text-button"
                    onClick={resetFilters}
                  >
                    Clear filters
                  </button>
                )}

                <button
                  type="button"
                  className="button button-secondary refresh-button"
                  disabled={disabled}
                  onClick={() => {
                    void reload()
                    void catalog.reload()
                  }}
                >
                  ↻ Refresh
                </button>
              </div>
            </div>

            <div className="workspace-extras-bar">
              <div
                className="member-roster"
                aria-label="Workspace team members"
              >
                {catalog.members.slice(0, 5).map((member) => (
                  <span
                    key={member.id}
                    className="member-avatar"
                    title={member.name}
                    style={{ backgroundColor: member.color }}
                  >
                    {initials(member.name)}
                  </span>
                ))}
                <span>
                  {catalog.members.length
                    ? `${catalog.members.length} team member${catalog.members.length === 1 ? '' : 's'}`
                    : 'Your private workspace'}
                </span>
              </div>
              <div className="dialog-actions">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={disabled}
                  onClick={() => setManager('team_members')}
                >
                  Manage team
                </button>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={disabled}
                  onClick={() => setManager('labels')}
                >
                  Manage labels
                </button>
              </div>
            </div>
            {catalog.error && (
              <div className="error-banner" role="alert">
                <p>{catalog.error}</p>
                <button
                  type="button"
                  className="text-button"
                  disabled={catalog.busy || catalog.loading}
                  onClick={() => void catalog.reload()}
                >
                  Retry workspace items
                </button>
              </div>
            )}
            {error && (
              <div className="error-banner" role="alert">
                <p>{error}</p>
                <div>
                  <button
                    type="button"
                    className="text-button"
                    disabled={disabled}
                    onClick={() => {
                      void reload()
                      void catalog.reload()
                    }}
                  >
                    Retry loading
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    aria-label="Dismiss error"
                    onClick={clearError}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {isLoading ? (
              <div className="board-loading" role="status">
                <span className="loading-spinner" aria-hidden="true" />
                Opening your board…
              </div>
            ) : (
              <>
                {hasFilters && (
                  <p className="filter-result" role="status">
                    Showing {visibleTasks.length} of {tasks.length} tasks
                  </p>
                )}

                <TaskBoard
                  tasks={visibleTasks}
                  disabled={disabled || !!catalog.error}
                  hasFilters={hasFilters}
                  onOpenTask={openEdit}
                  onAddTask={openCreate}
                  onMoveTask={changeStatus}
                />
              </>
            )}

            <footer className="board-footer">
              <p>
                Drag a card by its handle to move it, or open it to change
                status.
              </p>
              <p>
                Guest data stays with this browser session’s account. Clearing
                browser storage can remove your access.
              </p>
            </footer>
          </section>
        </main>

        {manager && (
          <CatalogManager
            key={manager}
            table={manager}
            items={manager === 'labels' ? catalog.labels : catalog.members}
            busy={catalog.busy}
            error={catalog.error}
            onSave={catalog.save}
            onRemove={catalog.remove}
            onClose={() => {
              setManager(null)
              setLabelFilter('all')
              setAssigneeFilter('all')
              void reload()
            }}
          />
        )}
        {dialog?.mode === 'create' && (
          <TaskDialog
            key={`create-${dialog.status}`}
            initialStatus={dialog.status}
            isSaving={isSaving}
            onSave={addTask}
            onClose={() => setDialog(null)}
          />
        )}

        {dialog?.mode === 'edit' && (
          <TaskDialog
            key={dialog.task.id}
            task={dialog.task}
            isSaving={isSaving}
            onSave={(input) => editTask(dialog.task.id, input)}
            onDelete={() => removeTask(dialog.task.id)}
            onClose={() => setDialog(null)}
          />
        )}
      </div>
    </CatalogContext.Provider>
  )
}
