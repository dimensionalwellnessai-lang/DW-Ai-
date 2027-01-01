# SPEC 15 — The transformation-centered DWAI ecosystem

Status: first implementation slice, review branch only; no release authorization.
This extends rather than replaces SPEC 13 (conversational onboarding), SPEC 14
(agentic companion), and the proposed V1 consolidation in PR #326.

## Product contract

DWAI is a self-transformation and life-maintenance platform. The 90-day journey
is its focal experience, the user's Life System is the durable record, DW is the
conversational control layer, and The Current is constructive entertainment and
discovery. These are views and behaviors of one system, not four separate apps.
After day 90, the same system supports maintenance, reflection, and future goals.
People can use DW and learn without starting the journey. There is no streak
punishment, automatic advancement, mandatory spiritual belief, or guaranteed
transformation outcome.

The founder's personal operating system is a private real-world pilot. It is
not a public product seed or template containing the founder's actual
circumstances. A personal curriculum, schedule, reflections, projects and
calendar must be imported into the founder's account only with explicit
permission; this public repository contains no founder records.

## Required user flow

1. Existing conversational onboarding learns circumstances, constraints, goals,
   preferences, interests and vision; it proposes a Life System for approval.
2. Today and Life Blueprint offer a contextual entry to the 90-day journey.
3. The normal existing DW chat accepts ordinary language:
   - "Start my 90-day transformation."
   - "What's my lesson today?"
   - "Help me understand this with an example."
   - "Teach me about a completely different topic."
   - "I completed day 1."
   - "Pause my journey." / "Resume my journey."
   - "What day am I on?"
4. DW uses the current lesson plus existing account context when relevant;
   teaches, asks a manageable question, supports practice and teach-back,
   distinguishes evidence from interpretation and adapts rather than lecturing.
5. The user can save the ordinary conversation as an existing Learning Thread,
   optionally associating it with an existing goal, project, Life Blueprint
   project or pillar. Saving is not required to learn and does not publish it.
6. The user explicitly confirms an exact day's completion. The server verifies
   persisted progress. No passing of time, conversation, feed click or model
   inference advances it. Retry, paused state, and future-day requests are safe.
7. The Current retains entertainment, discovery, and social content. Relevant
   constructive cards can be prioritized by the active lesson theme with a
   human-readable explanation. Explore with DW opens the normal editable
   composer; it does not send a message or claim to have read media.
8. After each feed page the user decides whether to keep exploring. No automatic
   infinite scroll, pressure to complete a lesson, or content-sharing by default.
9. Day 90 transitions to maintenance, with the same Life System and chat. A
   completed journey is preserved rather than silently reset.

## Coverage register and integration points

This is an inventory at the capability level, not a certification of every
historical branch or a complete release audit. The existing repository is the
source of truth for current product behavior.

| Capability | Existing authority | This branch | Remaining acceptance |
| --- | --- | --- | --- |
| Identity, vision, values, user voice | profiles, onboarding, values/rules, role map | reused in chat context; curriculum begins with identity | single onboarding offer and proposal review; user chooses journey focus |
| 90-day transformation | no dedicated 90-day persisted sequence in inspected main; existing 7-day Elevation Plans remain intact | 90 distinct activities across three phases, concept/practice/reflection, saved progress, pause/resume/completion | import/version user-approved individualized curriculum; reviewed external videos/readings, materials and assessments; full calendar integration |
| Learning, education, research, philosophy | /talk, adaptive DW roles, Guidance, learning threads, journal | normal text chat teaches; optional owned goal/project/pillar link; links reopen existing surfaces | evidence-backed source retrieval and citation verification, deeper assessment, reopen and continue saved lessons across devices |
| Today and planning | command center, today brief, goals, habits, tasks, routines, plan and calendar routes | one shared journey card and chat entry; existing schedules untouched | reconcile daily lesson duration/availability with accepted schedule proposals; reminders, time zones and conflict tests |
| Maintenance and daily responsibilities | life dimensions, Core pillars, schedule, routines, household, calendar/check-ins | health/recovery/finance/household/rest topics; Day 90 maintenance state | maintenance review cadence and real-world follow-up; no clinical or financial claims without appropriate evidence |
| Expression, interests, hobbies, recreation | Expression pillars, Browse/The Current, entertainment/creator cards | keeps recreational mix; explicit continuation after page | user controls for theme/mix, original/licensed media and content inventory, intentional rest |
| Creation, business, career and aspirations | Creation projects, projects, plans, role maps | curriculum portfolio review and selected learning-thread association | typed relationship graph with multiple edges, dependency/ownership state, project/task linkage and dormant ideas; no automatic activation of all goals |
| Physical, nutrition, rest | workout, meal prep, health data, recovery, routines | generic adaptable education, no new medical or dieting system | integrate existing validated tools; verify no unsafe recommendation or unapproved schedule |
| Emotional, mental, relationships | check-in, journals, triggers, relationships, energy/transmutation | existing crisis/trigger path left in place; self-awareness and communication activities | regression test safety and privacy; no diagnosis; escalation and human support |
| Financial literacy and resources | finance routes, existing finance tracker | educational activities without external account writes | personal data consent, grounded education, verified connected-account permissions |
| Spiritual and meaning | spiritual preferences, optional symbolic lenses | secular or spiritual reflection by choice | verify consent and clearly distinguish symbolism from evidence |
| Social/community/advocacy | community, group challenges, shared attention | social content preserved; contribution and privacy-aware learning activities | moderation, consent, safety and licensing before wider release |
| Constructive entertainment | /feed, existing feedEngine, existing saved content and interactions | journey-aware topic boost; why label; existing media thumbnails; discussion action; finite batches with manual continuation; latest truly chronological | source licensing/quality, playable content and disabled-content states, diversity, accessibility, feed preference controls |
| Executive assistance | conversation and action/sync systems, tasks, reminders | ordinary learning stays in DW; no extra model or new service | audit all action paths to require confirmed writes, real execution receipts, retry, project/approval queue, provider costs |
| Ecosystem links | life-system taxonomy, LearningThread linkedToType/Id | target picker and owned-link validation on create/update; saved links display title and navigate to existing system | explicit typed many-to-many graph (insight -> supporting goal, project, practice, task, content idea, source); user-approved inference; orphan cleanup and merge/dedupe |
| Privacy, portability, control | session auth, account deletion, existing data export | session-scoped progress, no client-supplied userId, cascade delete, private/no-store read, progress in account export, opt-in selected links | data-export completeness checks, full account deletion integration test, user controls to delete/reset journey independently, cross-account API tests |
| Private pilot / Master Life OS | founder's existing private curriculum, calendars, documents and project inventory | general product architecture only, no private data transferred | separate private import/reconciliation, verify original curriculum unchanged, account permissions and no calendar duplicates |
| Reliability, release, mobile | Express, React, Postgres, migrations, Capacitor, existing test suite | additive migration, shared state functions, isolated automated tests and existing handler test additions | full TypeScript check, production build, migration on disposable test DB, browser/mobile/auth/accessibility e2e, verify no duplicate routes or billing regression |

## Data and authority rules

- Existing Life Blueprint, goal, project, routine, calendar, check-in and learning
  records remain authoritative; no duplicate personal project library.
- A single versioned transformation_journeys row per account records status and
  sequential completed day count. Static original lesson catalog v1 is shared
  between chat, feed context and read-only views. It does not save personal
  reflection text in the progress record.
- The migration uses a foreign key with cascade deletion, status/count checks
  and one row per user. SQL uses parameterized queries and compare-and-set on
  completion. Explicit ordinary-language commands mutate only that user's
  record. Feed personalization reads only active lesson topic context.
- Do not infer a completed lesson from a saved thread. Do not infer consent to a
  goal, calendar event, post, expenditure or sharing from learning discussion.
  Existing general chat tool execution still requires a separate comprehensive
  consent audit before a broad release; prompt instructions are not proof.
- The broader relationship graph must reference existing durable record IDs and
  preserve original source provenance, author/owner, consent, status, version
  and evidence of completion. Suggestions remain suggestions until accepted.
  No private pilot content in public docs, analytics or training datasets.

## Release / regression gate

Run `node --test scripts/test-transformation.cjs` with existing TypeScript dev
dependency installed. It checks coverage of all 90 activities, plain-language
consent and progress transitions, retry, future/invalid day refusal, pause,
resume, completion, deep links, topic relevance, recreation/social presence,
and sorting/search. Existing Express chat-handler tests now include mocked
journey persistence and teaching context. Before merge, run these with the full
test suite and a disposable database, plus `npm run check` and `npm run build`.
Exercise sign-in and guest behavior, CSRF, account isolation, multiple tabs,
export/deletion, empty/user-owned learning links, paused/completed feed, media
failure, navigation/back, voice/streaming parity, real test-provider learning
quality, mobile touch and screen reader. Do not invoke paid providers or run a
live migration/deployment as part of branch construction.

Open PR #326 proposes putting Feed in Labs/Future. This spec intentionally
revises that product priority: preserve the five-destination consolidation
and make The Current a supported discovery entry from Today/DW rather than
introducing another mandatory navigation destination. Navigation/visibility
choices remain to be reconciled before release. This first slice does not
modify onboarding, navigation flags, voice/streaming, or the private pilot.

## Adaptive transitions — implemented review slice

One opt-in transition projection is integrated into the existing Today command
center and normal DW chat, not a separate navigation destination or calendar.
The dated task/calendar source records remain authoritative. DWAI makes no
claim about observed behavior: "scheduled now" is a schedule projection,
while preparation, start, completion, partial, skip and rest are explicit
self-reported outcomes. A transition receipt is not canonical task completion,
journey progress, publication, payment or calendar mutation. A user can review
or adjust the actual plan using the existing calendar. A private continuation
note is editable/clearable and included in the account export; account deletion
cascades. The new record is keyed by user + source kind/id/start/end with a
revision, validated against the current owned record. Retried matching actions
return the existing receipt; stale edits conflict instead of silently replacing
a newer action. The source task/event is locked and rechecked before recording.

The deterministic projection reads scheduled tasks and materialized timed
calendar events, ignores invalid or offset-free times, skips known all-day
events, deduplicates explicitly linked task/calendar occurrences at the same
instant, and surfaces overlaps without moving commitments. Legacy schedule
blocks, recurring rules not materialized as dated events, external provider
sync and accepted plan-to-calendar resolution still require reconciliation;
the projection does not invent those occurrences. Confirmed tasks remain
authoritative; a user can choose a smaller activity or rest without stacking
catch-up work. The current/next/recent projection is shared by the Today
surface and the exact ordinary chat command for transition guidance; the
deterministic command bypasses the model meter and invokes no paid provider.
Unrelated DW chat and existing journey completion rules remain unchanged.

The existing server push scheduler and user reminder preferences are reused.
Opted-in users' existing pre/post reminders become generic private transition
cues (no personal title or continuation note on the notification, same source
tag/ledger), with saved account timezone and quiet hours. Explicitly reported
terminal transitions are not queued for another cue. Existing reminder consent,
lead time, disable settings and subscription are required; this does not
automatically enable OS push or change another reminder channel. Opening a
notification only opens Today. No automatic completion or inferred monitoring.
The Opt-in is reversible and does not modify other reminders. Native /
browser-closed receipt, in-page scheduling parity, opt-in notification
deduplication across all devices, stale event race and provider receipt
verification remain release gates, not demonstrated live behavior.

Verification: `node --test scripts/test-adaptive-transitions.cjs` covers
projection, overlap, explicit note/outcome transitions, retries, linked
dedupe, date validation, stale occurrences, cross-midnight/DST quiet hours and
narrow deterministic chat recognition. Strict-check the shared module and
parse changed TS/TSX. Before release execute migrations in a disposable DB,
API account isolation/CSRF/concurrency/export/deletion tests, full TypeScript
check and production build, existing tests, browser/mobile app-closed delivery,
real user-adjustment and schedule/recurrence reconciliation. Do not deploy,
merge, invoke paid providers, or migrate a live database for this slice.
