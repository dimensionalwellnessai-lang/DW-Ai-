# DWAI product architecture — v1.0
**Design baseline approved December 29, 2026 · implementation pending**

This is the product and experience contract for reconciling the original DWAI vision with the expanded capabilities. The owner accepted the direction shown in the refined Master Life Plan preview. The existing application has not been changed. Naming, view hierarchy, and interaction principles below establish the design baseline; illustrative data, the exact placement of lesser-used features, and technical implementation choices are not certifications of working code.

**Non-negotiable development boundaries:** use the existing GitHub branch `feature/transformation-conversational-ecosystem`; reconcile concurrent work before editing and before committing; preserve existing records, routes, approvals, and functionality; no paid credits, paid services, deployment, production database changes, public communication, or unauthorized external actions.

## 1. Product identity and purpose

DWAI is a personalized, interconnected life management, development, education, companionship, discovery and execution ecosystem. DW is the intelligent personal companion throughout it, not a detachable productivity chatbot. The user's Life OS is personal; the product's capabilities are universal. The product should reduce unnecessary system management while supporting real life, rest, creativity, relationships and increasing independence.

- **DWAI**: application and ecosystem.
- **My Life / Life OS**: each user's personalized records, plans, preferences, resources, routines, relationships, and operating system.
- **Master Life Plan**: the single living plan within My Life, connecting vision, goals, milestones, practices, projects and review. The Life Blueprint is the visual representation of this plan, not a competing planning system.
- **Becoming Me**: the native adaptive transformation experience, integral to the product and optionally activated, adapted, continued or paused according to the user.
- **DW**: shared intelligence, support modes, conversation, guided sessions and authorized execution. DW is AI and does not claim human feelings or replace human relationships.

The Master Life document and the existing Becoming Me curriculum inform the general design process but the owner's private information must not become shared product defaults or test fixtures in Git.

## 2. Experience principles

1. A companion, not a dashboard. Restore the original midnight/charcoal atmospheric visual language, purple-blue luminous DW orb and refined orbit navigation, without competing tile walls.
2. Five stable primary destinations; keep the Calendar text label and all tab labels on one line at small widths.
3. Orb is the home navigation metaphor; the Master Life Plan is the organizing and planning authority; contextual carousels bring relevant activity to the surface. Do not make these three duplicate databases.
4. Progressive disclosure: no more than three equally primary actions on a screen; information and real tools open from context, search, calendar, life areas, and direct shortcuts. Users never have to ask chat to find a plan that already exists.
5. Quiet is a feature: avoid unnecessary animation, reminders, compulsory engagement, streak pressure or unsolicited homework. Explicit user controls override inference.
6. One design system: consistent semantic tokens, dark and accessible contrast, optional reduced motion, readable text, accessible alternative to orbit navigation, 44px targets, keyboard and screen reader support, adaptive desktop layouts.
7. Preserve the purpose and distinct records of specialized experiences; unify entry points and identity, not everything into one giant form.
8. Separate private by default, selected internal sharing, and explicitly approved public material. Never use private reflections for unsolicited content creation.
9. Distinguish a proposal, attempted action, actual outcome, approval and verified external receipt. No hallucinated completion or integrations.
10. Existing controls and permissions take precedence over visual convenience.

## 3. One application, five destinations

| Destination | Primary question | Default experience | Secondary surfaces |
|---|---|---|---|
| Calendar | What am I doing and when? | Existing day/week/month/agenda; next activity and preparation cues | Schedule review, recurrence, connected-source management, conflict handling, event instructions |
| My Life | Where am I going and how? | Master Life Plan with Plan, Life areas, Library, Review | Goals, projects, routines, resources, journal, progress, approvals, recovery, personal preferences |
| Home | What matters right now? | Original visible orbit with DW central, personalized relevant carousels | Now/next, check-in, resume, Becoming Me, suggestions, assignments, discovery |
| DW | How would I like support? | Full-screen companion with text, optional voice, conversation history and natural support choices | Guided activity, teach-back, casual company, listening, delegated execution or quiet |
| Explore | What can I discover or enjoy? | Content-led browsing/discovery, optional learning and entertainment | Saved material, interests, hobbies, culture, community, experiences, discussion, optional activity/plan additions |

Navigation: Calendar · My Life · Home · DW · Explore (in that order). Single-line labels, consistent icons, safe deep linking and back behavior. Journal remains a private tool within My Story and Library; Explore has its own primary destination. No sixth primary tab.

### 3.1 Home

- Keep the original orbit visible by default. DW may expand into full-screen companion mode; a guided activity may move into a focused activity experience.
- Orbit visual destinations: My Time, My Mind, My Purpose, My Body, My Habits, Becoming Me, My Story, My Identity, My World, with DW at the center. Each opens relevant existing capability groups. The outer destinations are a navigation taxonomy, not new canonical wellness dimensions. Preserve the underlying legacy eight-/thirteen-dimension records and role mapping; never overwrite or silently merge them.
- Vertical scrolling below the orbit, horizontal carousels. Use a small set of relevant carousels: For You from DW, Today/Next, Becoming Me, Do It With DW, Explore, DW Assignments, Projects, Progress/Memory. Existing features are always accessible via direct navigation when their carousel is absent.
- Carousels are personalized and dismissible; optional pin/reorder/hide respects user preferences. In a restful or quiet state surface fewer obligations, or no proactive suggestion at all. Use summaries with a clear primary action and a transparent reason where needed. Do not algorithmically require endless scrolling.
- Current/next activity and resume references must resolve to the same calendar occurrence and persisted session, not generate duplicates. Show known vs unknown state.

### 3.2 My Life — Master Life Plan

**Default opens the Plan view.** Four subviews share the same underlying records.

| View | What appears | Action |
|---|---|---|
| Plan | Personal direction, current chapter, active weekly outcome(s), project milestone(s), upcoming preparation, planning horizons and individual plan records | Enter or revise goals, select work, view schedule, request assistance |
| Life areas | Existing three-layer life map: Core, Expression, Creation. Dimensional descriptions, relevant goals and direct tool collections | Open a domain, read a plan, connect to an activity; map/accessible list |
| Library | Searchable saved plans, resources, knowledge, journals, learning, files and supported connections | Retrieve, organize, correct, export or delete via authorized existing mechanisms |
| Review | Actual outcomes and barriers, current plan adjustments, private reflections, DW assignments/approvals, recovery | Keep/modify/defer/stop; approve exact changes; see execution evidence |

The previous Blueprint navigation and My Plan surfaces should become views/access paths into this experience, retaining their routing, data, distinct editing behaviors and links. No destructive migration or blanket removal. A separate historical blueprint snapshot can remain a record, but the active map and the current plan should derive from linked authoritative data.

The map aligns with the plan and may show related dimensions, not a score or judgment. The owner can keep unrelated areas inactive and use simple language; not every user needs every feature.

### 3.3 Calendar

Calendar is the time representation of the unified plan. Keep external calendars' source identities, permissions, timestamps, timezones, recurrence and distinct event occurrences. Display each event once, with actual time, objective, preparation, materials, links, costs if known and relevant outcome fields. Maintain direct links to existing routines, learning and activity surfaces. Imported read-only events cannot become writable without explicit authorization. Changes to an event or a related plan must follow current authority and conflict checks; present proposed changes transparently.

The calendar UI already has Apple/Google subscription entry points and local read-only provider implementation in the reviewed history; live two-way sync, Apple-specific integration, provider permissions, physical-device delivery and stale/offline behavior are separate acceptance gates. Do not present subscription or a simulated provider as verified two-way sync.

### 3.4 DW companion

Full screen, natural conversation, optional voice and selectable support preferences. Context follows the person across eligible app surfaces. Conversation can remain unstructured. Guided activities use a saved session, current source activity, actual step, available materials and explicit outcome logging. Pause and resume without replacing personalized activity. Keep mode changes separate from permission changes.

### 3.5 Explore

Explore replaces the former Journal primary tab, not the journal itself. It is for curiosity, fun, learning, culture, community, recreation, hobbies, entertainment and social connection, without compulsory productivity. Allow discussion, save, more-like-this, teach, help try, do together and propose adding to a plan. Create neither an obligation nor a tracking record unless appropriate and accepted. Existing community and levels/challenge functionality remains until optionality/meaning-over-metrics review; no deletion by assumption. Separate factual knowledge from personal belief or interpretive lenses.

## 4. Master Life Plan operating model

The current personal workflow provides the inspiration for a reusable product process:

**Discover → Envision → Develop → Prepare → Live → Reflect & adapt → Maintain & evolve.**

This is a flexible feedback loop, not a mandatory onboarding questionnaire or prescribed daily sequence. The user can enter at any stage using an existing goal, conversation, routine, calendar event, saved activity, or imported Life OS. A useful conversation is not automatically a task.

| Planning horizon | Product function | Evidence/control |
|---|---|---|
| Life vision and values | Direction, desired experience and priorities | User-defined and editable; no imposed ideals |
| Annual/longer-range outcomes | Aspirations, portfolio direction, capacity and commitments | Active, queued, parked, finished or discontinued |
| 90-day chapter / development milestones | Becoming Me or another adaptive program plus projects | Separate scheduled, elapsed, reported completed, comprehension, practice and maintenance |
| Monthly/weekly review | Outcomes, budgets, deadlines, priorities, capacity, conflicts | Review project deliverables and personal outcomes; respect user-rest choices |
| Rolling preparation | Plan the next period (the owner's own pattern uses 14 days); collect real materials, instructions, constraints | Configurable; preparation is not completion and cannot create duplicate tasks |
| Daily / immediate | Morning check-in, actual calendar, preparation/transition cue, one meaningful next action | Use existing time and contexts, not competing schedules |
| Evening / weekly reflection | What actually happened, obstacles and evidence; adjust the plan | Unknown is not failure, rest is valid, no shame or fabricated progress |
| Continue / maintain | Retain effective practices, change or pause goals, start further cycles | Record real competence and choice, not dependency or forced progress |

### 4.1 Distinct records, linked views

Use existing persisted entities and IDs where possible; establish a source-of-truth ownership map against the latest code before creating new models. These are conceptual record types, not proposed table names.

- Profile, values, preferences, resources and explicit boundaries.
- Life dimensions and map, vision, plan snapshots/revisions.
- Goals/outcomes, milestones, programs, lessons, projects, tasks and routine templates (distinct).
- Calendar event/occurrence with provenance and permissions; transition and preparation reference the occurrence, while routine template remains distinct.
- Guided session (activity/source reference, step, paused state, timers, revisions), actual activity/lesson result and teach-back evidence.
- Private reflection and private memory, selected knowledge source, separately approved public content.
- DW assignment, scope/approval, execution attempt, receipt, follow-up, failure, retry/cancel.
- Notification and delivery evidence, integration connection/freshness, error/recovery.

A single workout referenced by a lesson and calendar has one actual activity result, with links from both. A routine is not a completed occurrence merely because it recurs. A draft is not execution. The Master Life Plan composes linked authoritative data; do not store a second complete and divergent copy. Maintain source dates, entity relationships, authorization and version/revision protection.

### 4.2 Separate my responsibilities from DW's

The user sets direction and chooses whether to act, receive guidance, decline or delegate. DW prepares resources, organizes applicable plans, surfaces conflicts, manages authorized background work and verifies outputs. DW-only work does not become user homework or notifications for every background step. Consolidate consequential approvals; quiet preferences respect chosen essential reminders and previously authorized background work. Every external result must be verified using actual receipt/response evidence.

## 5. Support intelligence and learning

The nine modes are universal interaction capabilities rather than nine apps: Do it for me; Do it with me; Teach me how; Help me figure it out; Remind me; Hold me accountable; Listen to me; Keep me company; Give me space.

Use explicit request first, then context and user preferences, asking when genuinely uncertain. Combine and switch modes naturally. Respect rest, accessibility, physical/mental capacity, fatigue, available resources, money and time. Never infer consent or diagnosis; separate support choice from authorization. Explicitly selected silence or listening must not result in unsolicited scheduling, tasks, advice, or sharing. No simulated response or canned command test is evidence of unrestricted conversation.

**Learning pathway:** assess what the user knows → explain at their level → demonstrate with appropriate matched media → guided and independent practice → teach-back → record actual understanding/application → review → maintenance. Progress is evidence of competence, not merely checkmarks. A user may select different guidance levels or discontinue. Becoming Me is an adaptive path; Day 90 is a review, not a finale or a promise of automatic habits. Content creation is optional and follows authentic experience, with separate approval and no invented experiences.

**Guided sessions:** Discover → Learn → Plan → Prepare → Do Together → Reflect → Adapt → Maintain, entered from any relevant source. Retain real activity context, steps, user questions, timers, interruptions, pause/resume, variable equipment/resources and recovery. Provide explicit permissions and limitation messages for actual voice, vision, camera and media. No live or physical-device claim without actual verification.

## 6. Cross-domain coordination

Examples of unified behavior (requirements to test, not capabilities asserted as operational):

- Change in work/school meeting: check time, commute, sleep, meals, movements, learning, recreation, and essential commitments. Present adjustments without automatically overwriting competing or externally read-only events.
- Budget change: re-evaluate existing meal, shopping, travel and leisure plans; preserve essential commitments; offer existing-resource/free alternatives.
- Transition: allow a gradual stop, store the train of thought or current step, prepare next action, and respect rest. Do not wait until a deadline to initiate preparation unless user chooses.
- Learning about surroundings: record real observation, optionally propose a practical habit experiment, keep lesson, routine and progress tied to one actual outcome, offer private reflection and only explicitly approved public content.
- Time away: preserve actual progress and active session; offer realistic resumption, review upcoming essentials rather than assigning catch-up debt. Mark stale data; background work continues only within authorization.
- Enjoyment: no task or goal required. Explore, relax, listen, socialize, spend time alone; DW may remain quiet.

## 7. Existing capability preservation map

The following reconciles the major audited feature groups with original and expanded scope. All underlying capabilities and records stay until independently verified, with explicit owner review for removals. Reference routes/modules are from the **local review snapshot** and must be reconciled against the current remote branch before implementation.

| Capability group | Integrated destination | Existing references | Preservation / acceptance constraint |
|---|---|---|---|
| Home + orb | Home | /command-center; /today; /home; CommandCenterOrbit; DWOrb | Restore orbital interface; keep AdaptiveTransitionCard, TransformationEntry, operating cycle, proactive cards and every shortcut. No second dashboard. Owner: orbit labels, mobile density, bottom navigation |
| Onboarding + accounts | Meet DW / Settings | /login; /voice-onboarding; /onboarding; /welcome-back; /switchboard/intake; /life-system-import; /reset-password | One coherent front door and independent account recovery, with terms, skip, import and consent. Preserve each workflow and old links. Proposed staged flow; verify all signup and return paths |
| Nine modes + context | DW · shared support | /talk; /chat; /voice; /guidance; /guidance/conversations; support preferences | One conversational context and guided session source. Explicit choice overrides inferences; no passive mode writes. Free-form provider, voice, native device acceptance pending |
| Daily schedule + transitions | Calendar · Home | /calendar; /calendar/manage; /calendar/schedule; /daily-schedule; /week-schedule; /day/start; /schedule-review/:draftId; /expand-my-week | Day/week/month/agenda, imported read-only sources, draft cross-domain changes, prep and recovery. Preserve occurrence IDs. Cross-domain conflict resolution and live sync not verified |
| Transformation + teaching | My Life → Plan / Becoming Me · DW | /my-plan?view=learning; /systems/training; /weekly-checkin; /weekly-review; learning threads | Journey and lesson outcomes have one source. Keep separate scheduled/elapsed/completed/understood/mastered data; maintenance. Universal mastery/spaced review and 18 human scenarios pending |
| Life model | My Life → Life areas (Master Life Plan map) | /life-blueprint; /life-blueprint/dimensions; /life-system/document; /life-system/pillar/:id; /life-system/project/:id; /dimension/:id; /zones; /zones/:zoneId; /switch/:id; /my-life; /blueprint; /role-map; legacy aliases | Restore three rings as conceptual map; selectable dimensions/pillars and personal projects. Preserve original eight switches and expanded dimensions as mapped taxonomy, not overwritten. Owner: taxonomy names; all old tags and links stay |
| Operational plan | My Life → Plan | /my-plan; /plans; /plans/:planId; /elevation-plan; /plan-history; /plan-builder; /projects; /tasks; /goals | Single operational plan entry; distinct saved plans, recurring routines, one-time tasks, outcomes, elevation history and projects. Do not collapse distinct data types or histories |
| Habits + routines | My Life → Plan/Life areas · Calendar | /routines; /routines/:id; /routines/templates/:templateId; /habits; /accountability; /accountability/settings; /accountability/accept-invite/:token; /systems/wake-up; /systems/wind-down | Show habit practice and actual outcomes, recovery, optional check-ins and approved accountability. No shame, no automatic progress, invite routes preserved |
| Guided activities | Contextual activity experience · DW | TogetherHost / saved session API; /cook-session; /workout; /spiritual; /shared-attention | Shared context, timer and session continuity; retain specialized workout, cooking and media surfaces. Shared Attention stays gated. Camera mirror ≠ vision; live coaching and interruption testing pending |
| Fitness / wellness | My Life → My Body · Calendar/DW | /workout; /workout/analytics; /health-data; /wearable-manager; /recovery; /tracking; /mood-tracker | Keep equipment, plan, exercise detail, history, health source, recovery and consent. Reconcile actual verified logs only. Physical devices, verified media and form/reps remain pending |
| Food and shopping | My Life → My Body/My World · Calendar/DW | /meal-prep; /cook-session; /shopping-list; nutrition tools | One entry with links to meal records, pantry, budget, timers, shopping and substitutions. Pantry, leftovers, allergy and resource integration need validation |
| Finances | My Life → My World/Library | /finances | Budget, planning, resources, financial education; link to affected plans without overwriting transactions. Live financial connection and authority pending |
| Meaning + spirituality | My Life → My Identity · DW | /spiritual; /cosmic; /cosmic-insights; /astrology; /energy-transmutation; /values-rules-profile | Separate optional belief lenses from factual insights, retain existing spiritual and cosmic options. Owner: default prominence; no belief assumption |
| Emotional + relationships | My Life → My Mind/My World · DW | /journal; /mood-tracker; /relationships; /insights; /wellness-preferences; /weekly-review | Check-ins, listening, reflection, values, trigger support, realistic recovery. No automatic advice or publishing. Keep sensitive records private; qualify AI patterns |
| Curiosity + connection | Explore | /feed; /browse; /library; /community; /community/b/:slug; /community/p/:id; /group-challenges; /group-challenges/:id; /challenges; /my-level; /shared-attention | Discovery, entertainment, saved content, community and optional challenges remain reachable; ranking/levels await owner choice. Moderation/rights/live media and optionality review |
| Reflection + learning memory | My Life → My Story/Library/Review | /journal; /my-plan?view=knowledge; /dw-learns; /library; /import; /imports/new; /imports; /export/:planId | One searchable library projection; private journal, selected memories, sources and public drafts distinct. Export/delete and retention audits pending |
| Proactive execution | My Life → Review · Home/DW | /my-plan?view=assignments; /action-center; /my-plan?view=health; execution and recovery APIs | Consolidated approval queue, explainable authority, receipts, failures/retry and background scope. No live work implied. Provider authorization, auditable exact receipts and schedules |
| User controls + resilience | Settings · My Life Review | /settings; /my-plan?view=support; /wellness-preferences; /profile/progress; /account/delete; /privacy-terms; /support/report; /feedback; /app-tour; /tours-hub; /paywall; /upgrade; /subscription; /checkout; /admin/analytics; /dev/routes; /404 | Keep privacy, consent, account, accessibility, device, billing, feedback, recovery, protected admin and dev controls; no promotion to user menu. No destructive testing or external authorization; flagged/admin routes protected |

## 8. Implementation strategy and release gates

### Stage 0 — architecture and design review (current stage)
- Maintain the approved preview with the five-tab shell, original home orbit, contextual carousels, and My Life opening directly to Master Life Plan.
- Product direction and recommended information hierarchy are accepted. This is not application implementation approval for unrelated behavior changes.
- Prepare a fresh inventory of routes, records, data ownership, visual tokens and existing tests when actual implementation begins.

### Stage 1 — reconcile, never restart
- Fetch and compare latest remote `feature/transformation-conversational-ecosystem`, working status and concurrent changes; use the user's existing branch. Do not overwrite or discard work. Review prior commits 284050da7eb2332a4566d49c5116a10dacd658de and 3bae312eaa08b0a67915eec13117624794dead0e plus subsequent work.
- Read applicable repo instructions and official product documents. Update a requirement → implementation → verification matrix before modifications.
- Identify exact data ownership and permissions; reuse existing components, route aliases, provider boundaries, recovery and auth. Distinct types remain distinct. Consolidation may retire presentation duplication after evidence and owner approval; not remove code simply because it looks unused.
- Prepare small reversible batches with a comparison of before/after screens, preservation tests, and a documented migration/rollback plan if relevant.

### Stage 2 — navigation and experience layer
- Restore the shared dark atmospheric theme, orb, accessible list alternatives, direct navigation, home carousel composition and five-tab shell. Keep the latest proven flows and existing settings accessible.
- Route My Life to the Master Life Plan with Plan, Life areas, Library, Review; present the map as part of the same plan, not a new competing data system.
- Consolidate presentation layers and shared components only after mapping their distinct behavior, history, flags and permissions; preserve backward links and bookmarks.
- All old route endpoints remain working or provide safe compatible redirects; deep links carrying an entity ID/token retain guards and exact context.

### Stage 3 — continuity and integration
- Wire all entry points to existing domain/session/record state; adapt Today/current/next, actual user outcomes, calendar freshness, and assignments. Verify the nine modes and guided session context remain shared through chat, orbit, plan, calendar and Explore.
- Independently test proactive coordination, preparation, local authorized execution, recovery, accessible controls, knowledge and privacy. Never activate paid providers or live services in local acceptance.

### Stage 4 — acceptance and release readiness
- Run existing regression, integration, TypeScript, production build, disposable DB and migration/replay tests and real local browser acceptance paths. Include mobile 320px/390px, desktop, keyboard/screen reader, zoom, reduced motion, scrolling, tab labels, orbit alternative, direct links, return/pause/resume, offline and failed provider states, account switch and privacy. Use synthetic unrelated users.
- Repeat the 18 end-to-end A–R scenarios and nine-mode acceptance matrix in the comprehensive directive for multiple days, including conflicting priorities and natural mode switching. Clearly document gaps requiring human participation or real devices.
- Reconcile latest remote before committing authorized changes; verify the resulting commit and branch. No deploy, paid services, production DB changes, or publication.
- Produce evidence-based report with exact test commands/results, before/after screenshots, preserved records/routes, failed scenarios, limitations, owner decisions and future dependencies. Classify each capability implemented/verified, partial, awaiting live integration, designed only, blocked, or not addressed. No release claim merely because tests pass.

## 9. Acceptance criteria mapped to the original comprehensive directive

| Directive group | Product design requirement and future evidence |
|---|---|
| 1–2 Nine modes and adaptive support | Natural requests, combinations, switching, interruption, explicit correction, privacy, quiet/background, authorization, outcome and failure tests; separate unrestricted conversation and live provider evaluation. |
| 3 Life OS | All 19 domain areas remain linked; cross-domain time/resource changes propose nonconflicting adjustments; original dimension definitions retained and mapped to UI. |
| 4 Becoming Me | Same lesson/outcome across chat, direct journey, calendar and guided activity; real comprehension, practice and private/public separation; missing days and post-90-day maintenance. |
| 5–7 Guided activity, natural conversation, hands-free | Existing sessions and saved steps persist; source context, actual timers, interruption and recovery; explicit camera/mic permissions, honest limitations, no mirror-as-vision claim. |
| 8 Fitness | Workout plan, accurate instructional links/media, equipment and modification, rest, actual performance/history, no duplicate completion and post-Day-90 access; actual coaching validation separate. |
| 9 Cooking/nutrition/shopping | Ingredients, preferences, allergy/food safety, substitutions, budget, serving size, shopping list, timers, actual meal/leftovers, and resumed step. |
| 10–11 adaptation and day continuity | Morning check-in scenario and entire day through evening, unexpected changes, solitude, energy, rest, money, time, internet and interruptions; preserve essentials and decline without penalty. |
| 12 dashboard/navigation | Five approved tabs, single-line labels at 320px, original orbit and relevant carousels, direct contextual access to all capabilities, My Life as Master Life Plan, no repeated chat retrieval. |
| 13 learning/independence | Distinct exposure, comprehension, application, consistency, mastery and adaptive guidance with actual teach-back; no invented mastery. |
| 14 entertainment/discovery | Explore, saved material, discussion/learn/try options, unstructured relaxation, community controls and consent; no compulsory goals/engagement. |
| 15 proactive execution | Local verified outputs, blocked/failed receipts and recovery, approval revision/scope, dedup, quiet, authorization, provider readiness vs true live action. |
| 16 memory/personalization/privacy | Owner isolation, review/correction/removal, distinguish public vs private, no authorization from inference, no private data in Git. |
| 17 device/resilience | Native/device checks separately from local browser, text scaling, keyboard, touch, interrupted/expired auth and permissions, multi-session/device recovery, exports/deletion. |
| 18–19 acceptance | All 18 A–R scenario groups, nine modes and combinations, multiple fictional users, unexpected changes on multiple days, human acceptance independently. |
| 20 development | Same branch, fresh reconciliation, no lost or competing implementation, disposable local tests, migrations/build, no credits/deploy. |
| 21 final report | Trace each requirement to exact implementation and evidence plus explicit limits, no false complete claim. |

### Open decisions and dependencies
- Approved direction is not removal authorization: confirm optionality and placement of astrology/cosmic, community competition/challenges/levels and specialized legacy screens; preserve data and routes meanwhile.
- Semantic color, responsive behavior, accessibility, carousel ranking and pinned preference rules require product and usability testing. Preview data is fictional; no real provider results were verified in design review.
- Actual external authorization for calendar read/write, external execution, native push, unrestricted voice/model/vision, verified instructional media, real-device testing, production backups and rollout are separate gates. No activation in local design work.
- Confirm specific migration and rollback details from latest schema before any modifying implementation.
- The user can choose to start with no transformation goal, use a different chapter, rest or enjoy companionship. All dates and support intensity must be personalized.

## 10. Audit/reference evidence and status

- Original reference: `DW_APP_SYNOPSIS.md` and `docs/product/DW-Master-Product-Definition.md`; preserve original “companion, not a dashboard,” consent, optionality and meaning-over-metrics. Original narrow Pause/Name/Flip/Choose framework becomes one optional support technique, not the whole experience.
- Original theme directive, archived in `attached_assets/Pasted-Redesign-the-entire-DW-app-visual-theme-so-it-feels-lik_1776133335544.txt`; recovered Jan, March, April and August original screenshots establish actual visual heritage.
- Existing product constraints and inventories: `docs/product/DW-UX-Commandments.md`, `docs/product/DWAI-owner-refinement.md`, `docs/product/DWAI-surface-inventory.md`, `docs/product/DWAI-comprehensive-product-audit.md`, `docs/product/product-experience-acceptance.md`. These report historical local tests and gaps, not a current certification.
- Local reference Git revision for this design baseline: `47c86a243d0ed15b189907578926a9e91d5465d8`. Remote branch head not freshly verified during this documentation-only turn; re-fetch required before implementation.
- Owner reviewed the visual evolution and accepted the design baseline following the standalone `DWAI_Master_Life_Plan_Refined_Preview.html` and image board `DWAI_Master_Life_Plan_Design.jpg`. Earlier local preview screen checks included mobile and desktop. Standalone preview is a mock, not functional app evidence.
- The existing app, repository, deployment, personal Master Life data and external connections were not modified in preparing this contract.

## Appendix A — existing route preservation census

This list is a **static local review snapshot**, not an independently verified reachability/use/live functionality report. Every item is retained pending fresh concurrent branch reconciliation. Sensitive and entity/token-dependent surfaces keep their original access restrictions; the grouping is a proposed discoverability mapping rather than permission to publicize protected routes.

Static census entries: **123**.

| Existing route | Existing page or alias | Proposed placement | Preservation status |
|---|---|---|---|
| `/` | HomeRedirect | Home | Declared; guard/permissions still apply; retain existing route and data |
| `/chat` | Alias → /talk | DW | Declared; guard/permissions still apply; retain existing route and data |
| `/talk` | TalkItOutPage | DW | Declared; guard/permissions still apply; retain existing route and data |
| `/today` | Alias → /command-center | Home | Declared; guard/permissions still apply; retain existing route and data |
| `/login` | LoginPage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/reset-password` | ResetPasswordPage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/account/delete` | AccountDeletePage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/welcome` | Alias → /voice-onboarding | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/voice-onboarding` | VoiceOnboardingPage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/welcome-back` | WelcomeBackPage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/role-map` | RoleMapPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/community` | CommunityPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/community/b/:slug` | CommunityPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/community/p/:id` | CommunityPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/my-level` | MyLevelPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/group-challenges` | GroupChallengesPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/group-challenges/:id` | GroupChallengesPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/paywall` | PaywallPage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/upgrade` | PaywallPage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/subscription` | SubscriptionPage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/checkout` | CheckoutPage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/enhanced-onboarding` | Alias → /voice-onboarding | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/onboarding` | LifeSystemOnboardingPage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/life-system/document` | LifeSystemDocumentPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-system/pillar/:id` | LifeSystemPillarDetailPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-system/project/:id` | LifeSystemProjectDetailPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-system` | Alias → /life-blueprint | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-dashboard` | Alias → /life-blueprint | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-dimensions` | Alias → /zones | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/switchboard/intake` | SwitchboardIntakePage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/switchboard` | Alias → /life-blueprint | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/switch/:id` | SwitchTrainingPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/dimension/:id` | DimensionOverviewPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/body` | Alias → /habits | My Life → My Body / Review | Declared; guard/permissions still apply; retain existing route and data |
| `/home` | Alias → /command-center | Home | Declared; guard/permissions still apply; retain existing route and data |
| `/my-life` | MyLifePage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/guidance` | GuidancePage | DW | Declared; guard/permissions still apply; retain existing route and data |
| `/guidance/conversations` | GuidanceConversationsPage | DW | Declared; guard/permissions still apply; retain existing route and data |
| `/tools` | ToolsPage | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/profile` | Alias → /profile/progress | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/command-center` | HomeCommandCenter | Home | Declared; guard/permissions still apply; retain existing route and data |
| `/life-system-import` | LifeSystemImportPage | Onboarding / accounts | Declared; guard/permissions still apply; retain existing route and data |
| `/life-blueprint/dimensions` | LifeBlueprintV2Page | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-blueprint` | LifeSystemPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/life-blueprint-v2` | Alias → /life-blueprint/dimensions | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/insights` | InsightsDashboard | My Life → Review / life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/wellness-preferences` | WellnessPreferencesPage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/values-rules-profile` | ValuesRulesProfilePage | My Life → My Identity (optional interests) | Declared; guard/permissions still apply; retain existing route and data |
| `/dw-learns` | DwLearnsPage | My Life → Library / My Story | Declared; guard/permissions still apply; retain existing route and data |
| `/tracking` | TrackingPage | My Life → Review / life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/goals` | GoalsPage | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/habits` | HabitsPage | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/accountability` | AccountabilityPage | My Life → Review / life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/accountability/settings` | AccountabilitySettingsPage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/accountability/accept-invite/:token` | AcceptInvitePage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/plan` | Alias → /my-plan | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/profile/progress` | MyProgressPage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/admin/analytics` | AdminAnalyticsPage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/mood-tracker` | MoodTrackerPage | My Life → Review / life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/voice` | VoiceModePage | DW | Declared; guard/permissions still apply; retain existing route and data |
| `/day/start` | DayStartPage | Calendar / context on Home | Declared; guard/permissions still apply; retain existing route and data |
| `/calendar/manage` | CalendarPlansPage | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/calendar/schedule` | CalendarSchedulePage | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/calendar/month` | Alias → /calendar | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/calendar` | CalendarMonthPage | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/daily-schedule` | DailySchedulePage | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/week-schedule` | WeekSchedulePage | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/workout` | WorkoutPage | My Life → My Body / Review | Flag-dependent; retain existing route and data |
| `/my-plan` | MyPlanPage | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/workout/analytics` | WorkoutAnalyticsPage | My Life → My Body / Review | Declared; guard/permissions still apply; retain existing route and data |
| `/health-data` | HealthDataPage | My Life → My Body / Review | Declared; guard/permissions still apply; retain existing route and data |
| `/wearable-manager` | WearableManagerPage | My Life → My Body / Review | Declared; guard/permissions still apply; retain existing route and data |
| `/recovery` | RecoveryPage | My Life → My Body / Review | Flag-dependent; retain existing route and data |
| `/spiritual` | SpiritualPage | My Life → My Identity (optional interests) | Flag-dependent; retain existing route and data |
| `/cosmic-insights` | AstrologyPage | My Life → My Identity (optional interests) | Flag-dependent; retain existing route and data |
| `/astrology` | Alias → /cosmic-insights | My Life → My Identity (optional interests) | Declared; guard/permissions still apply; retain existing route and data |
| `/cosmic` | CosmicHubPage | My Life → My Identity (optional interests) | Declared; guard/permissions still apply; retain existing route and data |
| `/feed` | FeedPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/browse` | Alias → /feed | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/energy-transmutation` | EnergyTransmutationPage | My Life → My Identity (optional interests) | Flag-dependent; retain existing route and data |
| `/library` | LibraryPage | My Life → Library / My Story | Flag-dependent; retain existing route and data |
| `/zones/:zoneId` | ZoneDetailPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/zones` | ZonesPage | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/relationships` | RelationshipsPage | My Life → Review / life areas | Flag-dependent; retain existing route and data |
| `/challenges` | ChallengesPage | Explore | Flag-dependent; retain existing route and data |
| `/routines/templates/:templateId` | RoutineTemplateDetailPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/routines/:id` | RoutineDetailPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/routines` | RoutinesPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/meal-prep` | MealPrepPage | My Life → My Body/My World | Flag-dependent; retain existing route and data |
| `/shopping-list` | ShoppingListPage | My Life → My Body/My World | Flag-dependent; retain existing route and data |
| `/cook-session` | CookSessionPage | My Life → My Body/My World | Flag-dependent; retain existing route and data |
| `/finances` | FinancesPage | My Life → My World | Flag-dependent; retain existing route and data |
| `/feedback` | FeedbackPage | Settings / protected as applicable | Flag-dependent; retain existing route and data |
| `/weekly-checkin` | WeeklyCheckinPage | My Life → Review / life areas | Flag-dependent; retain existing route and data |
| `/journal` | JournalPage | My Life → Library / My Story | Flag-dependent; retain existing route and data |
| `/action-center` | ActionCenterPage | My Life → Review | Flag-dependent; retain existing route and data |
| `/settings` | SettingsPage | Settings / protected as applicable | Flag-dependent; retain existing route and data |
| `/app-tour` | AppTourPage | Settings / protected as applicable | Flag-dependent; retain existing route and data |
| `/tours-hub` | ToursHubPage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/plans` | PlansPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/plans/:planId` | PlanDetailPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/projects` | ProjectsPage | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/plan-builder` | Alias → /plans | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/elevation-plan` | ElevationPlanPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/plan-history` | Alias → /elevation-plan?tab=history | My Life → Master Life Plan / Plan or Library | Declared; guard/permissions still apply; retain existing route and data |
| `/weekly-review` | WeeklyReviewPage | My Life → Review / life areas | Flag-dependent; retain existing route and data |
| `/schedule-review/:draftId` | ScheduleReviewPage | Calendar / context on Home | Declared; guard/permissions still apply; retain existing route and data |
| `/tasks` | TasksPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/import` | ImportPage | My Life → Library / My Story | Flag-dependent; retain existing route and data |
| `/imports/new` | ImportsNewPage | My Life → Library / My Story | Declared; guard/permissions still apply; retain existing route and data |
| `/imports` | ImportsPage | My Life → Library / My Story | Declared; guard/permissions still apply; retain existing route and data |
| `/export/:planId` | ExportPage | My Life → Library / My Story | Declared; guard/permissions still apply; retain existing route and data |
| `/systems` | Alias → /life-blueprint | My Life → Master Life Plan map / Life areas | Declared; guard/permissions still apply; retain existing route and data |
| `/systems/training` | TrainingSystemPage | My Life → Plan / Becoming Me | Flag-dependent; retain existing route and data |
| `/systems/wake-up` | WakeUpSystemPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/systems/wind-down` | WindDownSystemPage | My Life → Master Life Plan / Plan or Library | Flag-dependent; retain existing route and data |
| `/blueprint` | BlueprintPage | My Life → Master Life Plan map / Life areas | Flag-dependent; retain existing route and data |
| `/expand-my-week` | ExpandMyWeekPage | Calendar / context on Home | Flag-dependent; retain existing route and data |
| `/dev/routes` | DevRoutesPage | Settings / protected as applicable | Protected/sensitive; retain existing access restrictions, do not expose by default; retain existing route and data |
| `/shared-attention` | SharedAttentionPage | Explore | Declared; guard/permissions still apply; retain existing route and data |
| `/privacy-terms` | PrivacyTermsPage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/support/report` | SupportReportPage | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |
| `/404` | NotFound404Page | Settings / protected as applicable | Declared; guard/permissions still apply; retain existing route and data |

**End of approved design architecture baseline.**
