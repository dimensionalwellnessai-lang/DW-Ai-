# Private Life OS integration

The existing transformation, conversation, Today, transition, and notification paths share an owner-scoped Life OS profile. An explicitly approved import contains a 90-day dated curriculum, content consent rules, source provenance and an optional read-only calendar snapshot. No personal import data belongs in source control.

- Preview validates the entire package; applying an import uses an optimistic revision and content digest. Repeated identical imports do not duplicate progress. A completed lesson cannot be overwritten by an import. Existing unconfigured accounts retain the generic journey.
- Calendar dates select the planned lesson, not a presumed completion. An outcome is recorded only after an explicit user action. Chat teaches one question at a time, using the lesson's actual source, practice and assessment.
- Private reflections stay separate from explicitly approved public material. The user can revoke public material and request a draft grounded in approved experience; no publishing action is added.
- Today and transition guidance overlay source events. Imported events are not written to the local event store or duplicated as notifications. Automated changes require fresh source coverage; stale snapshots fail closed. Existing external reminders remain authoritative.
- Profiles are account-scoped, exportable, and removed through account deletion. The import UI requires user approval. Calendar free/busy queries require authorized selected calendars and complete provider results.

## Acceptance and remaining rollout gates

Local verification includes the seven-day lifecycle, database-backed import/outcome/privacy tests, synthetic provider responses and an opt-in private fixture outside source control. Run `npm run check`, the repository test suite with a disposable database, standalone transformation/transition tests, and the production build.

A snapshot is not a live integration. Before rollout, refresh it (48-hour freshness window), validate real consented Google calendar identities and free/busy behavior, test live delivery and recovery across offline/mobile sessions, and verify external task completion end-to-end. Do not infer completed work or claim proactive delivery from a local simulation. No provider purchase, deployment, or new recurring jobs are required for this implementation.

Product sequencing: consolidate the existing daily experience; verify authorized connectors and execution receipts; conduct real-world usability, privacy and reliability acceptance; then consider multi-user readiness, operations, and launch. Do not add feature surfaces solely to duplicate an existing workflow.
