# DWAI seven-day acceptance simulation

This is an executable fictional-user simulation, not evidence that a real user
opened the app, completed activities, or received device notifications. No paid
model/provider, outside account, production database, or deployment was used.

## Scenario and verified outcomes

| Simulated day | Test action | Verified behavior |
| --- | --- | --- |
| 1 | Start Becoming Me, approve a two-step custom plan, book practice, record guided lesson 1 twice | One current task; appointment avoids recurring work; duplicate approval/completion rejected or idempotent. Guided and custom progress independent. |
| 2 | Focus on recurring work, save continuation note, record partial and choose rest for a weekly routine | Real next-occurrence and reminder projections agree; different dates have different reminder IDs. Private note only in owner's view/export; second user cannot read/write it. Terminal outcome suppresses that occurrence's post reminder, not the next recurrence. |
| 3 | Leave a booked practice elapsed; choose rest for optional work and work with a real deadline | No inferred completion. Optional elapsed slot no longer triggers overdue pressure; actual deadline remains visible. Expired booking can be explicitly released. |
| 4 | No app visit | Worker still reviews saved data; elapsed plan stays at the same step. |
| 5 | No app visit for more than 48 hours | Gentle morning-only headquarters check-in policy applies even for guided-only users with known last app activity; quiet hours honored. Explicit task/calendar reminders remain governed by their own opt-in preferences. |
| 6 | No visit; run simultaneous worker ticks | Durable date/kind notice ledger prevents duplicate notices. Neither curriculum nor custom plan advances by time alone; no speculative new task. |
| 7 | Return, release expired booking twice, approve replacement, report actual custom and guided outcomes separately, change timezone | Exactly one release accepted. Prior calendar booking retained as released history; same existing task is rebooked. Explicit completion prepares one next custom step. Guided day advances independently. Timezone sync updates review, transitions and custom plan without moving saved booked instants. |

## Implementation and verification

- Recurring calendar events and weekly routine blocks use shared agenda
  projection, including supported daily/weekly rules and DST. Dated occurrence
  keys and reminder IDs are stable for a single occurrence; unsupported rules
  remain uncertain instead of inventing a schedule.
- The transition action store revalidates current, owner-scoped source rows
  under a lock. Task/event ownership and transition outcomes stay separate.
- Explicit terminal transition outcomes stop elapsed-time-only overdue nudges;
  genuine overdue due dates remain. Cancelled tasks do not count as open work.
- Known app absence or custom-plan last visit informs background check-in
  pacing. No inference is made from unknown activity, and absence is not proof
  of real-life noncompletion. User-approved calendar reminders remain active.
- Elapsed booking release validates the current plan revision, exact original
  times and unchanged system-created mirror. It preserves the historical
  calendar record and continuation-note history, clears only the current
  task's elapsed booking, and permits a new suggestion at the next review.
- Explicit life-system timezone changes synchronize existing review,
  transition and custom-plan settings, invalidate a stale slot and preserve
  fixed absolute commitments. No new worker or duplicate schedule.
- Real-DB test: `server/__tests__/seven-day-life-journey.test.ts`. Also verified
  the actual server reminder builder and a separate DST/COUNT fixture.
- Full regression: 929 tests / 75 files, all passed with disposable PostgreSQL.
  Standalone curriculum and adaptive-transition tests: 21/21; TypeScript: pass;
  client and server build: pass. Build has existing bundle-size warning.

Run the database acceptance tests with a **disposable local** PostgreSQL
database (user `dwai_test`) and `DWAI_CYCLE_TEST_DB_URL` set to that database.
Provision schema first; apply the group challenge badge unique-index migration
as in the established integration test setup. Run `npm run test:run -- --no-file-parallelism`
when using a shared DB fixture, since global worker tests must not scan another
test's enabled accounts. Run `node --test scripts/test-adaptive-transitions.cjs
scripts/test-transformation.cjs` for standalone policy tests.

## Release and personal-operation boundaries

The simulation exercises the application's stored state and notification
generation, not live Google Calendar OAuth, native device permission or actual
notification arrival, real model conversations, or a production scheduler.
Those require consent-based verification before launch. The generic in-app
90-lesson curriculum is not a claim to have imported any private personalized
curriculum or external calendar. The private Life OS remains its owner's
source of truth and must be reconciled privately; never copy personal
reflections or calendar details into repository code. No automatic publishing
or paid calls are authorized.
