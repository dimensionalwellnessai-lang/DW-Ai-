# Life headquarters: proactive operating cycle

## Behavior

The command center brings together persisted goals, projects, tasks, calendar,
routines, habits, recorded habit logs and pending follow-ups. Opt in from
**Background check-ins**. The server reviews enabled accounts approximately
every 15 minutes, even with no client session open. It stores the latest private
snapshot and writes inbox messages when a morning briefing, midday overdue-task
check-in, or evening review is due. An independent per-user/local-day/kind
ledger prevents repeat notices even if an inbox message has been dismissed.

DWAI respects the existing Accountability Settings (morning/evening times,
quiet hours, master notification preference), plus the headquarters opt-in,
attention switch and explicitly saved IANA timezone. The scheduler checks saved
records only. An unlogged habit is not assumed to have been missed. Suggestions
never automatically create, complete, or reschedule tasks. Review notifications
contain private details in the authenticated app; device pushes are generic.

## Validation and operation

The worker runs in the existing long-running server process; it uses database
row locking, the existing push scheduler's shard ownership, and a notice ledger.
No language-model or paid API calls are required. Inbox writes are durable; Web
Push is best-effort after the transaction and is only available to permissioned,
registered, supported browsers/installed PWAs. A process failure between the
inbox commit and push may leave the push unsent rather than duplicate it.
Native APNs/FCM delivery and external service monitoring are not included.

Migration `0046_operating_cycle_proactive.sql` adds the preferences and notice
ledger tables. Do not apply it against a live database until release approval.
The operating cycle integration tests require a **disposable loopback PostgreSQL**
database with the username `dwai_test`:

```sh
export DATABASE_URL=postgresql://dwai_test@127.0.0.1:55439/postgres
export DWAI_CYCLE_TEST_DB_URL="$DATABASE_URL"
npm run db:push -- --force
npm run check
npm run test:run -- --maxWorkers=1 --minWorkers=1
npm run build
```

Use mocked provider credentials for tests, never real paid-service keys. The
integration tests inject a fake push transport to validate delivery attempts
without any real notifications. A real-device delivery test is required before
release. Server startup and migration must be verified in staging when approved.
