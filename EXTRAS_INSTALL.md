# Daymark extras: install on your feature branch

This package adds labels, a single assignee per task, comments, and generated activity.
Team members are records in the guest's own workspace, not invitations or shared logins.

## 1. Checkpoint

Stay on feature/board-extras. Your original tested version remains on main.
This package does not contain .env files or change package.json or package-lock.json.
Keep your existing .env.local. No new runtime dependencies are needed.

## 2. Run the additive migration

Open supabase/migrations/002_board_extras.sql from this package.
In your existing Supabase project, create a new SQL Editor query, paste its full
contents, and run it ONCE. Suggested query name: Add private board extras.
It extends the existing schema and preserves existing tasks.

DO NOT run supabase/schema.sql on your existing database. That file is the full
schema for a new empty project. It is included for documentation and fresh setup.

If the migration fails, send the exact error before retrying. It is transactional,
so an error rolls back the migration. Do not remove BEGIN/COMMIT statements.

## 3. Copy the update

Stop the local Vite server with Ctrl+C. Copy these package contents into the
existing task-board-assessment project root, choosing Replace for matching files:

- src/ (merge with your existing src folder)
- supabase/ (merge; includes the migration and complete schema)
- scripts/check-extras-rls.mjs (keep scripts/check-rls.mjs)
- README.md
- EXTRAS_INSTALL.md (this guide)

Do not replace the entire project or delete your .env.local, package files, or .git.
Do not put another src folder inside src. Expected path: src/components/CatalogManager.tsx.

## 4. Verify

From the project root:

```powershell
npm run build
npm run lint
node --env-file=.env.local scripts/check-rls.mjs
node --env-file=.env.local scripts/check-extras-rls.mjs
npm run dev
```

The ownership scripts create anonymous test accounts, clean up temporary task/catalog
records, and leave the test accounts in Supabase. They do not edit your board's tasks.
The original chunk-size warning may remain; it is not a failed build.

## 5. Browser acceptance checklist

- Existing tasks still load.
- Manage labels: add two labels, edit a name/color, and reject a duplicate name.
- Manage team: add a name/color. The initials and member count appear on the board.
- New task: select a member and multiple labels, save, and refresh.
- Confirm label chips and the assigned member appear on the card.
- Combine label, assignee, priority, and title filters; Clear filters restores all.
- Open task: post a comment, close/reopen, and confirm body and timestamp persist.
- Open Activity: confirm creation, assignment, label events; move/edit a task,
  reopen it, and confirm the new events. Older tasks have no pre-migration history.
- Remove a member: their tasks become unassigned, without being deleted.
- Remove a label: links disappear from cards, without deleting tasks.
- Cancel a task deletion, then confirm a deletion on a disposable task.
- Retry failed requests; verify a failed task save preserves form contents.
- Check a narrow screen and the modal's scrolling.
- In Incognito, confirm tasks, labels, members, comments, and activity remain private.
- Repeat the original date badge, persistence, editing, and drag/drop checks.

Activity is database-generated and read-only. Comments are authored by the guest;
assignees are not comment authors. Task deletion removes its comments and activity.
No prior activity is fabricated or backfilled.

## 6. Finish only after acceptance passes

Commit on the feature branch. Do not merge to main or deploy yet if checks fail.
After reviewing results, merge the feature branch into main and push to deploy.
Then retest the live URL and regenerate the submission PDF to include these features
and the full updated schema. The previous PDF describes the core version only.

## Verification performed while preparing this package

- TypeScript + Vite production build: passed using placeholder frontend config.
- ESLint: passed.
- Local PostgreSQL (PGlite) migration execution: passed.
- Local database checks: atomic task/label save; private reads across all six tables;
  cross-owner references and forged activity rejected; ownership immutability;
  transaction rollback; member unassignment and cascade cleanup: passed.
- Live Supabase/PostgREST and browser acceptance of the extras: pending your checks.
