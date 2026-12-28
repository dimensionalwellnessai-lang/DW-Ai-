import {z} from "zod";
import {answerGuided} from "../lib/together-conversation";
import type { Express } from "express";
import { eq, sql } from "drizzle-orm";
import { togetherSessions } from "@shared/schema";
import { recordSchema } from "@shared/together";
import { db } from "../db";
import { requireAuth } from "./_shared";
export function registerTogether(app: Express) {
  const path = "/api/life-os/together";
  app.get(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    try {
      const [row] = await db
        .select({ revision: togetherSessions.revision, session: togetherSessions.session })
        .from(togetherSessions)
        .where(eq(togetherSessions.userId, req.session.userId!));
      res.json(row ?? { revision: 0, session: null });
    } catch {
      res.status(503).json({ error: "Session unavailable." });
    }
  });
  app.get(path+"/conversation-readiness",requireAuth,(_req,res)=>res.json({providerEnabled:process.env.DWAI_GUIDED_CONVERSATION_AI==="1"&&process.env.DWAI_CHAT_LOCAL_ONLY!=="1",local:true,cameraUnderstanding:false}));
  app.post(path+"/conversation",requireAuth,async(req,res)=>{
    res.set("Cache-Control","private,no-store");
    const parsed=z.object({revision:z.number().int().nonnegative(),message:z.string().trim().min(1).max(1000),allowModel:z.boolean().optional()}).strict().safeParse(req.body);
    if(!parsed.success)return res.status(400).json({error:"Provide a question and the current saved revision."});
    const userId=req.session.userId!;
    try{
      const [before]=await db.select().from(togetherSessions).where(eq(togetherSessions.userId,userId));
      if(!before?.session||before.revision!==parsed.data.revision)return res.status(409).json({error:"Your activity changed. Reload before asking."});
      const saved=recordSchema.parse({revision:before.revision,session:before.session}).session!;
      const reply=await answerGuided(userId,saved,parsed.data.message,parsed.data.allowModel);
      if(reply.supportChanged)res.set("X-DW-Support-Changed","1");
      const session={...saved,conversation:[...(saved.conversation??[]),{question:parsed.data.message,answer:reply.text.slice(0,3000),source:reply.source}].slice(-12)};
      const next=recordSchema.parse({revision:before.revision+1,session});
      const ok=await db.transaction(async tx=>{
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [current]=await tx.select().from(togetherSessions).where(eq(togetherSessions.userId,userId));
        if(current?.revision!==before.revision)return false;
        await tx.update(togetherSessions).set({...next,updatedAt:new Date()}).where(eq(togetherSessions.userId,userId));
        return true;
      });
      if(!ok)return res.status(409).json({error:"Your activity changed while answering. Reload; no session message was saved."});
      return res.json({...next,reply});
    }catch{return res.status(503).json({error:"Conversation could not be verified. Your step is not marked complete."});}
  });
  app.put(path, requireAuth, async (req, res) => {
    res.set("Cache-Control", "private, no-store");
    const parsed = recordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: "Invalid session." });
    const userId = req.session.userId!,
      { revision, session } = parsed.data;
    try {
      const ok = await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
        const [prior] = await tx
          .select()
          .from(togetherSessions)
          .where(eq(togetherSessions.userId, userId));
        if ((prior?.revision ?? 0) !== revision) return false;
        const next = { revision: revision + 1, session, updatedAt: new Date() };
        await tx
          .insert(togetherSessions)
          .values({ userId, ...next })
          .onConflictDoUpdate({ target: togetherSessions.userId, set: next });
        return true;
      });
      if (!ok) return res.status(409).json({ error: "Session changed. Reload before continuing." });
      res.json({ revision: revision + 1, session });
    } catch {
      res.status(503).json({ error: "Session save unconfirmed." });
    }
  });
}
