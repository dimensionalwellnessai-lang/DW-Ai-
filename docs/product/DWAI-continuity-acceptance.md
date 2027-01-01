# DWAI — owner experience, integration and continuity acceptance

**Scope:** continuation on `feature/transformation-conversational-ecosystem`, baseline `f87ee95b304234a64c89bb6cc01987ff08cc7ffb`. No paid providers, deployment, production database, external communication or feature deletion. The previous [three-way product audit](DWAI-comprehensive-product-audit.md), [original product definition](DW-Master-Product-Definition.md), [owner refinement](DWAI-owner-refinement.md), [surface inventory](DWAI-surface-inventory.md) and [architecture integration evidence](DWAI-architecture-integration-evidence.md) remain authoritative historical records. This is a delta audit, not a substitute for whole-product release acceptance.

## 1. Original intent → approved direction → implementation

| Area | Original intent | Owner's refined vision | This revision |
|---|---|---|---|
| DW | Personal companion, meaningful interaction | Companion plus nine ways to help, not a generic task manager | Keeps existing chat, support modes and execution; quiet is respected in the Home presentation. |
| Home | A life-centered orbital interface | DW at the center; carousel for what matters now; simple icon navigation | Retains nine orbit areas and five tabs in one line: Calendar, My Life, Home, DW, Explore. Adaptive rail draws from existing transitions, journeys, work and guided sessions. |
| Master Life OS | Individually personalized life system | Master Life Plan is the practical entry point; all life areas in one experience | Plan, Life areas, Library, Review; shared operating cycle with actual saved direction/weekly agenda/milestones/habits. Existing detail routes remain. |
| Becoming Me | Growth and transformation | 90-day focal experience, within DW chat and direct navigation, continuing after Day 90 | Uses existing transformation endpoint, keeps dated outcome separate from elapsed time; 7-day simulation checks no invented completion and maintenance. |
| Knowledge | Context not disconnected information | Find existing plans, resources and routines without asking chat | Shared private knowledge search from Library and Knowledge Center, with existing stale-source opt-in. Adds saved routines and owned project milestones. |
| Execution | DW does appropriately authorized work | Assignment/approval/verification, not just chat promises | Shared existing summary of approval, queue/running, verified, review, blocked and revision states. No authority expanded. |
| Recovery | User control and low-pressure continuity | Adapt transitions, avoid overwhelm, resume, give space | Rank upcoming commitments, saved activity and capacity; device-local explicit pin; quiet and unverified preference conceal proactive content but manual links remain. |
| Independence | User's own life, not another administrative job | Real outcomes above activity theater | Weekly dated habit-days and milestone completion are separate from current done flags on scheduled tasks. No inferred completion or retroactive task completion date. |
| Privacy | Personal, consent-based information | Distinct isolated accounts, user corrections and boundaries | Owner-scoped shared query keys; clear previous in-memory endpoint-only and scoped query/mutation caches on confirmed account change. No new data authority. |

## 2. What was corrected

- Home/Plan duplicated retrieval and inconsistent refresh: shared owner-keyed read hooks, existing endpoints, mutation-triggered read invalidation; no competing life-plan store.
- Weekly review could not show actual dated outcomes: extend existing operating-cycle read model from existing tables, join milestone ownership through projects, local-week boundaries, mirror deduplication and distinction between due/open-overdue/recorded complete (bounded milestone titles).
- Library required browsing through separate surfaces: reuse private search and return links to the existing plans, routines, assignments and direction. No indexing of private journal content or unapproved external sources.
- Static carousel: rank verified upcoming context, current saved session, known capacity, real work and journey. Explicit pin wins if applicable; preference is **per account, per browser/device**, not synced. Normal manual shortcuts and Explore remain available; quiet/unverified support avoids auto-prompts.
- Account switch could retain endpoint-only cached records: cancel/remove prior owner cache, reset route state by identity. This addresses the in-memory client boundary; it is not a forensic audit of all local or native storage.
- Unavailable sources are distinguished from zero where the read projection exposes failure/uncertainty. This does not validate all upstream sources or give DW the right to assume empty calendar time.

## 3. Requirements-to-evidence matrix

Classification: **1** implemented and verified for the specific scope named; **2** implemented but partially verified; **3** implemented but awaiting live integration; **4** designed but not implemented; **5** blocked by actual dependency; **6** not yet addressed in this delta. Earlier local DB/browser evidence is retained separately, not silently counted as fresh testing. Evidence names are repository-relative. No claim of unrestricted AI or full multi-user real-world acceptance.

| Directive | Current classification and evidence | Outstanding |
|---|---|---|
| 1 Nine ways | **2** existing support modes, shared preferences and mode tests; this delta respects quiet and saved sessions on Home | Real conversation quality for each mode |
| 2 Adaptive support | **1** bounded carousel policy: home-rail-policy.test.ts; **2** wider existing selector/context | Live natural inference and feedback |
| 3 Universal Life OS | **1** read-side weekly/canonical projection tests; **2** cross-domain priority coordination, existing routes | Full cross-domain constraint engine and verified external state |
| 4 Becoming Me | **1** distinct journey outcome/maintenance tests; **2** persistence, adaptive learning | Full adaptive curriculum and mastery proof |
| 5 Do It With DW | **1** compiled mock-backed saved-session resume; **2** existing interactive sessions | Full guided activity across all source pages, live providers |
| 6 Natural conversation | **2/3** existing selector/chat/guided Q&A, regression tests | Unrestricted live conversation and contextual quality |
| 7 Multimodal | **2** existing browser command/speech/mirror/timer features; **5** hardware/provider | Physical permissions, visual understanding, interruptible unrestricted speech |
| 8 Fitness | **2** existing catalog/workout/guided test suite | Real accessible media matching, workout performance reconciliation and form coaching |
| 9 Cooking/shopping | **2** existing meal/shopping/guided features | Real food/allergy safety, pantry/budget/leftover and multi-step conversational acceptance |
| 10 Adaptation | **1** bounded transition/quiet/low-capacity and seven-day fixtures; **2** general real-time adaptation | Whole-day autonomous reorganization with conflict resolution and user control |
| 11 Daily continuity | **1** synthetic 7-day saved record continuity; **2** morning-to-evening actual life | All activity domains and real day across devices |
| 12 Navigation | **1** compiled mock-backed browser tests for all five tabs, nine orbit areas, Plan/Life areas/Library/Review, 320px and desktop | Full screen-by-screen accessibility and owner acceptance |
| 13 Learning | **2** existing progression and guided/instructor features | Actual independent competence and spaced mastery |
| 14 Entertainment | **2** existing Explore and Current, manually accessible quiet | All natural discovery-to-activity paths and qualitative non-compulsive design |
| 15 Autonomy | **1** correct display of existing work states; **2** local execution regression; **3** external integrations | Live execution, independent verification and external permissions |
| 16 Privacy | **1** cache isolation and owner-scoped pin tests; **2** shared read ownership and prior DB cases | This revision's DB isolation test skipped; native/retention/export/delete review |
| 17 Devices | **1** compiled Chromium mobile and desktop dark/light; **2** other existing resilience paths; **5** physical devices and live permissions | Offline/push/interruptions, device handoff, full accessibility |
| 18 A–R | **2** scenario evidence in original audit and this delta's seven-day fixture and synthetic browser identities | 18 complete independent multi-day end-to-end human sessions not performed |
| 19 Mode matrix | **2** existing mode tests + prior audit matrix, local quiet/resume; **3** live provider | Not all 135 mode dimensions independently performed |
| 20 Development | **1** TypeScript, compiled build, regression and synthetic browser results below; **5** disposable PostgreSQL/HTTP release gate | No schema changes; unavailable DB prevents fresh migration replay and DB-backed verification |
| 21 Report | **1** linked requirements/evidence, static inventory, reproduction; **2** human acceptance | Review by owner before design or feature removal |

## 4. Regression and acceptance, reproducible without paid services

- `npm run check` — pass.
- `env -i HOME="$HOME" PATH="$PATH" CI=1 node --import tsx script/build.ts` — pass, produces web and server bundle; existing large-chunk warning (main client bundle about 2.23 MB uncompressed).
- Full Vitest suite: test-only DB URL pointed at localhost; dummy API keys and both OpenAI base URLs pointed at a closed localhost port. No real credentials. **1,023 passed, 28 skipped, 0 failed (90 passing files, 7 skipped).** A rerun without dummy credentials failed to initialize the existing realtime test; repeated with the isolated placeholder configuration, no code bypass or provider calls.
- `node --test scripts/test-adaptive-transitions.cjs scripts/test-transformation.cjs` — 21 pass.
- `scripts/verify-dwai-owner-ui.mjs` executed against actual compiled UI, dark and light, synthetic users, 320/390px and 1440px viewport. Verified ranked/pinned carousel, session resume, orbit and tabs, quiet and manual access, refreshed area URL, Library search and outcome/assignment display, disabled Shared Attention fallback, owner pin isolation. Mocked API responses; real requests and writes blocked. Screenshots captured locally, no private account data. This is not live-provider or native-device acceptance.
- `server/__tests__/master-life-plan.test.ts`: local week and DST boundaries, no fabricated defaults/completion, duplicate mirror/habit-day handling, ownership filter, staleness, seven synthetic days including misses/rest, quiet and maintenance.
- `client/src/lib/life-cache.test.ts`: mutation-path refresh vs read-only actions, identity switch and logout eviction.
- `client/src/features/home/__tests__/home-rail-policy.test.ts`: pin/priority/available context, saved active session, failure/empty source.
- `server/__tests__/operating-cycle-db.test.ts` adds owned milestones/routines and cross-owner private search case; **not executed here**. This environment has no local disposable PostgreSQL service/binary. No migrations added; existing migrations require a fresh local replay when available.

## 5. Consolidation and preservation

Run `node scripts/audit-dwai-client-reachability.mjs` to reproduce the [static candidate inventory](DWAI-client-reachability-audit.json): 439 TypeScript/JavaScript client files, 349 statically reachable from main.tsx, 90 review candidates. The unresolved stylesheet import is expected outside the script's source-type scope. It follows literal lazy imports, imports and re-exports, not runtime/native registration, CSS/assets, server entry points or test usage. Some candidates are test setup, older alternative surfaces, dev/feature-gated/native or utility code; absence from this graph is **not** a deletion recommendation. No existing feature, route, source file, schema, or capability intentionally removed. Consolidated overlapping read logic and search UI; preserved legacy routes and access. Before deleting or merging a candidate, inspect ownership and original vision, search references across all entry points, prove no runtime/feature-gated use and obtain owner approval for any changed product experience.

## 6. Remaining release dependencies and owner decisions

- Fresh isolated PostgreSQL migration replay, DB-backed multi-owner regression, full compiled HTTP and end-to-end release gate.
- Live provider credentials/explicit authorization only after approval: natural model conversation, actual external worker results, device voice/vision/push, connected calendar and other external sources.
- Real physical device, accessibility and offline/slow connection/native permission tests; all 18 complete human scenarios, all 9 modes across dimensions, actual morning-to-evening and Day 90+ acceptance.
- Confirm design decisions for optional gamification, Shared Attention/social surfaces, legacy candidates and device-local carousel pin vs synced preferences. No unilateral deletion.
- Optimize main bundle once measured in real device conditions; neither build warnings nor static candidates justify deleting capabilities.
- Do not declare the product complete until the relevant dependencies and owner's use-case acceptance are satisfied.
