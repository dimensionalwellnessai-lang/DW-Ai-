# DWAI operating cycle — foundation

DWAI is a self-transformation **and maintenance** app. Its life headquarters should translate understanding into practical action and help sustain the systems the user has built. It should work for someone who does not arrive with a master plan, as well as someone managing multiple personal and professional projects.

## What this branch implements

The dashboard's Life Headquarters is a live projection of existing authenticated DWAI data, not a separate planner.

- **Understand:** continue the established conversational onboarding and Life System flows. Use saved direction and capacity; when no goal or direction exists, offer conversation, onboarding, or an editable goal rather than constructing a fictional profile.
- **Transform:** derive a reviewable next step from saved active goals, projects, Life System projects, or conversation insights. Existing unfinished work and recorded completion govern suggestions; completing one action does not mark an entire goal complete. The user chooses the source and can edit the action, instructions, start, and duration.
- **Maintain:** bring scheduled commitments, weekly blocks, active habits with actual local-day log status, and saved follow-ups into the same place. Respect the saved pace (small steps default to ten minutes) without treating it as a current health assessment.
- **Act:** explicit approval creates a task and linked calendar event in one transaction, after user ownership, source status, and schedule checks. Retries with the same approval are idempotent; other operating-cycle approvals for the same user are serialized. Existing task completion feeds the next review. Existing task reminder machinery is the sole reminder owner for the calendar mirror.
- **Refresh:** reload the snapshot on dashboard entry, focus, and once per minute while visible. No external models, network research, paid tools, or new jobs are called by the operating-cycle endpoints. Existing DWAI conversational features remain unchanged and may have their own provider costs.

## Verification

Standard local tests:

```sh
npx vitest --config vitest.server.config.ts run operating-cycle --maxWorkers=1 --minWorkers=1
npx vitest --config vite.config.ts run OperatingCycleCard --maxWorkers=1 --minWorkers=1
```

The PostgreSQL integration test is opt-in; it requires a **disposable local database with user dwai_test**. It runs the actual route against the real schema via HTTP, with a test-only session boundary, and cleans up randomly named fixtures. Never use a production URL:

```sh
DATABASE_URL=postgresql://dwai_test@127.0.0.1:55439/postgres npm run db:push -- --force
DWAI_CYCLE_TEST_DB_URL=postgresql://dwai_test@127.0.0.1:55439/postgres \
  npx vitest --config vitest.server.config.ts run operating-cycle --maxWorkers=1 --minWorkers=1
```

## Boundaries and next milestones

- This is the initial operating-cycle layer, not a general autonomous agent, replacement onboarding flow, or full personal/executive workspace. It does not claim to do research, generate deliverables, execute external actions, or monitor external calendars. Existing onboarding acceptance, goals, plans and Life System editing remain authoritative.
- Next proposals are deterministic, based on saved records, not a new AI-generated plan or assessment. Insights are presented for review rather than assumed true. A reviewed task is an observable step, not proof of transformation.
- Daily and weekly in-app recurrence rules are supported; invalid or unsupported recurrence data prevents a confident availability check. Schedule checks do not include external commitments or guest-only records; this feature does not silently move existing events. Other existing calendar write routes are not serialized with operating-cycle approvals.
- Calendar/task links record approval provenance. Bidirectional rescheduling and removal across all existing editing surfaces are future work; the operating-cycle approval is atomic, but later independent edits can diverge. Existing reminders continue to use the task's scheduled times.
- Background task reminders use existing opt-in notification preferences. An app-wide onboarding-to-background re-engagement policy, permissioned multi-step external work, notifications for user-selected daily briefs, durable work queues with evidence and approvals, connected-service integrations, outcome tracking and reflection feedback, and cross-app rescheduling need subsequent milestones. Do not add automatic external actions or paid operations without explicit user control and cost visibility.
- No deployment or main-branch merge is part of this work.
