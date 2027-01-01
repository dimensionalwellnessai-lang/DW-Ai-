# DWAI central knowledge and operational health

## One Life OS, not a second copy of it

Knowledge projects the existing saved direction, goals, projects, tasks,
habits, schedule, imported lessons and assignment briefs. Explicit source
relationships reference existing record IDs; they never create duplicate
tasks, alter progress, or infer completion. Private reflections, journals and
chat transcripts remain in their original private views. The dashboard's
Knowledge and System health shortcuts open focused views without invoking an
AI model. Search is a bounded keyword projection, not a universal semantic
index, internet search or automatic disclosure to a language model.

- `find in my life: <query>` reads current saved records.
- `knowledge status` / `system health` reads saved operational evidence.
- `prepare knowledge brief: <query>` proposes a private DW-local assignment;
  its existing approval, execution and receipt lifecycle applies.
- External records are registered one exact selected record at a time, with a
  separate explicit choice to allow periodic readback. Source metadata,
  hashes, captured timestamps, selected original links and ten changed
  versions are retained. Duplicate registrations reuse the same source.
- Stale/unverified external snapshots are not ordinary search results. An
  explicit historical query includes clearly marked copies. Identical reads
  do not create a new historical version. Manual snapshots are labeled saved
  rather than live external evidence. Removing a source removes its snapshots
  and relationships; prior private approved assignment receipts are retained.

## Read-only connections

Disabled by default. Selected Google Drive Docs/text/CSV/JSON content, inline
plain-text Gmail threads (limited fallback snippets), and GitHub issues/PR
descriptions or exact text files are implemented. No broad inbox/Drive scan,
attachments, spreadsheets conversion, social-platform writes, calendar
replacement, or arbitrary URLs. The pre-existing calendar integration is
unchanged. Other services, iCloud, financial systems, images, binary files and
media can be represented by deliberately approved manual text snapshots only.

Configure these only in an explicitly authorized release environment:

- `DW_KNOWLEDGE_ENABLED=true` and `DW_KNOWLEDGE_ZERO_COST=true` (the operator
  must attest that the selected provider access incurs no new charges).
- `DW_KNOWLEDGE_KEY`: a securely generated 32-byte hex encryption key; back
  up securely and never commit it. Rotating it requires an authorized
  credential migration or reconnection.
- Existing Google OAuth client ID/secret and `DW_PUBLIC_ORIGIN`; register the
  exact redirect URI used by the knowledge route, separately from calendar
  scopes. Grant only the stated read-only scopes; Drive/Gmail scopes can be
  broader than the application-enforced selected-record restriction.
- GitHub: owner supplies a read-only, least-privilege fine-grained token in the
  private connection screen. The app enforces GET-only access but does not
  attest the token's underlying permissions.

The app encrypts stored credentials with owner/provider-bound authenticated
encryption and uses generation and lease checks before accepting a read.
Disconnect is local; an already in-flight GET may finish but cannot be stored
after revocation. Revoke the credential at the provider to invalidate external
access. On reconnect, re-authorize background refresh for each selected source.
No private credential or response body is written to API logs.

## Continuous operation and health

Existing opted-in headquarters check-ins process at most two due selected
sources per user/tick; successful reads are due again after six hours;
failed reads back off with bounded retries. A 24-hour freshness limit,
leased requests, reconnect generation, unchanged content checks and exact
revision guards prevent stale or duplicate writes. The server must actually
be running and HQ enabled. The existing daily portfolio review and proactive
briefing include source health. Health reports saved check-in timestamps,
notification-provider receipts (not device proof), calendar evidence,
assignment states, expired leases and source verification. The manually
authorized external-worker check verifies only the existing signed,
owner-scoped zero-credit gateway connection for one operation. It is not a
vendor deliverable and never dispatches one.

Actual Perplexity, Gemini, Copilot and Google Workspace worker execution depends
on an independently authorized, configured gateway service with authentic
vendor output and readback. Missing service configuration fails closed.
Selected-source connector logic and gateway verification have deterministic
mock and database coverage, not live provider credentials or device acceptance.

## Maintenance and release gates (no automatic deployment)

Before every authorized release:

1. Reconcile the existing branch and preserve the master plan and approval
   gates. Review source schema migrations and backups; replay the new migration
   twice on an isolated disposable database.
2. Run typecheck, full Vitest including database integration tests against
   `DWAI_CYCLE_TEST_DB_URL`, standalone transformation/transition tests and
   production build. Use synthetic or approved local private fixtures, never
   production credentials/data in test artifacts. Do not enable vendor spend.
3. Exercise dashboard shortcuts, exact source registration and changed/unchanged
   content, stale refresh, owner boundaries, disconnect during sync, seven-day
   absence, approved knowledge brief and a blocked worker. Review the health
   view with authorization and credentials removed.
4. Only with explicit release authorization, configure least-privilege
   connections and independently verify actual provider records, device receipt,
   and an authorized worker deliverable. Keep backups and a rollback plan.
5. Review actual status and outstanding gaps. Do not silently auto-update
   deployed code, dependencies, permissions, integrations or spend limits.

This branch adds source and operational continuity, not a self-updating
production application or proof of live provider connectivity.
