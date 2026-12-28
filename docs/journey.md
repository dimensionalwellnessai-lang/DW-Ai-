# My Plan and background check-ins

This branch requires migrations 0046 and 0047 before running the updated app. No data backfill or live connections are required. A user can open My Plan from headquarters, Explore or Calendar. Choose a saved proposal, use the three-step starter or paste one line per step, then review the order before approval.

    Explore courses | Compare two course outlines
    Practice typography | Sketch two versions of a poster
    Reflect | Write down which layout reads more clearly

The journey uses one active sequence per account, up to 90 distinct step titles. Day is local calendar time since approval. Outcomes and task completion are separate from elapsed time. After day 90 the display changes to a maintenance review. Pending work is preserved. New steps can be appended up to the limit. Activity retains the last 30 entries. Suggestions copied from saved goals are snapshots. Completing a practice does not close the original goal.

Approval creates the first DWAI task. Recording an outcome completes the linked task and prepares the next. If completed in Tasks, the next background review advances it. A removed task needs an explicit outcome. Use /plan in typed DW chat to read the current practice without a model request. The regular conversation and optional weekly generator have their own existing provider behavior.

Enable background check-ins separately. The running server checks roughly every 15 minutes. It proposes 15 minutes in a four-hour local window ending by 23:00. It checks DWAI tasks, routines and events. An approved booking writes a task time and linked DWAI event together. Existing calendar subscriptions may reflect that event. No Google event edits. Already booked commitments require manual review. Pause stops journey processing, leaving other headquarters checks and saved tasks intact. Turn off check-ins to stop this worker for the account.

After 48 hours without a plan interaction the reviewer limits journey check-ins to the morning window. Reading the dashboard does not count as confirmation. Choose I’m back to resume. The inbox ledger limits each kind to once per local day. Push requires an active subscription and device permission. Delivery does not imply completion.

Optional primary Google Calendar busy periods require the Calendar API and an OAuth web client with the exact HTTPS origin in DW_PUBLIC_ORIGIN and callback /api/operating-cycle/journey/google/callback. See .env.example for server-only settings. Use a separate random encryption key. Calendar access defaults off. When enabled, Google consent requests calendar.freebusy only. The app stores an encrypted refresh token, sync timestamp and suggested time. Failed reads withhold suggestions. Disconnect removes the stored credential. Provider-side consent can also be revoked at Google. No email, file, purchasing or publishing permission is requested.

Local verification uses the existing operating-cycle-db fixture with a disposable schema and simulated sessions. Set DWAI_CYCLE_TEST_DB_URL only to a loopback test database owned by dwai_test. Use dummy provider credentials for the repository tests. Real OAuth, device delivery and production scheduling require separate validation.
