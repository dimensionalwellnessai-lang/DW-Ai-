import { serverCalendarInfo } from "../lib/life-calendar-sync";
import type { Express } from "express";
import { registerLifeCalendar } from "./life-calendar";
import { z } from "zod";
import { requireAuth } from "./_shared";
import { bundleDigest,installLifeOs,LifeOsConflict,readLifeOs,recordPersonalOutcome } from "../lib/life-os-store";
import { contentPrompt,lifeOsBundleSchema } from "@shared/life-os";
import { transformationStore } from "../lib/transformation-store";
const revision=z.number().int().nonnegative();
const command=z.object({bundle:lifeOsBundleSchema,expectedRevision:revision,digest:z.string().length(64),carryExisting:z.boolean()}).strict();
const outcome=z.object({day:z.number().int().min(1).max(90),revision,status:z.enum(["completed","partial","skipped","rest"]),privateNote:z.string().max(4000).optional(),approvedPublicText:z.string().trim().max(1600).optional(),approvePublicText:z.boolean().optional()}).strict().refine(o=>o.approvedPublicText===undefined||o.approvedPublicText===""||o.approvePublicText===true,"Explicit approval required for public material.");
export function registerLifeOsRoutes(app:Express){
  const path="/api/life-os";
  registerLifeCalendar(app);
  app.get(path,requireAuth,async(req,res)=>{
    try{const p=await readLifeOs(req.session.userId!),journey=await transformationStore.read(req.session.userId!);
      res.set("Cache-Control","private, no-store").json({profile:p??null,journey:journey?.view??null,calendar:serverCalendarInfo(p),existingCompleted:journey?.completedDays??0});
    }catch{res.status(503).json({error:"Private Life OS unavailable."});}
  });
  app.get(path+"/export",requireAuth,async(req,res)=>{
    try{res.set("Cache-Control","private, no-store").json(await readLifeOs(req.session.userId!)??null);}catch{res.sendStatus(503);}
  });
  app.post(path+"/preview",requireAuth,async(req,res)=>{
    const result=lifeOsBundleSchema.safeParse(req.body);if(!result.success)return res.status(400).json({error:"Invalid Life OS bundle.",issues:result.error.issues.map(i=>({path:i.path.join("."),message:i.message}))});
    try{const p=await readLifeOs(req.session.userId!),journey=await transformationStore.read(req.session.userId!);
      const b=result.data;res.set("Cache-Control","private, no-store").json({digest:bundleDigest(b),expectedRevision:p?.revision??0,existingCompleted:journey?.completedDays??0,needsCarry:!p&&!!journey?.completedDays,lessons:b.lessons.map(l=>({day:l.day,date:l.date,title:l.title})),initialReported:b.initialReported,calendar:serverCalendarInfo({revision:0,bundle:b,outcomes:{}})});
    }catch{res.sendStatus(503);}
  });
  app.post(path+"/import",requireAuth,async(req,res)=>{
    const r=command.safeParse(req.body);if(!r.success||bundleDigest(r.data.bundle)!==r.data.digest)return res.status(400).json({error:"Preview and approve the exact bundle first."});
    try{const p=await installLifeOs(req.session.userId!,r.data.bundle,r.data.expectedRevision,r.data.carryExisting);res.set("Cache-Control","private, no-store").json({revision:p.revision});}
    catch(e){res.status(e instanceof LifeOsConflict?409:503).json({error:e instanceof LifeOsConflict?e.message:"Private import failed."});}
  });
  app.put(path+"/outcome",requireAuth,async(req,res)=>{
    const r=outcome.safeParse(req.body);if(!r.success)return res.status(400).json({error:"Invalid lesson outcome or missing public-text approval."});
    const {day,revision,status,privateNote,approvedPublicText}=r.data;
    try{const p=await recordPersonalOutcome(req.session.userId!,day,{status,...(privateNote!==undefined?{privateNote}:{}),...(approvedPublicText!==undefined?{approvedPublicText}: {})},revision);res.set("Cache-Control","private, no-store").json({revision:p.revision});}
    catch(e){res.status(e instanceof LifeOsConflict?409:503).json({error:e instanceof LifeOsConflict?e.message:"Outcome not recorded."});}
  });
  app.get(path+"/content/:day",requireAuth,async(req,res)=>{
    try{const p=await readLifeOs(req.session.userId!),day=Number(req.params.day);const prompt=p&&Number.isInteger(day)?contentPrompt(p,day):null; if(!prompt)return res.status(409).json({error:"No owner-approved public material for this lesson."});
      res.set("Cache-Control","private, no-store").json({prompt});
    }catch{res.sendStatus(503);}
  });
}
