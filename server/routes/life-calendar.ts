import type { Express } from "express";
import { randomBytes,createHash } from "node:crypto";
import { z } from "zod";
import { requireAuth } from "./_shared";
import { readLifeOs } from "../lib/life-os-store";
import { calendarOAuthConfig,exchangeCalendarToken,seal } from "../lib/journey-calendar";
import { calendarReadScopes,hasReadScopes } from "../lib/life-calendar-provider";
import { calendarReadPath as path,calendarConnectionStatus,connectLifeCalendar,disconnectLifeCalendar,availableLifeCalendars,configureLifeCalendar,refreshLifeCalendar } from "../lib/life-calendar-sync";
declare module "express-session" {
  interface SessionData {
    lifeCalendarGrant?: {owner:string;state:string;verifier:string;expires:number;revision:number};
  }
}
const selection=z.object({generation:z.string().uuid(),mapping:z.array(z.object({source:z.string().min(1).max(150),calendarId:z.string().min(1).max(300),ownerAction:z.boolean()}).strict()).min(1).max(30)}).strict();
export function registerLifeCalendar(app:Express){
  app.get(path,requireAuth,async(req,res)=>{try{res.set("Cache-Control","private, no-store").json(await calendarConnectionStatus(req.session.userId!));}catch{res.sendStatus(503);}});
  app.post(path+"/connect",requireAuth,async(req,res)=>{
    const c=calendarOAuthConfig(path+"/callback");if(!c)return res.sendStatus(503);
    const owner=req.session.userId!;
    try{
      const profile=await readLifeOs(owner),status=await calendarConnectionStatus(owner);
      if(!profile?.bundle.calendar||status.connected)return res.sendStatus(409);
      const state=randomBytes(24).toString("hex"),verifier=randomBytes(48).toString("base64url");
      req.session.lifeCalendarGrant={owner,state,verifier,expires:Date.now()+600000,revision:profile.revision};
      const url="https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({client_id:c.client_id,redirect_uri:c.redirect_uri,scope:calendarReadScopes.join(" "),response_type:"code",access_type:"offline",prompt:"consent",state,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256"});
      req.session.save(err=>err?res.sendStatus(500):res.set("Cache-Control","private, no-store").json({url}));
    }catch{res.sendStatus(503);}
  });
  app.get(path+"/callback",requireAuth,async(req,res)=>{
    const g=req.session.lifeCalendarGrant,owner=req.session.userId!,c=calendarOAuthConfig(path+"/callback");
    if(!c||!g||g.owner!==owner||g.expires<Date.now()||g.state!==req.query.state||typeof req.query.code!=="string")return res.sendStatus(400);
    delete req.session.lifeCalendarGrant;
    try{
      await new Promise<void>((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
      const token=await exchangeCalendarToken({code:req.query.code,code_verifier:g.verifier,grant_type:"authorization_code",redirect_uri:c.redirect_uri});
      if(!token.refresh_token||!hasReadScopes(token.scope)||!await connectLifeCalendar(owner,g.revision,seal(owner+":life-os-events",token.refresh_token)))throw Error();
      res.redirect("/my-plan");
    }catch{res.status(400).send("Read-only calendar connection failed. Return to My Plan and try again.");}
  });
  app.get(path+"/sources",requireAuth,async(req,res)=>{
    try{res.set("Cache-Control","private, no-store").json(await availableLifeCalendars(req.session.userId!));}catch{res.status(503).json({error:"Could not read authorized calendars."});}
  });
  app.put(path+"/selection",requireAuth,async(req,res)=>{
    const parsed=selection.safeParse(req.body);if(!parsed.success)return res.sendStatus(400);
    try{const {mapping,generation}=parsed.data;return res.sendStatus(await configureLifeCalendar(req.session.userId!,mapping,generation)?204:409);}catch{res.sendStatus(503);}
  });
  app.post(path+"/refresh",requireAuth,async(req,res)=>{
    try{const status=await refreshLifeCalendar(req.session.userId!,Date.now(),true);res.set("Cache-Control","private, no-store").status(status==="failed"?503:status==="unavailable"?409:200).json({status});}catch{res.sendStatus(503);}
  });
  app.delete(path,requireAuth,async(req,res)=>{
    try{await disconnectLifeCalendar(req.session.userId!);res.sendStatus(204);}catch{res.sendStatus(503);}
  });
}
