# DWAI unified integration, recovery and release readiness

## Product boundary

DWAI is a general owner-scoped application. The owner's chosen Life OS is the
personal implementation; the 90-day Becoming Me curriculum, existing generic
onboarding, guided workouts, routines, adaptive transitions, journeys,
knowledge sources and assignment register are retained. A user without an
imported curriculum, connected account or enabled HQ is valid. No real
owner's private curriculum, schedule, account identifiers, credentials or
personal preferences are embedded in this product code.

## Six-phase acceptance matrix

| Phase | Local implementation and acceptance | Explicit release gate |
|---|---|---|
| 1. Core | Existing direct shortcuts, day agenda, workout resources, personal outcomes, goals, tasks, routines, guided journey, selected sources, approval register and assignment receipts. Existing regression and seven-day journey tests remain in the release gate. | Verify the actual user's authorized records and mobile experience after rollout. |
| 2. Integration and recovery | Existing HQ orchestration guarded by a leased owner run; independent calendar, knowledge, assignment, journey and notification receipts. Unified recovery/approval queue with exact original-record links. Read-only selected-source/calendar refresh and consent checks. Reconciliation tests cover concurrent ticks, crash takeover, failed selected read, configuration recovery, stale revisions and permission revocation. | Configure and independently verify real accounts and actual zero-credit worker outputs. No unsupported connectors impersonated. |
| 3. Personalization | Explicit owner-selected transition cue and morning briefing format; optional report of whether the chosen cue helped. The choice reaches existing transition cards, DW transition chat and future background reviews without changing plan or completion. New cue resets prior cue feedback. | User observation and feedback on-device; broader learned behavior must be grounded in actual data and approval, not assumptions. |
| 4. User experience | Direct System health shortcut and Plan hub Recovery tab, original source and exact assignment deep links, owner-scoped attention and approval counts, visible loading/errors, labeled controls, keyboard-operable native inputs and explicit readback actions. | Real device layout, VoiceOver/TalkBack, complete accessibility, usability and offline testing. |
| 5. Release readiness | Owner authorization, existing global API CSRF/session protection, revision fencing, non-secret operational history, owner export and deletion cascade, fail-closed external gate, bounded background work, migrate/replay and local typecheck/test/build gate. | Security review, production backup restore, observability, load/device tests, provider configuration and approval prior to deployment. Do not equate passing tests with production safety. |
| 6. Maintenance | Durable last twenty HQ receipts and source/assignment audit histories; automatic reconciliation on existing opted-in worker, release-candidate script, independent actual evidence and known blockers. | Authorized release process, verified operational monitoring while deployed, backups, dependency maintenance and controlled rollbacks. No self-modifying software or automatic deployments. |

## Runtime contract

- One lease wraps an HQ cycle without holding locks through networking.
  The existing per-record leases, exact owner and revision checks, gateway
  idempotency and assignment approval lifecycle remain authoritative.
- Ten-minute HQ lease allows crash takeover on the next eligible tick. A
  newer token fences previous work. Changing HQ consent or the life-system
  timezone invalidates the run; late selected-source or calendar readbacks
  cannot commit under the invalidated token. Prior in-flight network calls
  may complete remotely, but no new authorization is created. Existing
  worker dispatch intent and receipt verification protect reconciliation.
- Successful source reads and retry backoff retain the prior complete
  snapshot. Temporary server configuration loss marks it stale; a previously
  consented source with valid stored credentials remains eligible for
  refresh when configuration returns. Explicit disconnect never
  silently reconnects or widens account access. A mapped calendar whose
  server connection is unavailable is stale for booking and transitions.
- Per-lane failures do not prevent independent lanes from running.
  A database failure during atomic plan/inbox review stops that review,
  rather than manufacturing a success. Failed or skipped lanes have
  explicit evidence; a stage marked checked does not mean every external
  operation succeeded. The inbox persists before best-effort push delivery.
  Uncertain transport outcomes are not resent blindly; provider acceptance
  is not a device receipt.
- The recovery queue is a projection over the actual selected-source and
  assignment registers, not a second queue or a copy of task data.
  Similar source labels with different content hashes prompt comparison,
  not a factual contradiction or permission to merge. A job deep link
  opens its exact existing scope and approval/feedback controls.
  Counts for approvals and pending reviews cover all assignments; the
  visible exception list is bounded (150 recent actionable assignments,
  100 registered sources, ten notifications; 100 rendered issues).
- Recovery readback is strictly owner-scoped, exact-revision checked,
  and requires explicit consent. There is no recovery endpoint to execute,
  retry-dispatch, cancel externally, publish, purchase or deploy. Those
  actions remain governed by the existing assignment register.
- Generic users choose their own transition cue or retain the existing
  default. Explicit helpful/not helpful/not tried feedback does not infer
  diagnosis, motivation, activity completion, or permission to modify
  schedules; alternatives are available only by the owner's choice.

## Readiness / release procedure

`scripts/verify-dwai-release.sh` is a manual, local-only regression gate.
It must be run with an **empty disposable local PostgreSQL database**,
`DWAI_CYCLE_TEST_DB_URL` using the `dwai_test` role, and
`DWAI_DISPOSABLE_DB=YES`. It rejects non-loopback, misnamed and nonempty
databases, uses installed dependencies, disables external provider gates,
uses local unreachable model endpoints, applies schema and replays
0049–0052 twice, typechecks, runs both Vitest projects, standalone tests
and a production build. The optional approved private import test fixture
must stay outside the repository. No auto-install, push, deployment or
live credential lookup occurs. Run the gate after reconciling concurrent
branch changes and before every approved release.

The actual rollout is a separate decision. Before deploying, back up the
database and verify restoration into an isolated environment; verify
migration compatibility and prepare a prior-build rollback (retain additive
tables and audit history; do not drop data merely to roll back app code).
Review CSRF/session/permissions and encryption-key custody, actual
notification delivery, connector revocation and real device behavior.
Only after the owner authorizes the exact accounts and zero-credit worker
access, perform actual selected record readback and artifact verification.
Preserve privacy, quiet hours and approval policy. Do not use live
production data for tests or upload private artifacts.

Unsupported: automatic full-app updates, actual live Perplexity/Gemini/
Copilot/Workspace worker delivery without a configured authorized gateway,
iCloud/finance/social platform connectors, broad account indexing, universal
semantic recall, confirmation of device delivery, or production performance
guarantees. Existing provider adapters and manual snapshot workflows remain.

## Full-stack walkthrough checkpoint

- Signed-in first-run users enter the life headquarters after setup. Guests retain chat, returning users retain their previous route, and server-confirmed onboarding is honored on a new device. Explicit login/reset routes must remain reachable before onboarding.
- Account exports preserve the guided-session register and expose `exportStatus` (available/unavailable sections). A partial download is not proof of a complete backup; failed sections should be retried before deletion.
- Background meditation audio generation is disabled unless the operator sets `MEDITATION_AUDIO_PREWARM=1`; user-requested playback remains available. Loopback migration configuration accepts actual loopback hostnames/IPs without accidentally disabling the existing TLS behavior of remote hosts.
- The release script now includes an authenticated HTTP walkthrough. To rerun it independently, start the compiled production server against the same disposable loopback database with a sterile environment, no live provider credentials and local-only dummy AI endpoints. Set `DWAI_HTTP_ORIGIN`, `DATABASE_URL`, `DWAI_DISPOSABLE_DB=YES` and optionally `DWAI_PRIVATE_FIXTURE` (private outside-repository path), then run `node scripts/verify-dwai-http.mjs`. It verifies real CSRF and session auth, routes, newcomer and owner separation, knowledge, genuine local receipts, guided-session revision protection, and optional private import and schedule. Destroy the test database afterward. It never prints fixture material.
- An HTTP app-shell check is **not** an interactive browser test. Run actual Chromium/mobile walkthroughs and real device/media/provider checks separately under the relevant cost and connection approvals before considering those gates verified.
- The compiled server includes the PostgreSQL session-store SQL asset so a new account can establish its authenticated session even on a fresh database.
