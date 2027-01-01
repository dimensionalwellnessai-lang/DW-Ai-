# DW AI mobile review scope

Draft PR #327, following 4ecc65c8. The browser checks run against a production build served on loopback with fresh fictional profiles. This review is a development checkpoint. It carries no release or device sign-off.

## What each check covers

| Check | Evidence and boundaries |
| --- | --- |
| `scripts/verify-dwai-day.mjs` | Register, skip setup, create a calendar workout, block an offline save, complete a task, adjust for a missed activity and low energy. All five calendar tabs stay on Calendar and support keyboard focus. Filtered Events restores the query and scroll. Follow the activity to chat, pause, move, resume at step two, check one outcome, draft a weekly reflection, return, and check quiet mode the next morning. |
| `scripts/verify-dwai-lake.mjs` | Switch the one rail between For you and Discover, replace a dismissed suggestion and open each dimension. Combine kitchen inventory under vegan and allergy constraints, cook, log, reload a timer, compare labels and inspect ingredient frequency. Exercise manual machine setup, sets, history, the budget calculator and explicit chat saving in a second browser. Drop the first successful meal and workout replies after commit, then reload and retry. |
| `scripts/verify-dwai-continuity.mjs` | Use guest setup and select a local kitchen copy during registration. Verify draft isolation on sign-out, Back from kitchen and machine questions, manual recovery after camera denial, help and tour navigation, and zero automatic chat, media or outcome posts during this scenario. Exercise 320, 360, 375, 390, 414, 430 and 768 CSS pixels with simulated insets and reduced height. |
| `scripts/verify-dwai-http.mjs` | Use two distinct authenticated accounts and a second session to verify owner checks, repeated requests, group decisions, guided state, chat and calendar isolation, private approvals, quiet settings and nine support choices. |
| `tests/e2e/lake.pw.ts` | Simulated API responses for the positive media consent path and UI regression. The real local server intentionally disables image analysis. |

Run the browser scripts with a fresh isolated database per script. The guards require `DWAI_DISPOSABLE_DB=YES`, a local `DATABASE_URL` with the `dwai_test` role and a `dwai_` database, and `DWAI_HTTP_ORIGIN` on loopback. Use a compiled server with synthetic credentials only, chat local mode, provider endpoints blocked, email and prewarming disabled. The day check additionally shares `DWAI_DAY_CLOCK_FILE` with the server started via `node --require ./scripts/day-test-clock.cjs dist/index.cjs`. Set `DWAI_DAY_SCREEN_DIR` or `DWAI_LAKE_SCREEN_DIR` to a fresh output directory per run. Keep captures outside Git. The database and synthetic credentials are disposable.

## Remaining review, in user impact order

1. **First use and daily tools.** Registration, voice onboarding, app tour, settings, the full tool directory and feed still include older layouts. The new guided tour targets current controls. Long-form onboarding, setup recovery on another device, and local device-event import remain separate checks.
2. **Continuity outside the new tools.** Compare the older workout builder, analytics, meal prep, shopping list and health data screens with the Physical routes. Verify synchronization and navigation between them. The current kitchen and exercise drafts are device-local. Only an explicit selection during registration copies eligible guest work. No automatic guest chat migration.
3. **Planning and personal growth.** Check connected finance, journal, recovery, the full elevation-plan review and Becoming Me paths. The generic weekly reflection test covers recorded outcomes and a chat draft. It does not submit a specific elevation plan.
4. **Broader exploration.** Follow the links beyond all eight dimension introductions, including Cosmic, spiritual practices, community, relationships and projects. Older scripts `verify-dwai-browser.mjs` and `verify-dwai-owner-ui.mjs` still expect the legacy bottom tabs. Reconcile their remaining scenarios before claiming broader route coverage.
5. **Device and service checks.** Test native safe areas, keyboard behavior, VoiceOver, motion and text sizing, audio interruptions, live camera coaching, connected services, real-time research, notifications and multi-day behavior in authorized environments. Current suggestions use built-in rules and partial records. Ingredient checks cannot certify safety or infer unlogged consumption.
