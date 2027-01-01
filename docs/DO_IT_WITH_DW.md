# Do It With DW

Open With DW from the signed-in app, the dashboard or chat. Try “DW, cook with me”, “Study with me”, “Work out with me” or “Do this with me”. Exact invitations in the regular typed and transcript handlers are routed locally after existing safety checks. Other messages use the usual chat path. The separate realtime provider is unchanged. The session itself does not call a generative service.

## Starting from existing work

Use a page’s own button to carry the selected recipe, workout, list, routine, budget categories or Becoming Me lesson into the preview. The global launcher offers a template and a saved agenda picker. Review the plan first. An editable replacement accepts one step per line. Check scheduled movement doses and skip optional alternatives. Instructions are snapshots. A changed source will not rewrite an active session. Reopen from the source to review an updated plan.

The account has one resumable session. Closing the panel pauses an active timer. Opening another activity always shows the existing one first. Choose another activity and explicitly replace it when ready. Erasing removes the plan, progress and saved note while retaining a revision to reject late writes. Account deletion cascades to this record. The last check-in stays with this session until replaced or erased. No check-in is automatically published or copied into chat.

## During a session

Use the on-screen controls or type a short command. When supported, enable local voice commands and say “DW, pause”, “DW, resume”, “DW, done”, “DW, skip”, “DW, back” or “DW, repeat”. On-device English recognition and local English speech synthesis are optional. No remote voice fallback is requested. The optional self-view requests only video. It provides no automated form assessment or cooking verification. Hiding the page or leaving the session turns off the media controls. Keep the page open for countdown cues. Browser background timing and device speech support vary. Use a separate kitchen timer for critical cooking steps.

The walkthrough records explicit done and skip choices. An optional timed rest advance only passes rest prompts. Workout history requires a separate save of actual activity and effort. Session progress does not mark recipes, shopping items, financial transactions, calendar events, course lessons or public content complete. Use the original feature to reconcile those outcomes.

## Release checks

Apply migrations/0053_dw_together.sql before enabling this build. No production migration is run during development. Test with a disposable local PostgreSQL instance using the existing operating-cycle instructions. Validate the migration twice, type checks, full suite, transformation and transition tests, then the build. Exercise camera and on-device speech on target devices before claiming device support.

## Expanded support and context

Saved sessions additionally support bounded private questions and answers and additional named timers. Questions outside short session commands use the saved step through the local conversation endpoint; they do not mark it complete. Unrestricted model conversation is optional, separately consented and disabled by default (DWAI_GUIDED_CONVERSATION_AI=1 alone is not authorization). Camera self-view remains a mirror, not camera understanding. Local question history can be cleared; the session revision protects against stale writes. Verify timer and speech behavior on the physical device before relying on them.
