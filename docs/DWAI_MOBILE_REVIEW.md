# DW AI mobile review scope

Draft PR #327, following f80bb66e. The browser checks run against a production build served on loopback with fresh fictional profiles. This review is a development checkpoint. It carries no release or device sign-off.

## What each check covers

| Check | Evidence and boundaries |
| --- | --- |
| `scripts/verify-dwai-entry.mjs` · guest | Start as a guest, recover a failed chat and unsent draft, edit a routine, check the resulting task, create two calendar events and write a journal note. Register, explicitly copy one event, verify the account task and guest originals, search tools and settings, restore a failed setup draft, switch accounts and return. |
| `scripts/verify-dwai-entry.mjs` · layout | Compare the entry and tool routes with the prior build. Check registration at 320, 360, 375, 390, 414, 430 and 768 CSS pixels. Check tool headers at 320, 430 and 768. Request and complete the shopping tour. |
| `scripts/verify-dwai-entry.mjs` · tools | Handle an expired reset link, persist two different shopping lists, save a workout, return from analytics, reopen a recovery routine, advance a practice plan once, open its task, visit all four Master Life Plan views and return from the transformation draft. |
| `scripts/verify-dwai-day.mjs` | Register, skip setup, create a calendar workout, block an offline save, complete a task, adjust for a missed activity and low energy. All five calendar tabs stay on Calendar and support keyboard focus. Filtered Events restores the query and scroll. Follow the activity to chat, pause, move, resume at step two, check one outcome, draft a weekly reflection, return, and check quiet mode the next morning. |
| `scripts/verify-dwai-lake.mjs` | Switch the one rail between For you and Discover, replace a dismissed suggestion and open each dimension. Combine kitchen inventory under vegan and allergy constraints, cook, log, reload a timer, compare labels and inspect ingredient frequency. Exercise manual machine setup, sets, history, the budget calculator and explicit chat saving in a second browser. Drop the first successful meal and workout replies after commit, then reload and retry. |
| `scripts/verify-dwai-continuity.mjs` | Use guest setup and select a local kitchen copy during registration. Verify draft isolation on sign-out, Back from kitchen and machine questions, manual recovery after camera denial, help and tour navigation, and zero automatic chat, media or outcome posts during this scenario. Exercise 320, 360, 375, 390, 414, 430 and 768 CSS pixels with simulated insets and reduced height. |
| `scripts/verify-dwai-http.mjs` | Use two distinct authenticated accounts and a second session to verify owner checks, a rejected task save after an account change, repeated requests, group decisions, guided state, chat and calendar isolation, private approvals, quiet settings and nine support choices. |
| `tests/e2e/lake.pw.ts` | Simulated API responses for the positive media consent path and UI regression. The real local server intentionally disables image analysis. |

Run the browser scripts with a fresh isolated database per script. The guards require `DWAI_DISPOSABLE_DB=YES`, a local `DATABASE_URL` with the `dwai_test` role and a `dwai_` database, and `DWAI_HTTP_ORIGIN` on loopback. Use a compiled server with synthetic credentials only, chat local mode, provider endpoints blocked, email and prewarming disabled. The day check additionally shares `DWAI_DAY_CLOCK_FILE` with the server started via `node --require ./scripts/day-test-clock.cjs dist/index.cjs`. Set `DWAI_DAY_SCREEN_DIR` or `DWAI_LAKE_SCREEN_DIR` to a fresh output directory per run. Keep captures outside Git. The database and synthetic credentials are disposable.

## What stays on this device

The guest profile belongs to this browser. Anyone using the same browser can return to guest mode. Use a separate browser profile on a shared computer. Guest routines, tasks, journal entries and chat stay separate from signed-in records. Sign out on the same browser to recover them. Setup drafts and optional kitchen or workout copies rely on the current tab. Clearing site data can remove local records. Earlier device data without a verified owner stays in guest mode.

The guest calendar remains available through Calendar. The import dialog starts with no events selected, identifies the destination account and leaves the originals in guest mode. After the server confirms a copy the browser no longer offers that event. Grocery Builder uses a profile-specific device list. Account shopping lists are separate server records. The same distinction applies to the local budget draft and an explicitly saved account conversation.

## Checkpoint evidence

The TypeScript check, production build, HTTP walkthrough and all six local Chromium scenarios passed. The regression suite passed 1,208 tests across 129 files. One optional private fixture test was skipped. Server tests use mocked provider responses where required. The compiled browser checks use local chat mode with external providers unavailable. Run the three entry scenarios separately by setting `DWAI_REVIEW_PATH` to `guest`, `layout` or `tools` and running `node scripts/verify-dwai-entry.mjs`. Use the same local-only guards as the other browser checks.

## Remaining review, in user impact order

1. **Finish setup across devices.** Verify actual password reset delivery and redemption, voice setup, long-form onboarding extraction and interruption recovery with authorized services. Only the reset form, invalid link and local text recovery were exercised. Guest data has no automatic cross-device transfer.
2. **Finish deeper tool journeys.** Verify full recipe generation, video and document imports, workout customization and long-term analytics from real activity. The older check-in dashboard, feed and some dialogs still use earlier layouts. The main tool directory keeps the check-ins reachable. Local shopping lists and account lists do not merge automatically.
3. **Planning and personal growth.** Verify connected financial data, long-term goals and a full elevation-plan review. The custom practice test verifies the first transition in a three-step plan. The 90-day conversation opens as a draft. Private workbooks were left untouched.
4. **Broader exploration.** Follow the links beyond all eight dimension introductions, including Cosmic, spiritual practices, community, relationships and projects. Older scripts `verify-dwai-browser.mjs` and `verify-dwai-owner-ui.mjs` still expect the legacy bottom tabs. Reconcile their remaining scenarios before claiming broader route coverage.
5. **Device and service checks.** Test native safe areas, keyboard behavior, VoiceOver, motion and text sizing, audio interruptions, live camera coaching, connected services, real-time research, notifications and multi-day behavior in authorized environments. Current suggestions use built-in rules and partial records. Ingredient checks cannot certify safety or infer unlogged consumption.
