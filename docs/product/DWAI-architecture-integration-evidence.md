# DWAI architecture reconciliation — navigation and experience increment

**Scope:** the owner-approved architecture v1 navigation/home/plan presentation. This is not a complete release certification or claim that all 21 directive sections are newly implemented.

## Baseline and preservation

- Worktree reconciled to the remote feature branch at `47c86a243d0ed15b189907578926a9e91d5465d8` (remote ref checked before work).
- Original architecture and route inventory: [DWAI-product-architecture-v1.md](./DWAI-product-architecture-v1.md). Earlier evidence remains in [DWAI-comprehensive-product-audit.md](./DWAI-comprehensive-product-audit.md), [DWAI-surface-inventory.md](./DWAI-surface-inventory.md), and [DWAI-owner-refinement.md](./DWAI-owner-refinement.md).
- No changes to server API, database schema, migrations, account identity, authorization, paid services, provider settings, deployment configuration, or production state.
- All pre-existing routes, home sections, legacy shortcuts, underlying life-domain entities, guided-session launcher, onboarding suggestions, transformation progress, and support/recovery preferences remain. The navigation groupings are not a second data store or a replacement for legacy dimensions.
- Retained stable bottom-navigation test IDs despite updated user-visible names. Preserved original Life Blueprint page and existing three-ring data model; the map is reached from Master Life Plan rather than presented as a competing top-level plan.
- Existing theme preference is respected; no global forced dark setting. The dark browser fixture selects the dark system preference.

## Requirements-to-evidence

| Requirement | Implementation | Evidence/status |
|---|---|---|
| Calendar, My Life, Home, DW, Explore | `navigation.ts`, `bottom-nav.tsx` | Verified unit and offline browser, all labels single-line at 320px |
| DW-centered original orbit | `command-center-orbit.tsx`, `home-command-center.tsx` | Nine links and real deep-link navigation; responsive browser fixture |
| Accessible alternate life area list | Master Life Plan Life areas view | Direct links reach existing pages; no changes to taxonomy records |
| Contextual carousels | Home rail with existing transition, journey and discovery cards | Browser asserts first Today card, carousel next/previous scrolling and existing shortcuts |
| Unified Master Life Plan | `my-life.tsx` | Plan, Life areas, Library, Review; persisted deep-link on refresh; actual journey source and existing records |
| Direction, chapter, weekly schedule | Existing onboarding direction and transformation entry, agenda/routines/review links | Existing data consumed as available; no invented outcomes. Unknown totals shown as unavailable |
| Library and Review | Links to existing knowledge, resources, journal, progress, review, execution and system-health destinations | Navigation verified; not a new universal search index or full unified status feed |
| Do It With DW and quiet mode | Reused launcher and support settings; inline Plan controls | Direct access verified, guided session logic unchanged |
| Preserve old tools and routes | Previous shortcuts/menu/route registry unchanged except labels/new entry | Offline browser verifies preserved shortcuts and support link; no feature removal |
| Prior approval, auth, privacy, recovery rules | No server or permission changes | Existing local regressions; no new live-provider verification |

## Test boundaries

Compiled UI browser tests use a synthetic user, fixed fixture responses and blocked external network requests and mutations. The screenshots therefore demonstrate the running compiled presentation and navigation, not live account data, actual task execution, or a deployed product. The test script is `scripts/verify-dwai-owner-ui.mjs`. The repository's full release gate requires a fresh disposable local PostgreSQL instance and full HTTP/UAT; no PostgreSQL server binary or disposable test database was available here. No production DB was accessed. 27 focused database/dependency tests were skipped by the non-database test configuration. The production build uses `node --import tsx script/build.ts` because the environment blocks the tsx CLI IPC socket. This executes the same build entry point.

## Remaining work / decisions

- Full live-database migration/HTTP acceptance and multi-user/device recovery need a disposable database and local live application. Physical-device/native permissions and paid/live provider connections remain unverified.
- Existing route and capability inventory is preserved; further cross-domain shared-source reconciliation, adaptive ranking, pin preferences, actual weekly milestone/outcome aggregation, searchable all-domain knowledge, and personalized review status composition are not asserted complete by this navigation increment.
- Existing larger bundle warnings remain; no unapproved dead-code deletion or consolidation of overlapping data sources. Audit usage and owner intent before removal.
- Verify remaining user experience and acceptance work against the architecture contract and original comprehensive directive. Reconcile the remote branch before each new change; preserve all concurrent work. Do not purchase credits or deploy.

## Reproducible local results

| Gate | Result |
|---|---|
| TypeScript `npm run check` | Passed |
| Production client and bundled server build | Passed (existing large-chunk warnings) |
| Vitest client/server suite, local test-only placeholder credentials and unreachable provider endpoint | 1,001 passed, 27 skipped, 0 failed (87 passing files, 7 skipped) |
| `node --test scripts/test-adaptive-transitions.cjs scripts/test-transformation.cjs` | 21 passed, 0 failed |
| Compiled browser smoke and navigation acceptance | Passed on 390px and 320px mobile widths; fixture tests do not access a real server or live provider |
| Disposable PostgreSQL release gate / physical device testing | Not run; prerequisites unavailable |
