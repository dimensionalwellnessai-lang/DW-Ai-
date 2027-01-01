// Acceptance requirements by route. A route appearing here does not constitute a pass.
// Keep the baseline separate from the short list with observed browser evidence.
const rows = new Map();
function review(source, consent, recovery, back, actions) {
  for (const [path, action] of Object.entries(actions)) {
    if (rows.has(path)) throw new Error("Duplicate route review: " + path);
    rows.set(path, { action, source, consent, recovery, back });
  }
}
review(
  "Session and device setup",
  "Terms and explicit guest or account choice",
  "No session → guest choice. Unknown session → retry before writes",
  "Intended link or Home",
  {
    "/": "Resolve setup without discarding the intended destination",
    "/voice-onboarding": "Try an example, type or skip. Ask before recording",
    "/welcome-back": "Resume setup or revisit preferences",
  }
);
review(
  "Account API",
  "Account credentials or valid reset link",
  "Explain invalid or expired login. Reconnect and retry",
  "Previous safe link or login",
  {
    "/login": "Sign in or register. Review guest records separately",
    "/reset-password": "Choose a password for this reset link",
  }
);
review(
  "Account APIs and device cache",
  "Signed-in owner, explicit download or two-step deletion",
  "No session → sign in. Report missing sections. Never queue deletion",
  "Settings, then login if deleted",
  {
    "/account/delete": "Export supported sections, cancel or confirm deletion",
  }
);
review(
  "Device preferences and account settings",
  "Review scope before changes or connections",
  "Keep defaults legible. Mark unsaved changes on failure",
  "Settings or source",
  {
    "/settings": "Find a control, edit or revoke permissions",
    "/wellness-preferences": "Change the wellness guidance DW can use",
    "/values-rules-profile": "Review values and personal constraints",
    "/dw-learns": "Inspect what informs personalization",
  }
);
review(
  "App content and tour progress",
  "Choose, skip or replay guidance",
  "Show an example for first use. Preserve skip on reconnect",
  "Tool or Home",
  {
    "/tools": "Find a tool and launch it",
    "/home/tools": "Open the tools directory or requested check-in view",
    "/app-tour": "Try a walkthrough and exit early",
    "/tours-hub": "Select a walkthrough and revisit progress",
    "/guidance": "Pick learning, reflection or patterns",
    "/zones": "Select a wellness area",
    "/zones/:zoneId": "Choose an activity within the selected area",
    "/dimension/:id": "Read dimension guidance and open its tools",
  }
);
review(
  "Device context and permitted account data",
  "Choose a tool. Ask separately for media or new connections",
  "Keep manual options visible. Mark stale summaries and pending actions",
  "Origin, Home or last tool",
  {
    "/command-center": "Switch the single rail between personal and Discovery, search or ask DW",
    "/dimensions": "Choose one of eight dimensions",
    "/wellness/:area": "Open the selected area, review a suggestion and act or adjust",
    "/my-life": "Revisit development or review a week",
    "/my-plan": "Navigate from a goal to the plan or Calendar",
    "/day/start": "Choose a focus and check the day",
    "/action-center": "Inspect a proposed action before deciding",
  }
);
review(
  "Conversation history, local rules and optional provider",
  "Choose support and send. Confirm attachments separately",
  "Start fresh if empty. Expose local limits and keep drafts on failure",
  "Previous thread or tool",
  {
    "/talk": "Open a thread, clarify or stop. Review any action independently",
    "/guidance/conversations": "Reopen a saved learning thread",
  }
);
review(
  "Audio device and voice service",
  "Intentional start and mic permission",
  "Denied or unavailable → type. Release media on exit",
  "Conversation or Home",
  {
    "/voice": "Start, interrupt and end a voice exchange",
  }
);
review(
  "Account life system, goals and assessments",
  "Opt into self-assessment and decide what to keep",
  "Start a draft with no baseline. Preserve prior results on errors",
  "Blueprint or originating plan",
  {
    "/onboarding": "Create the initial life system",
    "/role-map": "Review roles and connect a goal or habit",
    "/life-system/document": "Read a snapshot and request a copy",
    "/life-system/pillar/:id": "Review one pillar and its check-ins",
    "/life-system/project/:id": "Inspect project commitments and tasks",
    "/life-blueprint/dimensions": "Revisit a dimension assessment",
    "/life-blueprint": "Follow an outcome through pillars, goals and habits",
    "/switch/:id": "Practice a chosen change and check in",
  }
);
review(
  "Local assessment or intake",
  "Choose answers and save deliberately",
  "Offer a blank start and show when device storage is unavailable",
  "Blueprint",
  {
    "/switchboard/intake": "Set the starting point for a change",
    "/blueprint": "Review foundations and self-assess",
  }
);
review(
  "Progress, assessment and activity records",
  "Use only permitted history",
  "Explain limited history. Missing records are not a score",
  "Relevant activity or Home",
  {
    "/my-level": "Inspect a period of growth",
    "/profile/progress": "Review progress and a recommendation",
    "/insights": "Inspect evidence for patterns across areas",
    "/tracking": "Review logs and choose an entry to add",
    "/workout/analytics": "Compare recorded sessions over time",
  }
);
review(
  "Private entries on device or account",
  "Choose what to save or discuss",
  "Blank reflection is valid. Keep drafts on save failure",
  "Prior tool or review",
  {
    "/journal": "Write or revisit a private note",
    "/mood-tracker": "Log an observation and view its timeline",
    "/weekly-checkin": "Record a voluntary weekly check-in",
    "/weekly-review": "Review actual outcomes and decide what carries over",
  }
);
review(
  "Goals, tasks and plan records",
  "Review commitments before saving or scheduling",
  "Create a first entry. Retry reads and reconcile uncertain writes",
  "Plan, list or Calendar",
  {
    "/goals": "Create a goal and inspect related habits",
    "/habits": "Log a habit and inspect the date",
    "/tasks": "Create, edit and complete a task",
    "/projects": "Open a project and manage related work",
    "/plans": "Select a plan or create one",
    "/plans/:planId": "Review or edit the requested plan",
    "/elevation-plan": "Inspect current steps or previously saved plans",
    "/expand-my-week": "Review a proposed week before adding events",
    "/schedule-review/:draftId": "Adjust, accept or discard a draft schedule",
  }
);
review(
  "Owner events, device drafts or imported schedules",
  "Select a date. Confirm edits, moves or imports",
  "Show an empty date distinctly from fetch failure. Preserve unsaved edits",
  "Same date and view or Calendar",
  {
    "/calendar": "Select Month, Week, Day, Agenda or Events and inspect an event",
    "/calendar/manage": "Review plan tools and open or dismiss CSV import",
    "/calendar/schedule": "Browse saved events in the older catalog, separate from Agenda",
    "/daily-schedule": "Inspect the daily schedule and its blocks",
    "/week-schedule": "Open a day in the week",
  }
);
review(
  "Routine definitions, local practice or account logs",
  "Select steps and confirm actual progress",
  "Offer a template if new. Preserve interrupted sessions",
  "Routine list or Blueprint",
  {
    "/routines": "Choose or create a routine",
    "/routines/:id": "Edit a routine and work through its steps",
    "/routines/templates/:templateId": "Preview template steps before adding",
    "/systems/training": "Review the training system",
    "/systems/wake-up": "Review a morning routine",
    "/systems/wind-down": "Review an evening routine",
  }
);
review(
  "Workout plan, practice history and optional camera",
  "Start explicitly. Ask for camera and confirm the actual set",
  "No plan → choose one. Low confidence → manual count. Support resume",
  "Selected workout or Calendar",
  {
    "/workout": "Choose a named workout, start or resume it and check the result",
    "/recovery": "Choose recovery steps, adjust and save a routine",
  }
);
review(
  "Manual measurements and authorized devices",
  "Connect and revoke separately",
  "Mark unconnected and stale readings. Offer manual options",
  "Health or Physical",
  {
    "/health-data": "Inspect measurement source and date",
    "/wearable-manager": "Review connection status and manage a device",
  }
);
review(
  "Meal plan, shopping records, device kitchen and optional assistant",
  "Confirm ingredients, substitutions, list edits and logs",
  "Offer manual entry when empty. Keep uncertain allergies visible. Reconcile retries",
  "Meal, list or session",
  {
    "/meal-prep": "Adjust meals and transfer ingredients to a shopping list",
    "/shopping-list": "Select the intended list and check off an item",
    "/cook-session": "Follow steps, pause a timer or return to the meal",
  }
);
review(
  "Manual records and optional linked account",
  "Keep linking separate from entering amounts or drafting chat",
  "Distinguish unconnected, stale and verified zero. Recover before edits",
  "Financial overview or source",
  {
    "/finances": "Compare income, spending, budgets and goal balances",
  }
);
review(
  "Private contacts and relationship entries",
  "Choose what to record. No automatic outreach",
  "Add a first contact or retry without duplicates",
  "People list or Home",
  {
    "/relationships": "Review a relationship and plan a next step",
  }
);
review(
  "Community API and group membership",
  "Confirm visibility and audience before posting or joining",
  "Show access limits or an empty group. Never send after cancellation",
  "Board, group list or Home",
  {
    "/community": "Choose a board and review audience",
    "/community/b/:slug": "Open a discussion on this board",
    "/community/p/:id": "Inspect the thread and decide whether to reply",
    "/group-challenges": "Inspect groups before joining",
    "/group-challenges/:id": "Review participation in the selected challenge",
    "/challenges": "Choose a challenge and review progress",
  }
);
review(
  "Commitment and partner API",
  "Account required for links. Confirm who sees contact information",
  "Retry on reconnect. Hide expired or wrong-recipient details. No delayed decisions",
  "Accountability or Home",
  {
    "/accountability": "Inspect commitments or unlink a partner",
    "/accountability/settings": "Choose reminder and support preferences",
    "/accountability/accept-invite/:token": "Review an invitation, defer, decline or accept once",
  }
);
review(
  "Practice library and saved sessions",
  "Choose a practice and whether to save a reflection",
  "Offer text if audio is unavailable. Preserve manual exit",
  "Practice list or Spiritual",
  {
    "/spiritual": "Try a practice and optionally record a reflection",
    "/energy-transmutation": "Choose a reflective exercise or save it",
  }
);
review(
  "Optional birth information and chart API",
  "Explain reflective use. Ask separately about personalization",
  "No chart → voluntary setup. Identify unavailable results",
  "Cosmic or previous tool",
  {
    "/cosmic": "Choose a perspective and review personalization",
    "/cosmic-insights": "Edit a chart and review consent",
  }
);
review(
  "Content catalog, saved resources and feed preferences",
  "Choose interests, save or dismiss. Confirm external navigation",
  "Offer general topics when new. Explain unavailable media",
  "Same collection or source",
  {
    "/feed": "Dismiss, replace or save an item and revisit it",
    "/library": "Find and open a saved resource",
  }
);
review(
  "User-selected files or text and import APIs",
  "Review scope and destination before sending or applying",
  "Empty selection → choose input. Handle invalid formats. Check status before retry",
  "Imports, project or Calendar",
  {
    "/life-system-import": "Review a life plan before bringing it into the app",
    "/import": "Pick a document and inspect extracted items",
    "/imports/new": "Choose a chat export to import",
    "/imports": "Review import results and associated projects",
  }
);
review(
  "Selected plan and device file handling",
  "Ask before creating or sharing a copy",
  "Check plan ID. Explain blocked download. Never claim delivery",
  "Plans",
  {
    "/export/:planId": "Review and request a copy of the selected plan",
  }
);
review(
  "Plan catalog and account billing status",
  "Explicit selection. Paid confirmation is a separate external step",
  "Unavailable status → no checkout. Reject unknown plans. Keep a way out",
  "Source plan page or Home",
  {
    "/subscription": "Compare options, stay free or review monthly",
    "/checkout": "Check the chosen plan and back out safely",
    "/paywall": "Inspect subscription status and options or continue",
    "/upgrade": "Verify server status on return, ignoring unverified success text",
  }
);
review(
  "App policy, user draft and support API",
  "Choose what to include and whether to submit",
  "Offer cancellation. No success without a receipt",
  "Previous screen or Home",
  {
    "/privacy-terms": "Read terms and review consent",
    "/feedback": "Prepare feedback for review",
    "/support/report": "Review a support report and diagnostic scope",
  }
);
review(
  "Restricted metrics API",
  "Require administrative access",
  "Deny unauthorized access. Do not invent zero activity",
  "Previous screen",
  {
    "/admin/analytics": "Review aggregate metrics within the permitted role",
  }
);
review(
  "Static route contract and flags",
  "Inspect metadata only",
  "Flag missing destinations. Never issue sample account actions",
  "Previous screen",
  {
    "/dev/routes": "Compare declared paths to registry entries",
  }
);
review(
  "Feature flag, then authorized media only",
  "Disabled by default. No capture from following a link",
  "When disabled offer chat or discovery",
  "Talk or feed",
  {
    "/shared-attention": "Use the unavailable-state links when sharing is disabled",
  }
);
review(
  "Local navigation",
  "Choose an exit",
  "Offer recovery for an unknown destination",
  "Home or feedback",
  {
    "/404": "Recover from a missing page",
  }
);

const observed = {
  "/": "First-use skip",
  "/voice-onboarding": "Skip",
  "/login": "Return to invitation after login",
  "/account/delete": "Account gate, export, cancel, offline refusal and deletion",
  "/accountability/accept-invite/:token": "Wrong account, decide later, decline, accept and replay",
  "/command-center": "Ask DW and search",
  "/talk": "Local budget discussion and stop",
  "/voice":
    "Local typed help and return. Separate synthetic mic interruption, denial, spoken stop and exit",
  "/day/start": "Return from voice",
  "/wellness/:area": "Workouts only. Local inference, interruption, correction and manual set",
  "/calendar": "Same selected date in all five views",
  "/calendar/manage": "Open and cancel import, Back",
  "/calendar/month": "Date retained",
  "/home": "Home to Calendar search",
  "/subscription": "Lifetime disabled, monthly preview",
  "/checkout": "Unknown plan, offline, reconnect and Back",
  "/upgrade": "Unconfigured server, alternate plan and free exit",
};

export function routeReview(router, registry, table) {
  const declared = new Set(router.map((r) => r.path));
  const registered = new Set(registry.map((r) => r.path));
  if (
    declared.size !== router.length ||
    registered.size !== registry.length ||
    declared.size !== registered.size ||
    [...declared].some((p) => !registered.has(p))
  ) {
    throw new Error(
      "Resolve duplicate paths or router/registry drift before publishing the report"
    );
  }
  const aliases = new Map();
  const actions = [];
  for (const { path, sur } of router) {
    if (sur.startsWith("Redirect → ")) {
      const to = sur.slice("Redirect → ".length);
      const target = to === "legacyCalendarMonthHref(search)" ? "/calendar?view=month" : to;
      if (!rows.has(target.split("?")[0]) || rows.has(path))
        throw new Error("Check redirect " + path);
      aliases.set(path, target);
    } else {
      const detail = rows.get(path);
      if (!detail) throw new Error("Classify " + path);
      const { action, source, consent, recovery, back } = detail;
      actions.push([path, action, source, consent, recovery, back, observed[path] ?? "—"]);
    }
  }
  if (actions.length !== rows.size || Object.keys(observed).some((p) => !declared.has(p)))
    throw new Error("Retire stale route notes");
  return [
    "# DWAI route review",
    "",
    "Run `node scripts/audit-dwai-inventory.mjs` after changing App, the route registry or this review. The generator checks agreement and rejects missing classifications, duplicate paths and redirects without classified destinations.",
    "",
    `The router declares ${declared.size} paths. ${actions.length} have their own entries, including guards, tools and shared components. ${aliases.size} are redirects. A route entry is not an additional menu button or proof of access.`,
    "",
    "## Scope of evidence",
    "",
    "Action, source, consent, recovery and return describe what to inspect and what should happen. The final column identifies the specific browser checks in `scripts/verify-dwai-handoff.mjs` and `scripts/verify-dwai-coach.mjs`. A dash means these journeys supply no runtime evidence for that row. Additional, separately scoped checks are in [mobile review](../DWAI_MOBILE_REVIEW.md). No real payment, live provider, production account, physical device or disability access certification is implied.",
    "",
    "Month, Week, Day, Agenda and Events share /calendar. The saved event catalog and import tools have independent addresses. The disabled shared attention page still has a fallback. Runtime guards, parameter values and access policies apply even when a path exists.",
    "",
    table(
      [
        "Path",
        "Action to check",
        "Source",
        "Consent or boundary",
        "Empty, failure or offline expectation",
        "Return goal",
        "Browser evidence this pass",
      ],
      actions
    ),
    "",
    "## Compatibility links",
    "",
    "Each link should replace the old address and inherit the destination’s data, consent, recovery and return rules. A redirect alone must never send a message, enable the camera or save anything. The older Month link carries its date, selected record and source view.",
    "",
    table(
      ["From", "Review destination", "Browser evidence this pass"],
      [...aliases].map(([path, target]) => [path, target, observed[path] ?? "—"])
    ),
    "",
  ].join("\n");
}
