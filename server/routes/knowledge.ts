import type { Express,Request,Response } from "express";
import { z } from "zod";
import { randomBytes,createHash } from "node:crypto";
import { requireAuth } from "./_shared";
import { connectedProviders,knowledgeSourceSchema,sourceName,sourceContent,linkTarget } from "@shared/knowledge";
import { executionProviders,executionOperations } from "@shared/execution";
import { googleKnowledgeConfig,knowledgeOAuthPath,exchangeKnowledgeGoogleToken,knowledgeProviderAvailable } from "../lib/knowledge-provider";
import { KnowledgeError,addKnowledgeLink,connectionGeneration,disconnectKnowledgeCredential,installKnowledgeCredential,knowledgeDetail,knowledgeExport,knowledgeList,knowledgeTargets,removeKnowledgeLink,removeKnowledgeSource,saveKnowledgeSource,syncKnowledgeSource,updateKnowledgeSource } from "../lib/knowledge-store";
import { searchKnowledge } from "../lib/knowledge-search";
import { readKnowledgeHealth,verifyWorker } from "../lib/knowledge-health";
declare module "express-session"{
  interface SessionData{knowledgeGrant?:{userId:string;provider:"google_drive"|"gmail";state:string;verifier:string;expires:number;generation:string|null};}
}
const path="/api/knowledge",id=z.string().uuid(),revision=z.number().int().positive();
const connected=z.enum(connectedProviders),google=z.enum(["google_drive","gmail"]);
const saveSession=(req:Request)=>new Promise<void>((resolve,reject)=>req.session.save(e=>e?reject(e):resolve()));
export function registerKnowledgeRoutes(app:Express){
  const wrap=(work:(req:Request,userId:string)=>Promise<unknown>)=>async(req:Request,res:Response)=>{
    res.set("Cache-Control","private, no-store");
    try{res.json(await work(req,req.session.userId!));}
    catch(e){if(e instanceof KnowledgeError)return res.status(e.status).json({error:e.message});if(e instanceof z.ZodError)return res.status(400).json({error:"Check the selected source, consent or revision."});res.status(503).json({error:"Knowledge service could not verify this operation. Refresh before retrying."});}
  };
  app.get(path,requireAuth,wrap((_,user)=>knowledgeList(user)));
  app.get(path+"/targets",requireAuth,wrap((_,user)=>knowledgeTargets(user)));
  app.get(path+"/health",requireAuth,wrap((_,user)=>readKnowledgeHealth(user)));
  app.get(path+"/export",requireAuth,wrap((_,user)=>knowledgeExport(user)));
  // Read-only search as POST to avoid putting personal search terms into URL logs.
  app.post(path+"/search",requireAuth,wrap((req,user)=>{
    const q=z.object({query:z.string().trim().min(1).max(300),includeStale:z.boolean().default(false)}).strict().parse(req.body);
    return searchKnowledge(user,q.query,Date.now(),q.includeStale);
  }));
  app.post(path+"/sources",requireAuth,wrap((req,user)=>saveKnowledgeSource(user,knowledgeSourceSchema.parse(req.body))));
  app.get(path+"/sources/:id",requireAuth,wrap((req,user)=>knowledgeDetail(user,id.parse(req.params.id))));
  app.put(path+"/sources/:id",requireAuth,wrap((req,user)=>updateKnowledgeSource(user,id.parse(req.params.id),z.object({revision,title:sourceName,background:z.boolean(),content:sourceContent.optional()}).strict().parse(req.body))));
  app.delete(path+"/sources/:id",requireAuth,wrap((req,user)=>removeKnowledgeSource(user,id.parse(req.params.id),z.object({revision}).strict().parse(req.body).revision)));
  app.post(path+"/sources/:id/sync",requireAuth,wrap(async(req,user)=>{
    const sourceId=id.parse(req.params.id);z.object({confirmRead:z.literal(true)}).strict().parse(req.body);
    const result=await syncKnowledgeSource(user,sourceId);return {...result,...await knowledgeDetail(user,sourceId)};
  }));
  app.post(path+"/sources/:id/links",requireAuth,wrap((req,user)=>{
    const body=z.object({target:linkTarget,label:z.string().trim().min(1).max(300)}).strict().parse(req.body);
    return addKnowledgeLink(user,id.parse(req.params.id),body.target,body.label);
  }));
  app.delete(path+"/sources/:id/links/:link",requireAuth,wrap((req,user)=>removeKnowledgeLink(user,id.parse(req.params.id),id.parse(req.params.link))));
  app.post(path+"/workers/check",requireAuth,wrap((req,user)=>{
    const b=z.object({provider:z.enum(executionProviders),operation:z.enum(executionOperations),confirmConnectionCheck:z.literal(true)}).strict().parse(req.body);
    return verifyWorker(user,b.provider,b.operation);
  }));
  // Google consent is separate from Calendar and per service. PKCE, state,
  // owner, expiry and durable generation prevent callback replay/revocation races.
  app.post(knowledgeOAuthPath+"/:provider/google",requireAuth,wrap(async(req,user)=>{
    const provider=google.parse(req.params.provider);z.object({consent:z.literal(true)}).strict().parse(req.body);
    const c=googleKnowledgeConfig(provider);if(!c)throw new KnowledgeError(503,"This read-only connector is not configured.");
    const state=randomBytes(24).toString("hex"),verifier=randomBytes(48).toString("base64url");
    req.session.knowledgeGrant={userId:user,provider,state,verifier,expires:Date.now()+600000,generation:await connectionGeneration(user,provider)};
    const url="https://accounts.google.com/o/oauth2/v2/auth?"+new URLSearchParams({client_id:c.client_id,redirect_uri:c.redirect_uri,scope:c.scope,response_type:"code",access_type:"offline",prompt:"consent",state,code_challenge:createHash("sha256").update(verifier).digest("base64url"),code_challenge_method:"S256"});
    await saveSession(req);return {url};
  }));
  app.get(knowledgeOAuthPath+"/:provider/callback",requireAuth,async(req,res)=>{
    res.set("Cache-Control","private, no-store");res.set("Referrer-Policy","no-referrer");
    const parsed=google.safeParse(req.params.provider),grant=req.session.knowledgeGrant,user=req.session.userId!;
    if(!parsed.success||!grant||grant.provider!==parsed.data||grant.userId!==user||grant.expires<Date.now()||grant.state!==req.query.state||typeof req.query.code!=="string")return res.status(400).send("Authorization expired or invalid. Return to DWAI and reconnect.");
    delete req.session.knowledgeGrant;
    try{
      await saveSession(req);
      const c=googleKnowledgeConfig(parsed.data);if(!c)throw Error();
      const token=await exchangeKnowledgeGoogleToken(parsed.data,{grant_type:"authorization_code",code:req.query.code,redirect_uri:c.redirect_uri,code_verifier:grant.verifier},fetch,true);
      await installKnowledgeCredential(user,parsed.data,token.refresh_token!,grant.generation);
      return res.redirect("/my-plan?view=knowledge");
    }catch{return res.status(409).send("Read-only authorization could not be verified or was superseded. Return to DWAI and reconnect.");}
  });
  // A fine-grained GitHub credential is entered only in the authenticated
  // private UI, never chat. Fixed GET operations only even if token is broad.
  app.post(knowledgeOAuthPath+"/github/token",requireAuth,wrap(async(req,user)=>{
    const b=z.object({token:z.string().trim().min(12).max(8192),consent:z.literal(true)}).strict().parse(req.body);
    if(!knowledgeProviderAvailable("github"))throw new KnowledgeError(503,"GitHub read-only integration is not configured.");
    return installKnowledgeCredential(user,"github",b.token,await connectionGeneration(user,"github"));
  }));
  app.delete(knowledgeOAuthPath+"/:provider",requireAuth,wrap(async(req,user)=>{
    const provider=connected.parse(req.params.provider);
    if(req.session.knowledgeGrant?.provider===provider){delete req.session.knowledgeGrant;await saveSession(req);}
    return disconnectKnowledgeCredential(user,provider);
  }));
}
