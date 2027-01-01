import { DW_TRANSCRIBE_MODEL } from "../lib/openai-models";
import type { Express } from "express";
import { z } from "zod";

import { requireAuth, requirePaidOrQuota } from "./_shared";
import { storage } from "../storage";
import { getUserContextSnapshot, toPromptString } from "../lib/user-context";
import { pickDWRole, pickInitialRole, PICKER_APPLY_THRESHOLD } from "../lib/dw-role-picker";
import { logDwRolePick } from "../lib/dw-role-pick-log";
import {
  DW_MODES,
  DW_REALTIME_MODEL,
  DW_REALTIME_VOICE,
  buildDWInstructions,
  getDWMode,
} from "@shared/dw-persona";

const sessionBodySchema = z.object({
  mode: z.string().optional(),
  includeContext: z.boolean().optional(),
  expectedOwner: z.string().optional(),
  userContextSummary: z.string().max(4000).optional(),
});

function getRealtimeConfig(): { apiKey: string; sessionsUrl: string } | null {
  const integrationKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  const integrationBaseUrl = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;

  if (integrationKey && integrationBaseUrl) {
    return {
      apiKey: integrationKey,
      sessionsUrl: `${integrationBaseUrl.replace(/\/$/, "")}/realtime/client_secrets`,
    };
  }

  if (process.env.OPENAI_API_KEY) {
    return {
      apiKey: process.env.OPENAI_API_KEY,
      sessionsUrl: "https://api.openai.com/v1/realtime/client_secrets",
    };
  }

  return null;
}

export function registerRealtimeRoutes(app: Express): void {
  // Mints an ephemeral OpenAI Realtime client_secret so the browser can
  // open a WebRTC session directly with OpenAI without our API key
  // ever touching the client.
  app.use("/api/realtime", requireAuth, (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (req.body?.expectedOwner !== undefined && req.body.expectedOwner !== req.session.userId)
      return res.status(409).json({ error: "Account changed. Reopen voice." });
    if (process.env.DWAI_CHAT_LOCAL_ONLY === "1")
      return res.status(503).json({ error: "Voice is unavailable in local mode." });
    next();
  });
  app.post("/api/realtime/session", requirePaidOrQuota("voice"), async (req, res) => {
    const realtimeConfig = getRealtimeConfig();
    if (!realtimeConfig) {
      return res.status(503).json({ error: "Voice mode is not configured on this server." });
    }

    const parsed = sessionBodySchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid session request." });
    }

    const userId = req.session.userId!;
    // Initial mode: client may suggest one, but if they didn't, the picker
    // chooses based on time-of-day + snapshot defaults.
    let mode = getDWMode(parsed.data.mode);
    let initialPick: { reason: string; confidence: number } | null = null;

    let userName: string | null = null;
    const clientSummary = parsed.data.includeContext
      ? (parsed.data.userContextSummary?.trim() ?? "")
      : "";
    let contextSummary: string | null = clientSummary || null;
    if (parsed.data.includeContext)
      try {
        // Always mint realtime sessions with a fresh snapshot — voice mode
        // is the most context-sensitive surface and a 60s stale window is
        // unacceptable when the user is mid-conversation.
        const snap = await getUserContextSnapshot(userId, { forceFresh: true });
        userName = snap.identity.firstName || null;
        const serverSummary = toPromptString(snap);
        contextSummary = clientSummary
          ? `${serverSummary}\n\nRECENT CONVERSATION (from the client):\n${clientSummary}`
          : serverSummary;
        if (!parsed.data.mode) {
          const opener = pickInitialRole(snap);
          mode = opener.mode;
          initialPick = { reason: opener.reason, confidence: opener.confidence };
        }
      } catch {
        // Fall back to a minimal user lookup so the session still mints if
        // the snapshot fetch fails for any reason.
        try {
          const user = await storage.getUser(userId);
          userName = (user?.firstName || user?.username || "").trim() || null;
        } catch {
          userName = null;
        }
      }

    const instructions = buildDWInstructions({
      mode,
      userName,
      userContextSummary: contextSummary,
    });

    try {
      const upstream = await fetch(realtimeConfig.sessionsUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${realtimeConfig.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          session: {
            type: "realtime",
            model: DW_REALTIME_MODEL,
            reasoning: { effort: "low" },
            instructions,
            output_modalities: ["audio"],
            audio: {
              input: {
                transcription: { model: DW_TRANSCRIBE_MODEL },
                turn_detection: {
                  type: "server_vad",
                  threshold: 0.5,
                  prefix_padding_ms: 300,
                  silence_duration_ms: 600,
                  create_response: true,
                  interrupt_response: true,
                },
              },
              output: { voice: DW_REALTIME_VOICE },
            },
          },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!upstream.ok) {
        console.error("[realtime] session create failed", upstream.status);
        return res.status(502).json({
          error: "Could not start voice session. Please try again.",
        });
      }

      const sessionData = z
        .object({
          value: z.string().min(1),
          expires_at: z.number(),
          session: z.object({ id: z.string().optional(), model: z.literal(DW_REALTIME_MODEL).optional() }).optional(),
        })
        .safeParse(await upstream.json());
      const secret = sessionData.success && sessionData.data.value;
      if (!sessionData.success || !secret || sessionData.data.expires_at <= Date.now() / 1000) {
        return res.status(502).json({ error: "Voice session response was malformed." });
      }

      res.json({
        clientSecret: secret,
        expiresAt: sessionData.data.expires_at,
        sessionId: sessionData.data.session?.id ?? null,
        model: DW_REALTIME_MODEL,
        voice: DW_REALTIME_VOICE,
        mode,
        modeReason: initialPick?.reason ?? null,
      });
    } catch (err) {
      console.error("[realtime] session create exception");
      res.status(500).json({ error: "Could not start voice session." });
    }
  });

  // Per-turn role picker for the voice session. The client posts the latest
  // user transcript here after every spoken turn; we return the picked mode
  // + reason so the client can swap chips and inject a session.update.
  // Honors a client-supplied lock — if the user manually pinned a mode, we
  // echo it back unchanged.
  app.post("/api/realtime/pick-mode", requireAuth, async (req, res) => {
    const schema = z.object({
      message: z.string().min(1).max(2_000),
      lockedMode: z.string().optional(),
      // Hysteresis: client tells us which lane the user is currently in so
      // the picker requires a clearly stronger signal to switch lanes.
      previousMode: z.string().optional(),
      includeContext: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return res.status(400).json({ error: "Invalid pick-mode request." });
    }
    const userId = req.session.userId!;

    if (parsed.data.lockedMode) {
      const locked = getDWMode(parsed.data.lockedMode);
      const def = DW_MODES.find((m) => m.id === locked)!;
      logDwRolePick({
        userId,
        surface: "realtime",
        message: parsed.data.message,
        mode: locked,
        source: "locked",
        confidence: 1,
        reason: "user-locked lane",
        locked: true,
        applied: true,
      });
      return res.json({
        mode: locked,
        label: def.label,
        reason: "you picked this lane",
        confidence: 1,
        applied: true,
        locked: true,
      });
    }

    let snap = null;
    try {
      if (parsed.data.includeContext) snap = await getUserContextSnapshot(userId);
    } catch {
      // picker handles missing snapshot
    }
    const prevModeForPicker = parsed.data.previousMode ? getDWMode(parsed.data.previousMode) : null;
    const picked = await pickDWRole(parsed.data.message, snap, { previousMode: prevModeForPicker });
    const def = DW_MODES.find((m) => m.id === picked.mode)!;
    const applied = picked.confidence >= PICKER_APPLY_THRESHOLD;
    logDwRolePick({
      userId,
      surface: "realtime",
      message: parsed.data.message,
      mode: picked.mode,
      source: picked.source,
      confidence: picked.confidence,
      reason: picked.reason,
      locked: false,
      applied,
    });
    res.json({
      mode: picked.mode,
      label: def.label,
      reason: picked.reason,
      confidence: picked.confidence,
      applied,
      locked: false,
    });
  });
}
