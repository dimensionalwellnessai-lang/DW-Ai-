import type { Express,Request,Response } from "express";
import { z } from "zod";
import { requireAuth } from "./_shared";
import { recoveryActionSchema,supportPreferenceSchema } from "@shared/recovery";
import { readRecoveryView } from "../lib/recovery-view";
import { readRecoveryCycle,readSupport,saveSupport,RecoveryError } from "../lib/recovery-cycle";
import { syncKnowledgeSource,KnowledgeError } from "../lib/knowledge-store";
import { refreshLifeCalendar } from "../lib/life-calendar-sync";
import { readLifeOs } from "../lib/life-os-store";
export function registerRecoveryRoutes(app:Express){
  const path="/api/recovery";
  const handle=(work:(req:Request,userId:string)=>Promise<unknown>)=>async(req:Request,res:Response)=>{
    res.set("Cache-Control","private, no-store");
    try{res.json(await work(req,req.session.userId!));}
    catch(e){if(e instanceof RecoveryError||e instanceof KnowledgeError)return res.status(e.status).json({error:e.message});if(e instanceof z.ZodError)return res.status(400).json({error:"Check the exact recovery action, consent or revision."});return res.status(503).json({error:"Recovery evidence unavailable. Refresh before retrying."});}
  };
  app.get(path,requireAuth,handle((_,user)=>readRecoveryView(user)));
  app.get(path+"/support",requireAuth,handle((_,user)=>readSupport(user)));
  app.get(path+"/export",requireAuth,handle(async(_,user)=>({...await readRecoveryCycle(user,Date.now()),settings:await readSupport(user)})));
  app.put(path+"/support",requireAuth,handle((req,user)=>saveSupport(user,supportPreferenceSchema.parse(req.body))));
  // Only the two narrowly scoped read-only recovery actions are accepted.
  // Never dispatch a worker, create an assignment, publish, or auto-approve.
  app.post(path+"/readback",requireAuth,handle(async(req,user)=>{
    const input=recoveryActionSchema.parse(req.body);
    if(input.kind==="source")return syncKnowledgeSource(user,input.id,Date.now(),false,fetch,input.revision);
    const before=await readLifeOs(user);
    if(!before||before.revision!==input.revision||before.calendarSync?.generation!==input.generation)throw new RecoveryError(409,"Selected calendar mapping changed. Reload before refreshing.");
    const state=await refreshLifeCalendar(user,Date.now(),true,fetch,{generation:input.generation,revision:input.revision});
    return {state};
  }));
}
