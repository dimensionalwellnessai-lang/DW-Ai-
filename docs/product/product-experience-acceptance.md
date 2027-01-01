# Five-phase product experience acceptance

Run the compiled local application against a fresh disposable PostgreSQL database.
The release gate requires a loopback database URL, a `dwai_test` account, and
`DWAI_DISPOSABLE_DB=YES`. It uses no real provider credentials and does not deploy.
Set `DWAI_BROWSER_ACCEPTANCE=1` to include the Playwright Chromium test, with
a locally installed Chromium binary or `DWAI_CHROMIUM_PATH`. An optional
`DWAI_PRIVATE_FIXTURE` points to an owner-approved Life OS JSON outside Git.
Do not commit the fixture, screenshots, private notes, credentials, or calendar IDs.

## Acceptance paths
1. Register using the real terms and account UI. Skip setup intentionally, land in
   Life Headquarters, and start the generic 90-day journey through DW without
   marking any day complete or inventing missed prior days.
2. Open seven focused shortcuts and return directly to HQ. Check mobile width,
   save and search one explicitly approved knowledge snapshot, and (when the
   optional fixture is available) import and verify the 90 existing lessons and
   read-only schedule in the UI without inferring completion.
3. Start a guided cleaning session, report a step, pause, log in from a separate
   desktop viewport, resume the saved step, and simulate six idle minutes.
4. Create one synthetic scheduled commitment, record a private continuation
   note, explicitly prepare and choose rest, check that the calendar stays
   unchanged, and choose the recovery cue.
5. Propose a local knowledge assignment, approve the exact scope, run it, verify
   the deliverable, review external readiness, and register another account in
   the same browser without inheriting the first account's data or setup.

The tests exercise the local compiled frontend and server, not a real mobile
device, native push notifications, live Google/vendor authorization, human
usability interviews or production deployment. Those remain release-stage gates.
Legacy unscoped local onboarding flags are guest-only; a signed-in account
without server-confirmed completion may need to choose setup/skip again once.
Daily affirmation model generation is opt-in via `DWAI_DAILY_AFFIRMATION_AI=1`;
the deterministic default preserves the notification without background model use.
