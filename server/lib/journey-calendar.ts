import { createCipheriv, createDecipheriv, randomBytes, createHash } from "node:crypto";
import type { Express } from "express";
import { z } from "zod";
import { requireAuth } from "../routes/_shared";
import { db } from "../db";
import { dwJourneys as journeys } from "@shared/schema";
import { eq } from "drizzle-orm";
const scope = "https://www.googleapis.com/auth/calendar.freebusy";
const path = "/api/operating-cycle/journey/google";
declare module "express-session" {
  interface SessionData {
    journeyGrant?: {
      state: string;
      owner: string;
      verifier: string;
      expires: number;
      revision: number;
    };
  }
}
export function calendarOAuthConfig(callbackPath=path+"/callback") {
  const e = process.env;
  if (
    e.DW_CALENDAR_ENABLED !== "true" ||
    !e.DW_GOOGLE_CLIENT_ID ||
    !e.DW_GOOGLE_CLIENT_SECRET ||
    !/^https:\/\/[a-z0-9.-]+$/i.test(e.DW_PUBLIC_ORIGIN || "") ||
    !/^\w{64}$/.test(e.DW_CALENDAR_KEY || "") ||
    !/^[\da-f]{64}$/i.test(e.DW_CALENDAR_KEY || "")
  )
    return;
  return {
    client_id: e.DW_GOOGLE_CLIENT_ID,
    client_secret: e.DW_GOOGLE_CLIENT_SECRET,
    redirect_uri: e.DW_PUBLIC_ORIGIN + callbackPath,
    key: Buffer.from(e.DW_CALENDAR_KEY!, "hex"),
  };
}
export function available() {
  return !!calendarOAuthConfig();
}
export function seal(owner: string, token: string) {
  const iv = randomBytes(12),
    cipher = createCipheriv("aes-256-gcm", calendarOAuthConfig()!.key, iv);
  cipher.setAAD(Buffer.from(owner));
  return [iv, cipher.update(token), cipher.final(), cipher.getAuthTag()]
    .map((b) => b.toString("base64"))
    .join(".");
}
export async function exchangeCalendarToken(fields: Record<string, string>, send = fetch) {
  const { client_id, client_secret } = calendarOAuthConfig()!;
  const response = await send("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ client_id, client_secret, ...fields }),
    signal: AbortSignal.timeout(6000),
    redirect: "error",
  });
  if (!response.ok) throw Error();
  return z
    .object({
      access_token: z.string().min(1),
      refresh_token: z.string().min(1).optional(),
      scope: z.string().optional(),
    })
    .parse(await response.json());
}
export function unseal(owner:string,credential:string){
  const [iv, body, final, tag] = credential.split(".").map((b) => Buffer.from(b, "base64"));
  const cipher = createDecipheriv("aes-256-gcm", calendarOAuthConfig()!.key, iv);
  cipher.setAAD(Buffer.from(owner));
  cipher.setAuthTag(tag);
  return Buffer.concat([
    cipher.update(body),
    cipher.update(final),
    cipher.final(),
  ]).toString();
}
export async function calendarBusy(
  owner: string,
  credential: string,
  start: number,
  end: number,
  send = fetch,
  calendarIds: string[] = ["primary"]
) {
  const ids=[...new Set(calendarIds)];
  if(!ids.length||ids.length>30||ids.some(id=>!id||id.length>300))throw Error("Invalid calendar selection");
  const refresh_token = unseal(owner, credential);
  const token = await exchangeCalendarToken({ grant_type: "refresh_token", refresh_token }, send);
  const r = await send("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: { Authorization: "Bearer " + token.access_token, "Content-Type": "application/json" },
    redirect: "error",
    signal: AbortSignal.timeout(6000),
    body: JSON.stringify({
      timeMin: new Date(start),
      timeMax: new Date(end),
      items: ids.map(id=>({id})),
    }),
  });
  if (!r.ok) throw Error();
  const stamp = z.string().datetime({ offset: true });
  const result=z.object({calendars:z.record(z.object({
    errors:z.array(z.unknown()).max(0).optional(),
    busy:z.array(z.object({start:stamp,end:stamp}).refine(x=>Date.parse(x.end)>Date.parse(x.start))).max(1000)
  }))}).parse(await r.json());
  if(ids.some(id=>!result.calendars[id]))throw Error("Calendar availability incomplete");
  return ids.flatMap(id=>result.calendars[id].busy);

}
export function registerCalendar(app: Express) {
  app.post(path, requireAuth, async (req, res) => {
    const c = calendarOAuthConfig(),
      owner = req.session.userId!;
    if (!c) return res.sendStatus(503);
    try {
      const [row] = await db.select().from(journeys).where(eq(journeys.userId, owner));
      if (!row || row.credential) return res.sendStatus(409);
      const state = randomBytes(24).toString("hex"),
        verifier = randomBytes(48).toString("base64url");
      req.session.journeyGrant = {
        owner,
        state,
        verifier,
        expires: Date.now() + 600000,
        revision: row.state.revision,
      };
      const url =
        "https://accounts.google.com/o/oauth2/v2/auth?" +
        new URLSearchParams({
          client_id: c.client_id,
          redirect_uri: c.redirect_uri,
          scope,
          response_type: "code",
          access_type: "offline",
          prompt: "consent",
          state,
          code_challenge: createHash("sha256").update(verifier).digest("base64url"),
          code_challenge_method: "S256",
        });
      req.session.save((err) =>
        err ? res.sendStatus(500) : res.set("Cache-Control", "no-store").json({ url })
      );
    } catch {
      res.sendStatus(500);
    }
  });
  app.get(path + "/callback", requireAuth, async (req, res) => {
    const grant = req.session.journeyGrant,
      owner = req.session.userId!;
    if (
      !grant ||
      grant.owner !== owner ||
      grant.expires < Date.now() ||
      grant.state !== req.query.state ||
      typeof req.query.code !== "string"
    )
      return res.sendStatus(400);
    delete req.session.journeyGrant;
    try {
      const token = await exchangeCalendarToken({
        code: req.query.code,
        code_verifier: grant.verifier,
        grant_type: "authorization_code",
        redirect_uri: calendarOAuthConfig()!.redirect_uri,
      });
      if (!token.refresh_token || !token.scope?.split(" ").includes(scope)) throw Error();
      const credential = seal(owner, token.refresh_token);
      await db.transaction(async (tx) => {
        const [row] = await tx
          .select()
          .from(journeys)
          .where(eq(journeys.userId, owner))
          .for("update");
        if (!row || row.credential || row.state.revision !== grant.revision) throw Error();
        await tx
          .update(journeys)
          .set({
            credential,
            state: {
              ...row.state,
              slot: undefined,
              problem: "Calendar check pending.",
              revision: grant.revision + 1,
            },
          })
          .where(eq(journeys.userId, owner));
      });
      res.redirect("/my-plan");
    } catch {
      res.status(400).send("Calendar connection failed. Return to My Plan to retry.");
    }
  });
}
