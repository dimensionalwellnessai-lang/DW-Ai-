# DWAI mobile review · Draft #327

This checkpoint follows f66083b2. **Phone trial remains on hold.** The browser checks use fictional accounts, disposable PostgreSQL and loopback networking. A temporary iOS simulator ran an unsigned debug build with network restrictions and test instrumentation. No physical device, live provider, production data, public deployment or paid call was involved.

## Native findings and corrections

- The stock bundle served HTML with status 200 for an account request at `capacitor://localhost/api/auth/me`. That origin contains static files with no account server. The new fetch guard responds with JSON, status 503 and no-store caching. Only the bundled origin gets the local guest entry. The hosted web app still verifies identity. The local guest chooses whether to continue each launch.
- Matched the iOS project to the existing Capacitor dependencies and restored the App and Local Notifications plugins. The WebKit delegate restricts capture permission prompts to a visible, active local top frame. Backgrounding and audio interruptions stop capture and notify the web controls. WebKit manages the audio session.
- Xcode 26.3, iOS 26.2 SDK, generic Simulator Debug build, x86_64, signing disabled. A disposable simulated iPhone 16 on iOS 18.3.1 ran the revised native shell. A sandboxed test copy confirmed the 503, guest entry, lake Home and eye, Discover, dimensions, Physical, Workouts and the supported mini squat demo with angle, speed and timer controls. Both plugins were present. WebKit OfflineAudioContext rendered a synthetic 400 Hz signal at 48 kHz and a silent tail. The capture and speech interfaces existed. This checked neither microphone input nor speech quality. The simulator was removed. The original simulator PNGs did not survive transfer.
- Later device-mode labels, download consent and limb tracking changes received web build and automated checks. Repeat the native build with those assets before device review.
- MediaPipe Tasks Vision 0.10.32 and its WASM runtime were available. The pose_landmarker_lite.task model was absent on both machines. No model was downloaded. A reviewed local file can be supplied via `DWAI_POSE_MODEL_PATH` at build time for `/assets/dwai-pose-0.10.32/pose.task`. The web camera offers a separate download choice when needed. The bundled guest stays local. Generated joints exercise angle and rep logic only. Real frame inference remains open.

## Additional checks on this pass

| Check | Observed result |
| --- | --- |
| Camera and voice | Generated frames mirrored only on the front preview. Changing to a landscape viewport retained the rear stream. Page exit and an injected interruption event released tracks. Preview and retry made no Google model request or photo post. Opposite arms could not complete a single rep. The named voice dialog focused Close, then Tab reached optional context and Start. Context was off and no microphone opened on entry. This is browser accessibility evidence only. |
| Finance | A new goal had zero saved before a linked deposit. After reload Goals and Overview both showed $960 toward $6,500. Food spending was $48 of $325. Deleting the entries cleared the recorded amounts. The earlier two images were captured at different steps. |
| Privacy | Two test owners independently exercised community opt-in and removal with role sharing off. Stale-owner reads of conversations and two private export sections were refused. Local document upload and analysis returned 503 before parsing or analysis. Full export completeness and provider ingestion still need separate checks. |
| Notifications | A simulated plugin and clock covered 21:59, 22:00, 07:59 and 08:00 over two dates. Private details stayed out of alerts, quiet hours suppressed two out of four and rescheduling canceled previous entries. OS delivery remains open. |

## What passed locally

| Area | Evidence and limits |
| --- | --- |
| Build and regression | TypeScript, production build and 1,241 tests across 134 files passed. One optional private-data check was skipped. The client build warns about large chunks. Provider unit tests use doubles. |
| Conversations and AI | `verify-dwai-http.mjs` checked all nine private support choices, quiet and resume, a guided contextual question that retains the step, and recovery with a stale revision. Unit tests check chat routing, voice authorization, consent and the provider request format. These checks cannot assess generated answers. |
| Speech and dictation | `verify-dwai-media.mjs` checked real refusals from the local-only server, typing fallback, mic denial, retry, mute, duplicate transcript handling, disconnect and cleanup. Chromium exchanged local SDP offers and answers. Channel events, transcript text, recognition and tokens were simulated. MediaRecorder used synthetic audio. Dictation kept the draft, sent no chat and canceled on exit. |
| Camera and movement | The media journey used generated video frames for front/rear switching, single-lens fallback, retry, disconnect and page exit. The model was unavailable and the preview said so. No photo upload. An addressed discomfort command stopped the timer, mic commands and camera, with no extra set. Component tests use synthetic joint positions to check rep estimates, interrupted tracking, a second person, frozen video, restart and release. The local estimator supports curls and mini squats only. |
| Finances, Projects and Discovery | `verify-dwai-support.mjs` distinguished a missing balance from a recorded zero. It created, edited, reloaded and deleted manual income, expense, budget and savings goal records. A question stayed in an editable draft and a chosen savings action persisted in Master Life Plan. A project note survived changing tabs and reloading. Dismissing a suggestion replaced it. The replacement remained in Saved after reload. The original 20 resource destinations retain their order. Links were checked for HTTPS syntax only. |
| Planning and privacy | `verify-dwai-week.mjs` checked cancel, goal to weekly task, completion and one linked item on reload in review. A fictional Cosmic date was saved with guidance off. Turning guidance on and revoking it kept the chart. An invalid invitation offered retry and a way home. HTTP checks refused cross-account finance links, chart updates, stale export and deletion. Deleting a disposable owner ended its two sessions without deleting the other profile. |
| Development and recovery | `verify-dwai-day.mjs` followed registration, five Calendar views, adjustments, chat, resume, one workout, reflection and quiet the next morning. Becoming Me kept a chosen level and device-only notes after four missed days. Repeating the explicit completion advanced once. Examples are tailored to the first six lessons. The check does not cover the full 90 days. |
| Navigation and layout | `verify-dwai-browser.mjs` ran the lake, continuity and workout journeys. Home and Calendar were checked at 320, 360, 375, 390, 414, 430 and 768 CSS pixels with simulated insets, a short keyboard viewport, focus and Back. Entry checks exercised guest recovery, selective import, setup, tools, search, shopping and workout history. Workspace checks included contact edits, a private journal entry, opening a community board and cross-dimension steps. No post or external message was sent. |
| Real service worker | `verify-dwai-worker.mjs` ran with the compiled worker enabled. Only public shell assets and the lake were cached. API responses, an invitation path and a query URL were excluded. The offline deep link stayed on the requested route without revealing profile data. Reconnecting returned to the setup or login flow. |

The checks ran across successive local builds of this change set. The previous checkpoint below has the scenario details. Production acceptance is still open.

## Repeating a check privately

Use the repository dependencies and an empty disposable PostgreSQL database on loopback. The checks require database user `dwai_test`, a database named `dwai_…`, `DATABASE_URL`, and `DWAI_DISPOSABLE_DB=YES`. Apply the current schema with `npm run db:push` and the unique indexes from migration 0039 in that empty database. Build with `node --import tsx script/build.ts`. Run the compiled server on `DWAI_BIND_HOST=127.0.0.1` with a temporary session secret, `DWAI_CHAT_LOCAL_ONLY=1`, no provider credentials, audio prewarming off, and external traffic blocked. Set `DWAI_HTTP_ORIGIN` to the loopback server URL. Use a fresh database per journey. The day script also requires the disposable test clock, as in `scripts/verify-dwai-day.sh`.

Run each named check with Node from `scripts/`. Use the entry and workspace selectors described below. The Vitest suite uses mocked provider contracts with the chat router enabled and provider addresses pointed at an unused loopback port. Keep all private fixture options unset.

## Required live acceptance order

1. Approve an isolated HTTPS test backend and a native integration with verified session cookies, CSRF, logout and reconnect. Prove a real JSON response and owner separation first. Keep the local bundle isolated until then.
2. With separate provider authorization, test credentials and a spending limit, run fictional scripted conversations. Check each support mode, continuity after interruption, correction, consent and safe responses. Compare the text and spoken answer. Confirm stop and quiet prevent further output.
3. After separate device approval, use a test phone and consenting tester. Check permissions denied, revoked and granted, speaker and headset routing, interruption, background, lock, retry and capture indicators. Check screen reader navigation and dynamic text.
4. With the reviewed model, compare counted reps to a manual reference. Include both lenses, rotation, curls, supported mini squats, occlusion, a second person and discomfort. Check that uncertain input pauses counting, and only a confirmed set reaches history. Only test image reading with separately approved sample uploads. Record failures before deciding whether to invite a phone trial.

## What still prevents a phone trial

| Gate | Required evidence |
| --- | --- |
| AI and speech | Authorized live conversations across all support modes, answer quality, context boundaries and safety, natural speech, interruptions, accents, latency and recovery. No live provider or paid calls were made. |
| Device camera and audio | Confirm signed app permissions, lens selection, backgrounding, real microphone and playback, model availability and continuous coaching with consenting people. Check accuracy under varied lighting, angles, mobility and clothing. Visual ingredient and machine identification require separate review. |
| Accessibility and fit | Inspect remaining older routes and dialogs, text scaling, actual keyboards and insets, VoiceOver and TalkBack. Browser checks are selective. |
| Connected and long-term behavior | Connected financial, calendar and wearable sync, recovery mail, notifications, external resources, community sharing, media imports and sustained personalization need separate testing. No live bank, personal workbook, private recording or real messages were used. |
| Release decision | Independent comparison of the captures against the approved experience and a separate decision for live testing and device installation. The private sample is a restricted, read-only client with fictional data. |

---

## Earlier checkpoint · fbe9221a


Draft PR #327, following 05bbde2a. The browser checks run against a production build served on loopback with fresh fictional profiles. This review is a development checkpoint. It carries no release or device sign-off.

## What each check covers

| Check | Evidence and boundaries |
| --- | --- |
| `scripts/verify-dwai-workspaces.mjs` · activity | Preview the six steps in Morning Energy Boost. Record 25 seconds, close, resume through Physical, record 12 reps and finish. Lose the committed response and replay the same request. Verify one session through Physical, analytics, weekly review and the selected History record. Check recovery steps, cancel, edit and reload. Interrupt a manual tracker start, retry it and finish one further session. |
| `scripts/verify-dwai-workspaces.mjs` · deeper | Connect a Social task to Physical and complete it from the Master Life Plan. Use one learning task in Intellectual and Occupational, then add an Environmental step. Three tasks remain. Check failed Projects load, keyboard retry, creation and parking. Edit a contact, add a manual account, save a private reflection, open Cosmic readings, visit a board and reopen a learning goal. |
| `scripts/verify-dwai-workspaces.mjs` · wellness | Open 17 routes and check header widths at 320, 390, 430 and 768 CSS pixels. Check People tabs and New Goal contrast. Fail on unexpected API errors. A missing birth chart is expected for a new Cosmic profile. These are layout checks, not proof of every action. |
| `scripts/verify-dwai-entry.mjs` · guest | Start as a guest, recover a failed chat and unsent draft, edit a routine, check the resulting task, create two calendar events and write a journal note. Register, explicitly copy one event, verify the account task and guest originals, search tools and settings, restore a failed setup draft, switch accounts and return. |
| `scripts/verify-dwai-entry.mjs` · layout | Compare the entry and tool routes with the prior build. Check registration at 320, 360, 375, 390, 414, 430 and 768 CSS pixels. Check tool headers at 320, 430 and 768. Request and complete the shopping tour. |
| `scripts/verify-dwai-entry.mjs` · tools | Handle an expired reset link, persist two different shopping lists, save a workout, return from analytics, reopen a recovery routine, advance a practice plan once, open its task, visit all four Master Life Plan views and return from the transformation draft. |
| `scripts/verify-dwai-day.mjs` | Register, skip setup, create a calendar workout, block an offline save, complete a task, adjust for a missed activity and low energy. All five calendar tabs stay on Calendar and support keyboard focus. Filtered Events restores the query and scroll. Follow the activity to chat, pause, move, resume at step two, check one calendar outcome and one completed workout in analytics, draft a weekly reflection, return, and check quiet mode the next morning. |
| `scripts/verify-dwai-lake.mjs` | Switch the one rail between For you and Discover, replace a dismissed suggestion and open each dimension. Combine kitchen inventory under vegan and allergy constraints, cook, log, reload a timer, compare labels and inspect ingredient frequency. Exercise manual machine setup, sets, history, the budget calculator and explicit chat saving in a second browser. Drop the first successful meal and workout replies after commit, then reload and retry. |
| `scripts/verify-dwai-continuity.mjs` | Use guest setup and select a local kitchen copy during registration. Verify draft isolation on sign-out, Back from kitchen and machine questions, manual recovery after camera denial, help and tour navigation, and zero automatic chat, media or outcome posts during this scenario. Exercise 320, 360, 375, 390, 414, 430 and 768 CSS pixels with simulated insets and reduced height. |
| `scripts/verify-dwai-http.mjs` | Use two distinct authenticated accounts and a second session to verify project isolation, exclusion of unfinished sets from personal records, a rejected task save after an account change, repeated requests, group decisions, guided state, chat and calendar isolation, private approvals, quiet settings and nine support choices. |
| `tests/e2e/lake.pw.ts` | Simulated API responses for the positive media consent path and UI regression. The real local server intentionally disables image analysis. |

Run the browser scripts with a fresh isolated database per script. The guards require `DWAI_DISPOSABLE_DB=YES`, a local `DATABASE_URL` with the `dwai_test` role and a `dwai_` database, and `DWAI_HTTP_ORIGIN` on loopback. Use a compiled server with synthetic credentials only, chat local mode, provider endpoints blocked, email and prewarming disabled. The day check additionally shares `DWAI_DAY_CLOCK_FILE` with the server started via `node --require ./scripts/day-test-clock.cjs dist/index.cjs`. Set `DWAI_DAY_SCREEN_DIR` or `DWAI_LAKE_SCREEN_DIR` to a fresh output directory per run. Keep captures outside Git. The database and synthetic credentials are disposable.

## What stays on this device

The guest profile belongs to this browser. Anyone using the same browser can return to guest mode. Use a separate browser profile on a shared computer. Guest routines, tasks, journal entries and chat stay separate from signed-in records. Sign out on the same browser to recover them. Setup drafts and optional kitchen or workout copies rely on the current tab. Clearing site data can remove local records. Earlier device data without a verified owner stays in guest mode.

The guest calendar remains available through Calendar. The import dialog starts with no events selected, identifies the destination account and leaves the originals in guest mode. After the server confirms a copy the browser no longer offers that event. Grocery Builder uses a profile-specific device list. Account shopping lists are separate server records. The same distinction applies to the local budget draft and an explicitly saved account conversation.

Finance and spiritual preferences on this device use separate keys per account. Known recovery routines without instructions get the matching default steps. Saving edits preserves the edited version. The app does not infer a recovery need from the absence of a check-in.

## Which record changes

| User action | Record and limits |
| --- | --- |
| Save a step in a dimension | The signed-in task belongs to its owner. The second dimension and Life areas link to the same task. A calendar event is never created by saving a step. |
| Finish a guided workout | The explicit report writes the workout and logged sets in the same database transaction. Calendar reports use the occurrence identity. Library reports use a session identity. Repeating a confirmed report does not add a second entry. |
| Correct a calendar report | The database test checks that changing completed to partial removes it from finished totals and returning to completed uses the same workout ID. |
| Read workout time | Guided time counts the seconds explicitly logged. Untimed reps, pauses and the advertised duration have no inferred time. Other trackers can supply their recorded duration. A missing demonstration leaves manual instructions. |
| Save a guest item | Device-local routines, shopping and guest activity remain separate from account items. Copying a calendar event requires a selection. |

## Checkpoint evidence

TypeScript, production build, the two-account HTTP walkthrough and the nine compiled Chromium journeys above passed in this review. See the current results above for regression totals. Test runs used fictional accounts and disposable databases. Provider-dependent unit tests used mocks. The compiled client used a local server with provider calls disabled. The build still warns about large client chunks.

For the entry checks, set `DWAI_REVIEW_PATH` to `guest`, `layout` or `tools` and run `node scripts/verify-dwai-entry.mjs`. For the workspace checks set it to `activity`, `deeper` or `wellness` and run `node scripts/verify-dwai-workspaces.mjs`. Run the scenarios separately with the local guards above. The layout and action paths were exercised over successive builds. The activity and calendar journeys were rerun after the final time-display change.

`verify-dwai-browser.mjs` runs the lake, continuity and activity scripts for the current shell. `node --import tsx scripts/verify-dwai-owner-ui.mjs` checks the local compiled assets with a simulated offline account, reconnect, both rail views and return from eight dimensions. The original five-tab scenarios are preserved behind `DWAI_LEGACY_NAV_FIXTURE=1` for the matching old bundle. Historical private input and pose fixtures are not silently used by the new browser path.

## Earlier checkpoint gaps at that time

1. **Native and accessibility review.** Physical devices, VoiceOver, other assistive technologies, keyboard and inset behavior, larger type, notifications after days away and background interruption recovery need device testing. Browser checks cover selected focus, sizing and contrast cases.
2. **Connected features.** Password delivery, long-form voice onboarding, natural audio, camera coaching, external search, connected finance, calendar and wearable providers need authorized service tests. No real camera frames, private workbook, banking data or production services were used. Curated suggestions and manual labels cannot certify allergen safety.
3. **Long-term behavior.** Continue through a full development cycle, plan revisions, repeated workouts over longer periods, recipe generation and media imports. The tests cover an actual practice transition and task plus a drafted long-term conversation. They cannot establish multi-month progress or learning quality.
4. **Route coverage.** Follow deeper community and project workflows, financial transactions and reconnect cases, chart setup, feed personalization, check-ins, older dialogs, archived import and service-worker cases. The project retry and unavailable provider states are examples. The layout survey does not cover every legacy route or every failure mode.
5. **Independent review.** Check the compiled captures and remaining journeys before inviting a phone trial. No physical installation or release is included.
