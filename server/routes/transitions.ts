import type { Express } from "express";
import { z } from "zod";
import { requireAuth } from "./_shared";
import { transitionActions, validTimeZone } from "../../shared/transitions";
import { fetchTransitionView, readTransitionPreferences, setTransitionPreferences, readTransitionRecords, readTransitionStates, recordTransition, TransitionConflict } from "../lib/transition-store";

const preferenceSchema = z.object({ enabled: z.boolean(), timeZone: z.string().refine(validTimeZone) }).strict();
const actionSchema = z.object({
  key: z.string().min(1).max(1024),
  revision: z.number().int().nonnegative(),
  action: z.enum(transitionActions),
  note: z.string().trim().min(1).max(500).optional(),
  routineTimezone: z.string().refine(validTimeZone).optional(),
}).strict().refine(v => v.action === "save_note" ? !!v.note : v.note === undefined, "Supply a note only for save_note")
  .refine(v => !v.routineTimezone || v.action === "complete", "Routine time zone applies to completion only");

export function registerTransitionRoutes(app: Express): void {
  app.get("/api/transitions", requireAuth, async (req,res) => {
    res.set("Cache-Control","private, no-store");
    try { res.json(await fetchTransitionView(req.session.userId!)); }
    catch { res.status(503).json({ error: "Transition support is temporarily unavailable." }); }
  });
  app.put("/api/transitions/preferences", requireAuth, async (req,res) => {
    res.set("Cache-Control","private, no-store");
    const parsed = preferenceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Choose an enabled setting and valid time zone." });
    try { res.json(await setTransitionPreferences(req.session.userId!, parsed.data.enabled, parsed.data.timeZone)); }
    catch { res.status(503).json({ error: "Preferences were not confirmed. Refresh before retrying." }); }
  });
  app.post("/api/transitions/action", requireAuth, async (req,res) => {
    res.set("Cache-Control","private, no-store");
    const parsed = actionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid transition action." });
    const { key, revision, action, note, routineTimezone } = parsed.data;
    try {
      const record = await recordTransition(req.session.userId!,key,revision,action,note,routineTimezone);
      res.json({ record });
    } catch (err) {
      if (err instanceof TransitionConflict) return res.status(err.code).json({ error: err.message });
      res.status(503).json({ error: "The action was not confirmed. Refresh before retrying." });
    }
  });
  app.get("/api/transitions/reminder-state", requireAuth, async(req,res)=>{
    res.set("Cache-Control","private, no-store");
    try {
      const [preferences, states] = await Promise.all([readTransitionPreferences(req.session.userId!),readTransitionStates(req.session.userId!)]);
      res.json({preferences,states:Object.fromEntries(states)});
    } catch { res.status(503).json({error:"Reminder preferences unavailable."}); }
  });
  app.get("/api/transitions/export", requireAuth, async (req,res) => {
    res.set("Cache-Control","private, no-store");
    try {
      const [preferences, records] = await Promise.all([readTransitionPreferences(req.session.userId!),readTransitionRecords(req.session.userId!)]);
      res.json({ preferences, records });
    } catch { res.status(503).json({ error: "Transition data unavailable." }); }
  });
}
