# DWAI route review

Run `node scripts/audit-dwai-inventory.mjs` after changing App, the route registry or this review. The generator checks agreement and rejects missing classifications, duplicate paths and redirects without classified destinations.

The router declares 127 paths. 107 have their own entries, including guards, tools and shared components. 20 are redirects. A route entry is not an additional menu button or proof of access.

## Scope of evidence

Action, source, consent, recovery and return describe what to inspect and what should happen. The final column identifies the specific browser checks in `scripts/verify-dwai-handoff.mjs` and `scripts/verify-dwai-coach.mjs`. A dash means these journeys supply no runtime evidence for that row. Additional, separately scoped checks are in [mobile review](../DWAI_MOBILE_REVIEW.md). No real payment, live provider, production account, physical device or disability access certification is implied.

Month, Week, Day, Agenda and Events share /calendar. The saved event catalog and import tools have independent addresses. The disabled shared attention page still has a fallback. Runtime guards, parameter values and access policies apply even when a path exists.

| Path | Action to check | Source | Consent or boundary | Empty, failure or offline expectation | Return goal | Browser evidence this pass |
| --- | --- | --- | --- | --- | --- | --- |
| / | Resolve setup without discarding the intended destination | Session and device setup | Terms and explicit guest or account choice | No session → guest choice. Unknown session → retry before writes | Intended link or Home | First-use skip |
| /talk | Open a thread, clarify or stop. Review any action independently | Conversation history, local rules and optional provider | Choose support and send. Confirm attachments separately | Start fresh if empty. Expose local limits and keep drafts on failure | Previous thread or tool | Local budget discussion and stop |
| /login | Sign in or register. Review guest records separately | Account API | Account credentials or valid reset link | Explain invalid or expired login. Reconnect and retry | Previous safe link or login | Return to invitation after login |
| /reset-password | Choose a password for this reset link | Account API | Account credentials or valid reset link | Explain invalid or expired login. Reconnect and retry | Previous safe link or login | — |
| /account/delete | Export supported sections, cancel or confirm deletion | Account APIs and device cache | Signed-in owner, explicit download or two-step deletion | No session → sign in. Report missing sections. Never queue deletion | Settings, then login if deleted | Account gate, export, cancel, offline refusal and deletion |
| /voice-onboarding | Try an example, type or skip. Ask before recording | Session and device setup | Terms and explicit guest or account choice | No session → guest choice. Unknown session → retry before writes | Intended link or Home | Skip |
| /welcome-back | Resume setup or revisit preferences | Session and device setup | Terms and explicit guest or account choice | No session → guest choice. Unknown session → retry before writes | Intended link or Home | — |
| /role-map | Review roles and connect a goal or habit | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /community | Choose a board and review audience | Community API and group membership | Confirm visibility and audience before posting or joining | Show access limits or an empty group. Never send after cancellation | Board, group list or Home | — |
| /community/b/:slug | Open a discussion on this board | Community API and group membership | Confirm visibility and audience before posting or joining | Show access limits or an empty group. Never send after cancellation | Board, group list or Home | — |
| /community/p/:id | Inspect the thread and decide whether to reply | Community API and group membership | Confirm visibility and audience before posting or joining | Show access limits or an empty group. Never send after cancellation | Board, group list or Home | — |
| /my-level | Inspect a period of growth | Progress, assessment and activity records | Use only permitted history | Explain limited history. Missing records are not a score | Relevant activity or Home | — |
| /group-challenges | Inspect groups before joining | Community API and group membership | Confirm visibility and audience before posting or joining | Show access limits or an empty group. Never send after cancellation | Board, group list or Home | — |
| /group-challenges/:id | Review participation in the selected challenge | Community API and group membership | Confirm visibility and audience before posting or joining | Show access limits or an empty group. Never send after cancellation | Board, group list or Home | — |
| /paywall | Inspect subscription status and options or continue | Plan catalog and account billing status | Explicit selection. Paid confirmation is a separate external step | Unavailable status → no checkout. Reject unknown plans. Keep a way out | Source plan page or Home | — |
| /upgrade | Verify server status on return, ignoring unverified success text | Plan catalog and account billing status | Explicit selection. Paid confirmation is a separate external step | Unavailable status → no checkout. Reject unknown plans. Keep a way out | Source plan page or Home | Unconfigured server, alternate plan and free exit |
| /subscription | Compare options, stay free or review monthly | Plan catalog and account billing status | Explicit selection. Paid confirmation is a separate external step | Unavailable status → no checkout. Reject unknown plans. Keep a way out | Source plan page or Home | Lifetime disabled, monthly preview |
| /checkout | Check the chosen plan and back out safely | Plan catalog and account billing status | Explicit selection. Paid confirmation is a separate external step | Unavailable status → no checkout. Reject unknown plans. Keep a way out | Source plan page or Home | Unknown plan, offline, reconnect and Back |
| /onboarding | Create the initial life system | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /life-system/document | Read a snapshot and request a copy | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /life-system/pillar/:id | Review one pillar and its check-ins | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /life-system/project/:id | Inspect project commitments and tasks | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /switchboard/intake | Set the starting point for a change | Local assessment or intake | Choose answers and save deliberately | Offer a blank start and show when device storage is unavailable | Blueprint | — |
| /switch/:id | Practice a chosen change and check in | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /dimension/:id | Read dimension guidance and open its tools | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /my-life | Revisit development or review a week | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | — |
| /guidance | Pick learning, reflection or patterns | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /guidance/conversations | Reopen a saved learning thread | Conversation history, local rules and optional provider | Choose support and send. Confirm attachments separately | Start fresh if empty. Expose local limits and keep drafts on failure | Previous thread or tool | — |
| /tools | Find a tool and launch it | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /command-center | Switch the single rail between personal and Discovery, search or ask DW | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | Ask DW and search |
| /dimensions | Choose one of eight dimensions | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | — |
| /wellness/:area | Open the selected area, review a suggestion and act or adjust | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | Workouts only. Local inference, interruption, correction and manual set |
| /home/tools | Open the tools directory or requested check-in view | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /life-system-import | Review a life plan before bringing it into the app | User-selected files or text and import APIs | Review scope and destination before sending or applying | Empty selection → choose input. Handle invalid formats. Check status before retry | Imports, project or Calendar | — |
| /life-blueprint/dimensions | Revisit a dimension assessment | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /life-blueprint | Follow an outcome through pillars, goals and habits | Account life system, goals and assessments | Opt into self-assessment and decide what to keep | Start a draft with no baseline. Preserve prior results on errors | Blueprint or originating plan | — |
| /insights | Inspect evidence for patterns across areas | Progress, assessment and activity records | Use only permitted history | Explain limited history. Missing records are not a score | Relevant activity or Home | — |
| /wellness-preferences | Change the wellness guidance DW can use | Device preferences and account settings | Review scope before changes or connections | Keep defaults legible. Mark unsaved changes on failure | Settings or source | — |
| /values-rules-profile | Review values and personal constraints | Device preferences and account settings | Review scope before changes or connections | Keep defaults legible. Mark unsaved changes on failure | Settings or source | — |
| /dw-learns | Inspect what informs personalization | Device preferences and account settings | Review scope before changes or connections | Keep defaults legible. Mark unsaved changes on failure | Settings or source | — |
| /tracking | Review logs and choose an entry to add | Progress, assessment and activity records | Use only permitted history | Explain limited history. Missing records are not a score | Relevant activity or Home | — |
| /goals | Create a goal and inspect related habits | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /habits | Log a habit and inspect the date | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /accountability | Inspect commitments or unlink a partner | Commitment and partner API | Account required for links. Confirm who sees contact information | Retry on reconnect. Hide expired or wrong-recipient details. No delayed decisions | Accountability or Home | — |
| /accountability/settings | Choose reminder and support preferences | Commitment and partner API | Account required for links. Confirm who sees contact information | Retry on reconnect. Hide expired or wrong-recipient details. No delayed decisions | Accountability or Home | — |
| /accountability/accept-invite/:token | Review an invitation, defer, decline or accept once | Commitment and partner API | Account required for links. Confirm who sees contact information | Retry on reconnect. Hide expired or wrong-recipient details. No delayed decisions | Accountability or Home | Wrong account, decide later, decline, accept and replay |
| /profile/progress | Review progress and a recommendation | Progress, assessment and activity records | Use only permitted history | Explain limited history. Missing records are not a score | Relevant activity or Home | — |
| /admin/analytics | Review aggregate metrics within the permitted role | Restricted metrics API | Require administrative access | Deny unauthorized access. Do not invent zero activity | Previous screen | — |
| /mood-tracker | Log an observation and view its timeline | Private entries on device or account | Choose what to save or discuss | Blank reflection is valid. Keep drafts on save failure | Prior tool or review | — |
| /voice | Start, interrupt and end a voice exchange | Audio device and voice service | Intentional start and mic permission | Denied or unavailable → type. Release media on exit | Conversation or Home | Local typed help and return. Separate synthetic mic interruption, denial, spoken stop and exit |
| /day/start | Choose a focus and check the day | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | Return from voice |
| /calendar/manage | Review plan tools and open or dismiss CSV import | Owner events, device drafts or imported schedules | Select a date. Confirm edits, moves or imports | Show an empty date distinctly from fetch failure. Preserve unsaved edits | Same date and view or Calendar | Open and cancel import, Back |
| /calendar/schedule | Browse saved events in the older catalog, separate from Agenda | Owner events, device drafts or imported schedules | Select a date. Confirm edits, moves or imports | Show an empty date distinctly from fetch failure. Preserve unsaved edits | Same date and view or Calendar | — |
| /calendar | Select Month, Week, Day, Agenda or Events and inspect an event | Owner events, device drafts or imported schedules | Select a date. Confirm edits, moves or imports | Show an empty date distinctly from fetch failure. Preserve unsaved edits | Same date and view or Calendar | Same selected date in all five views |
| /daily-schedule | Inspect the daily schedule and its blocks | Owner events, device drafts or imported schedules | Select a date. Confirm edits, moves or imports | Show an empty date distinctly from fetch failure. Preserve unsaved edits | Same date and view or Calendar | — |
| /week-schedule | Open a day in the week | Owner events, device drafts or imported schedules | Select a date. Confirm edits, moves or imports | Show an empty date distinctly from fetch failure. Preserve unsaved edits | Same date and view or Calendar | — |
| /workout | Choose a named workout, start or resume it and check the result | Workout plan, practice history and optional camera | Start explicitly. Ask for camera and confirm the actual set | No plan → choose one. Low confidence → manual count. Support resume | Selected workout or Calendar | — |
| /my-plan | Navigate from a goal to the plan or Calendar | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | — |
| /workout/analytics | Compare recorded sessions over time | Progress, assessment and activity records | Use only permitted history | Explain limited history. Missing records are not a score | Relevant activity or Home | — |
| /health-data | Inspect measurement source and date | Manual measurements and authorized devices | Connect and revoke separately | Mark unconnected and stale readings. Offer manual options | Health or Physical | — |
| /wearable-manager | Review connection status and manage a device | Manual measurements and authorized devices | Connect and revoke separately | Mark unconnected and stale readings. Offer manual options | Health or Physical | — |
| /recovery | Choose recovery steps, adjust and save a routine | Workout plan, practice history and optional camera | Start explicitly. Ask for camera and confirm the actual set | No plan → choose one. Low confidence → manual count. Support resume | Selected workout or Calendar | — |
| /spiritual | Try a practice and optionally record a reflection | Practice library and saved sessions | Choose a practice and whether to save a reflection | Offer text if audio is unavailable. Preserve manual exit | Practice list or Spiritual | — |
| /cosmic-insights | Edit a chart and review consent | Optional birth information and chart API | Explain reflective use. Ask separately about personalization | No chart → voluntary setup. Identify unavailable results | Cosmic or previous tool | — |
| /cosmic | Choose a perspective and review personalization | Optional birth information and chart API | Explain reflective use. Ask separately about personalization | No chart → voluntary setup. Identify unavailable results | Cosmic or previous tool | — |
| /feed | Dismiss, replace or save an item and revisit it | Content catalog, saved resources and feed preferences | Choose interests, save or dismiss. Confirm external navigation | Offer general topics when new. Explain unavailable media | Same collection or source | — |
| /energy-transmutation | Choose a reflective exercise or save it | Practice library and saved sessions | Choose a practice and whether to save a reflection | Offer text if audio is unavailable. Preserve manual exit | Practice list or Spiritual | — |
| /library | Find and open a saved resource | Content catalog, saved resources and feed preferences | Choose interests, save or dismiss. Confirm external navigation | Offer general topics when new. Explain unavailable media | Same collection or source | — |
| /zones/:zoneId | Choose an activity within the selected area | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /zones | Select a wellness area | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /relationships | Review a relationship and plan a next step | Private contacts and relationship entries | Choose what to record. No automatic outreach | Add a first contact or retry without duplicates | People list or Home | — |
| /challenges | Choose a challenge and review progress | Community API and group membership | Confirm visibility and audience before posting or joining | Show access limits or an empty group. Never send after cancellation | Board, group list or Home | — |
| /routines/templates/:templateId | Preview template steps before adding | Routine definitions, local practice or account logs | Select steps and confirm actual progress | Offer a template if new. Preserve interrupted sessions | Routine list or Blueprint | — |
| /routines/:id | Edit a routine and work through its steps | Routine definitions, local practice or account logs | Select steps and confirm actual progress | Offer a template if new. Preserve interrupted sessions | Routine list or Blueprint | — |
| /routines | Choose or create a routine | Routine definitions, local practice or account logs | Select steps and confirm actual progress | Offer a template if new. Preserve interrupted sessions | Routine list or Blueprint | — |
| /meal-prep | Adjust meals and transfer ingredients to a shopping list | Meal plan, shopping records, device kitchen and optional assistant | Confirm ingredients, substitutions, list edits and logs | Offer manual entry when empty. Keep uncertain allergies visible. Reconcile retries | Meal, list or session | — |
| /shopping-list | Select the intended list and check off an item | Meal plan, shopping records, device kitchen and optional assistant | Confirm ingredients, substitutions, list edits and logs | Offer manual entry when empty. Keep uncertain allergies visible. Reconcile retries | Meal, list or session | — |
| /cook-session | Follow steps, pause a timer or return to the meal | Meal plan, shopping records, device kitchen and optional assistant | Confirm ingredients, substitutions, list edits and logs | Offer manual entry when empty. Keep uncertain allergies visible. Reconcile retries | Meal, list or session | — |
| /finances | Compare income, spending, budgets and goal balances | Manual records and optional linked account | Keep linking separate from entering amounts or drafting chat | Distinguish unconnected, stale and verified zero. Recover before edits | Financial overview or source | — |
| /feedback | Prepare feedback for review | App policy, user draft and support API | Choose what to include and whether to submit | Offer cancellation. No success without a receipt | Previous screen or Home | — |
| /weekly-checkin | Record a voluntary weekly check-in | Private entries on device or account | Choose what to save or discuss | Blank reflection is valid. Keep drafts on save failure | Prior tool or review | — |
| /journal | Write or revisit a private note | Private entries on device or account | Choose what to save or discuss | Blank reflection is valid. Keep drafts on save failure | Prior tool or review | — |
| /action-center | Inspect a proposed action before deciding | Device context and permitted account data | Choose a tool. Ask separately for media or new connections | Keep manual options visible. Mark stale summaries and pending actions | Origin, Home or last tool | — |
| /settings | Find a control, edit or revoke permissions | Device preferences and account settings | Review scope before changes or connections | Keep defaults legible. Mark unsaved changes on failure | Settings or source | — |
| /app-tour | Try a walkthrough and exit early | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /tours-hub | Select a walkthrough and revisit progress | App content and tour progress | Choose, skip or replay guidance | Show an example for first use. Preserve skip on reconnect | Tool or Home | — |
| /plans | Select a plan or create one | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /plans/:planId | Review or edit the requested plan | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /projects | Open a project and manage related work | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /elevation-plan | Inspect current steps or previously saved plans | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /weekly-review | Review actual outcomes and decide what carries over | Private entries on device or account | Choose what to save or discuss | Blank reflection is valid. Keep drafts on save failure | Prior tool or review | — |
| /schedule-review/:draftId | Adjust, accept or discard a draft schedule | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /tasks | Create, edit and complete a task | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /import | Pick a document and inspect extracted items | User-selected files or text and import APIs | Review scope and destination before sending or applying | Empty selection → choose input. Handle invalid formats. Check status before retry | Imports, project or Calendar | — |
| /imports/new | Choose a chat export to import | User-selected files or text and import APIs | Review scope and destination before sending or applying | Empty selection → choose input. Handle invalid formats. Check status before retry | Imports, project or Calendar | — |
| /imports | Review import results and associated projects | User-selected files or text and import APIs | Review scope and destination before sending or applying | Empty selection → choose input. Handle invalid formats. Check status before retry | Imports, project or Calendar | — |
| /export/:planId | Review and request a copy of the selected plan | Selected plan and device file handling | Ask before creating or sharing a copy | Check plan ID. Explain blocked download. Never claim delivery | Plans | — |
| /systems/training | Review the training system | Routine definitions, local practice or account logs | Select steps and confirm actual progress | Offer a template if new. Preserve interrupted sessions | Routine list or Blueprint | — |
| /systems/wake-up | Review a morning routine | Routine definitions, local practice or account logs | Select steps and confirm actual progress | Offer a template if new. Preserve interrupted sessions | Routine list or Blueprint | — |
| /systems/wind-down | Review an evening routine | Routine definitions, local practice or account logs | Select steps and confirm actual progress | Offer a template if new. Preserve interrupted sessions | Routine list or Blueprint | — |
| /blueprint | Review foundations and self-assess | Local assessment or intake | Choose answers and save deliberately | Offer a blank start and show when device storage is unavailable | Blueprint | — |
| /expand-my-week | Review a proposed week before adding events | Goals, tasks and plan records | Review commitments before saving or scheduling | Create a first entry. Retry reads and reconcile uncertain writes | Plan, list or Calendar | — |
| /dev/routes | Compare declared paths to registry entries | Static route contract and flags | Inspect metadata only | Flag missing destinations. Never issue sample account actions | Previous screen | — |
| /shared-attention | Use the unavailable-state links when sharing is disabled | Feature flag, then authorized media only | Disabled by default. No capture from following a link | When disabled offer chat or discovery | Talk or feed | — |
| /privacy-terms | Read terms and review consent | App policy, user draft and support API | Choose what to include and whether to submit | Offer cancellation. No success without a receipt | Previous screen or Home | — |
| /support/report | Review a support report and diagnostic scope | App policy, user draft and support API | Choose what to include and whether to submit | Offer cancellation. No success without a receipt | Previous screen or Home | — |
| /404 | Recover from a missing page | Local navigation | Choose an exit | Offer recovery for an unknown destination | Home or feedback | — |

## Compatibility links

Each link should replace the old address and inherit the destination’s data, consent, recovery and return rules. A redirect alone must never send a message, enable the camera or save anything. The older Month link carries its date, selected record and source view.

| From | Review destination | Browser evidence this pass |
| --- | --- | --- |
| /chat | /talk | — |
| /body-scan | /talk?bodyScan=1 | — |
| /today | /command-center | — |
| /welcome | /voice-onboarding | — |
| /enhanced-onboarding | /voice-onboarding | — |
| /life-system | /life-blueprint | — |
| /life-dashboard | /life-blueprint | — |
| /life-dimensions | /zones | — |
| /switchboard | /life-blueprint | — |
| /body | /habits | — |
| /home | /command-center | Home to Calendar search |
| /profile | /profile/progress | — |
| /life-blueprint-v2 | /life-blueprint/dimensions | — |
| /plan | /my-plan | — |
| /calendar/month | /calendar?view=month | Date retained |
| /astrology | /cosmic-insights | — |
| /browse | /feed | — |
| /plan-builder | /plans | — |
| /plan-history | /elevation-plan?tab=history | — |
| /systems | /life-blueprint | — |
