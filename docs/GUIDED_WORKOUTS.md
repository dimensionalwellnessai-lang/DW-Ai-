# Guided workouts in Becoming Me

Open Workouts from the dashboard, My Plan or a matching agenda record. Ask DW “Show me my workout videos” or use /workout for a local lookup. This uses approved calendar notes and the account time zone, falling back to UTC when unavailable. The dashboard uses the device time zone. Calendar links are recognized by exact catalog video ID. Other exercises remain available through the existing workout library. External video availability may change.

The exercise catalog contains no account identifiers, dates or private plans. Select equipment, comfortable positions and a goal, edit movements and choose sets and reps. Seated mode takes priority in the builder. Review scheduled doses and alternatives before practicing. Scheduling writes the selected movements and links only to the signed-in user's DWAI calendar after checking saved commitments. It does not expand Google permissions. External changes require a refreshed approved source. Recurring external events carry their own descriptions after the journey ends.

Logging persists only reported sets or minutes with effort under the current account. A retry with the same key and identical payload is safe. Drafts and running timers are local to the open screen. Saved effort informs the next suggestion. Neither elapsed time nor opening media marks a lesson complete. A saved practice is separate from lesson outcomes.

No new migration, provider key, generation call or scheduled worker is needed for this feature. Run the existing operating-cycle database suite on disposable PostgreSQL, the guided-workout tests, the dashboard shortcut tests and the release checks in DWAI_KNOWLEDGE_AND_HEALTH.md.
