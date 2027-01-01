# DW AI mobile review scope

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

TypeScript, production build, the two-account HTTP walkthrough and the nine compiled Chromium journeys above passed in this review. The regression suite passed 1,210 tests across 129 files. One optional private fixture test was skipped. Test runs used fictional accounts and disposable databases. Provider-dependent unit tests used mocks. The compiled client used a local server with provider calls disabled. The build still warns about large client chunks.

For the entry checks, set `DWAI_REVIEW_PATH` to `guest`, `layout` or `tools` and run `node scripts/verify-dwai-entry.mjs`. For the workspace checks set it to `activity`, `deeper` or `wellness` and run `node scripts/verify-dwai-workspaces.mjs`. Run the scenarios separately with the local guards above. The layout and action paths were exercised over successive builds. The activity and calendar journeys were rerun after the final time-display change.

`verify-dwai-browser.mjs` runs the lake, continuity and activity scripts for the current shell. `node --import tsx scripts/verify-dwai-owner-ui.mjs` checks the local compiled assets with a simulated offline account, reconnect, both rail views and return from eight dimensions. The original five-tab scenarios are preserved behind `DWAI_LEGACY_NAV_FIXTURE=1` for the matching old bundle. Historical private input and pose fixtures are not silently used by the new browser path.

## Remaining gates

1. **Native and accessibility review.** Physical devices, VoiceOver, other assistive technologies, keyboard and inset behavior, larger type, notifications after days away and background interruption recovery need device testing. Browser checks cover selected focus, sizing and contrast cases.
2. **Connected features.** Password delivery, long-form voice onboarding, natural audio, camera coaching, external search, connected finance, calendar and wearable providers need authorized service tests. No real camera frames, private workbook, banking data or production services were used. Curated suggestions and manual labels cannot certify allergen safety.
3. **Long-term behavior.** Continue through a full development cycle, plan revisions, repeated workouts over longer periods, recipe generation and media imports. The tests cover an actual practice transition and task plus a drafted long-term conversation. They cannot establish multi-month progress or learning quality.
4. **Route coverage.** Follow deeper community and project workflows, financial transactions and reconnect cases, chart setup, feed personalization, check-ins, older dialogs, archived import and service-worker cases. The project retry and unavailable provider states are examples. The layout survey does not cover every legacy route or every failure mode.
5. **Independent review.** Check the compiled captures and remaining journeys before inviting a phone trial. No deployment, install or release is included.
