# Daymark — Personal Task Board

A responsive Kanban task board built with React, TypeScript, and Supabase.
Each visitor receives an anonymous guest account with a private task board.

## Live demo

https://task-board-assessment-ashen.vercel.app/

## Features

- Four columns: To Do, In Progress, In Review, and Done.
- Drag tasks between columns to change their status.
- Create, edit, and delete tasks.
- Task descriptions, priorities, and optional due dates.
- Search by title and filter by priority, label, or assignee.
- Create, rename, recolor, and remove owner-scoped labels and team-member records.
- Multiple labels per task and one assignee, with colored initials on cards.
- Timestamped task comments and database-generated activity history.
- Atomic task-and-label saves via a security-invoker database function.
- Due-today, due-soon, and overdue indicators.
- Total, completed, and overdue counts with a completion percentage.
- Anonymous authentication with persistent browser sessions.
- Database-enforced ownership using Supabase Row Level Security.
- Loading, empty, saving, and error states.
- Optimistic status updates with rollback when saving fails.
- Responsive layout with horizontally scrollable board columns.
- Task status can also be changed through the task dialog.

## Technology

- React and TypeScript
- Vite
- Supabase Auth and PostgreSQL
- @dnd-kit/core
- CSS
- Vercel

## Run locally

Use Node.js 24 LTS and npm.

1. Clone the repository:

   ```bash
   git clone https://github.com/danielnsala/task-board-assessment.git
   cd task-board-assessment
   ```

2. Install dependencies:

   ```bash
   npm ci
   ```

3. Create a free Supabase project.

4. Enable anonymous sign-ins in Supabase Authentication settings.

5. Run `supabase/schema.sql` once in the SQL Editor of the new project.
   This creates the tasks table, constraints, index, trigger, and ownership policies.

6. Copy `.env.example` to `.env.local` and fill in:

   ```env
   VITE_SUPABASE_URL=your_project_url
   VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_or_legacy_anon_key
   ```

   Use a frontend-safe publishable or legacy anon key.
   Never use a secret or service-role key in the frontend.

7. Start the development server:

   ```bash
   npm run dev
   ```

   Open the local URL printed in the terminal.

## Production build

```bash
npm run build
npm run preview
```

The production build is generated in `dist`.

## Database

The complete schema is in `supabase/schema.sql`.

The `tasks` table stores:

| Field | Purpose |
| --- | --- |
| id | UUID primary key |
| user_id | Owner, referencing Supabase Auth |
| title | Required, trimmed, 1–200 characters |
| description | Optional text, up to 5,000 characters |
| status | todo, in_progress, in_review, or done |
| priority | low, normal, or high |
| due_date | Optional calendar date |
| created_at | Creation timestamp |
| updated_at | Last modification timestamp |

The database defaults ownership to the authenticated user.
A trigger maintains timestamps and preserves existing task identity and ownership.

## Security

Row Level Security limits task access to the authenticated owner.

- Owners can create, read, update, and delete their tasks.
- Other guests cannot read or modify those tasks.
- Guests cannot create tasks under another user's ownership.
- Unauthenticated visitors have no task-table access.

Frontend environment variables are included in the browser bundle.
The publishable key is not a substitute for authorization; RLS enforces access.

`.env.local` is excluded from Git.

## Ownership verification

Run against a configured Supabase project:

```bash
node --env-file=.env.local scripts/check-rls.mjs
```

The script checks owner access, cross-guest read/update/delete prevention,
spoofed ownership rejection, unauthenticated access rejection, and ownership
preservation.

It creates two anonymous accounts and temporary tasks.
The temporary tasks are cleaned up; the anonymous accounts remain.

## Design decisions

- A restrained green palette, consistent spacing, and distinct column indicators
  create a calm workspace with a clear visual hierarchy.
- Drag handles separate moving a task from opening its details.
- A shared dialog handles creation and editing.
- Failed saves preserve form input.
- Status changes update immediately and roll back if the database request fails.
- Writes are serialized to avoid overlapping mutations within the workspace.
- The frontend calls Supabase directly, avoiding an unnecessary custom API.
- Date indicators compare local calendar days.

## Validation performed

- Production build.
- Task creation, editing, deletion, and status changes.
- Persistence after refreshing.
- Search and priority filtering.
- Date indicators and summary counts.
- Guest separation in normal and private browser windows.
- Direct database ownership checks.
- Basic deployed-app creation, dragging, persistence, and guest separation.

## Tradeoffs and limitations

- Guest identity is stored in the browser. Clearing storage or losing the
  anonymous session can remove access to the board.
- Tasks use creation order within columns; custom ordering is not implemented.
- Updates appear on drop. Other tabs do not receive real-time database updates;
  use Refresh to load their changes.
- Date indicators update when the interface renders; there is no midnight timer.
- Automated UI coverage and comprehensive accessibility testing are not included.
- Team members are private assignee records, not login accounts or invitations.
- Each task has one assignee; multiple assignees are not implemented.
- Comments are append-only in the interface and are attributed to the guest.
- Activity starts when the migration is installed; earlier changes are not reconstructed.
- History is task-scoped and is removed when a task is deleted.

## Future improvements

- Persistent accounts and recovery of guest workspaces.
- Real multi-user boards, invitations, and shared-board authorization.
- Custom card ordering and real-time synchronization.
- Broader automated UI and accessibility testing.
- Additional anonymous-sign-in abuse protection for a larger public launch.

## Deployment

Import the GitHub repository into Vercel with:

- Framework: Vite
- Build command: npm run build
- Output directory: dist

Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY before building.
Redeploy after changing these environment variables.

## Extras database migration

For an existing project where the original schema has already been run, execute
`supabase/migrations/002_board_extras.sql` **once** in Supabase SQL Editor.
Do not rerun `supabase/schema.sql` on that existing project.
For a fresh project, run the complete `supabase/schema.sql` once; it includes the extension.

The migration adds `team_members`, `labels`, `task_labels`, `comments`, and
`task_activity`, plus an optional assignee on tasks. Composite foreign keys ensure
that tasks, labels, assignees, and comments belong to the same guest. Catalog ownership
and identity cannot be changed through the client. Activity is written by trigger-only
database functions, with a fixed search path; browser clients have read access only.
The `save_task` RPC runs with caller permissions and commits task and label changes
in one transaction. Removing a member unassigns tasks; removing a label removes its links.

Run both live-project verification scripts after installation:

```bash
node --env-file=.env.local scripts/check-rls.mjs
node --env-file=.env.local scripts/check-extras-rls.mjs
```

Each script creates two anonymous accounts and cleans up its temporary records.
The accounts remain. Local PostgreSQL checks covered the additive migration,
atomic saves, owner isolation, invalid cross-owner references, activity permissions,
rollback, and deletion cascades. TypeScript production build and ESLint also passed.
The added features still require acceptance testing against the configured Supabase
project and in the deployed browser before they are considered submission-verified.
