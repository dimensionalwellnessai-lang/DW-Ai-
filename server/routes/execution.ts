import type { Express,Request,Response } from "express";
import { z } from "zod";
import { db } from "../db";
import { eq } from "drizzle-orm";
import { operatingCyclePreferences } from "@shared/schema";
import { assignmentSpecSchema,executionProviders } from "@shared/execution";
import { requireAuth } from "./_shared";
import { commandAssignment,createAssignment,executionDetail,executionExport,executionList,executionSources,executionSummary,executionTimezone,saveExecutionPreferences,ExecutionError } from "../lib/execution-store";
import { makeExecutionGateway } from "../lib/execution-gateway";
import { runExecutionForUser } from "../lib/execution-runner";
const revision=z.number().int().nonnegative();
const command=z.discriminatedUnion("action",[
  z.object({action:z.literal("approve"),revision,digest:z.string().regex(/^[a-f0-9]{64}$/),shareExternal:z.boolean()}).strict(),
  z.object({action:z.literal("decline"),revision}).strict(),z.object({action:z.literal("cancel"),revision}).strict(),z.object({action:z.literal("retry"),revision}).strict(),
  z.object({action:z.literal("feedback"),revision,decision:z.enum(["accepted","needs_revision"]),note:z.string().trim().max(4000)}).strict()
]);
const preferences=z.object({paused:z.boolean(),backgroundEnabled:z.boolean(),dailyReview:z.boolean(),revision}).strict();
const id=z.string().uuid();
export function registerExecutionRoutes(app:Express){
  const wrap=(work:(req:Request,userId:string)=>Promise<unknown>)=>async(req:Request,res:Response)=>{
    res.set("Cache-Control","private, no-store");
    try{res.json(await work(req,req.session.userId!));}
    catch(e){if(e instanceof ExecutionError)return res.status(e.status).json({error:e.message});if(e instanceof z.ZodError)return res.status(400).json({error:"Check the assignment or approval details."});res.status(500).json({error:"Could not verify the execution register. Refresh before retrying."});}
  };
  app.get("/api/execution",requireAuth,wrap(async(req,user)=>{
    const offset=z.coerce.number().int().min(0).max(100000).parse(req.query.offset??0);
    const [list,[cycle],timezone]=await Promise.all([executionList(user,offset,20),db.select({enabled:operatingCyclePreferences.enabled}).from(operatingCyclePreferences).where(eq(operatingCyclePreferences.userId,user)),executionTimezone(user)]);
    const gateway=makeExecutionGateway();
    return {...list,summary:await executionSummary(user,Date.now(),timezone),backgroundReviewEnabled:!!cycle?.enabled,gatewayProviders:executionProviders.filter(p=>p!=="dw_local"&&gateway.available(p))};
  }));
  app.get("/api/execution/summary",requireAuth,wrap(async(_,user)=>executionSummary(user,Date.now(),await executionTimezone(user))));
  app.get("/api/execution/sources",requireAuth,wrap((_,user)=>executionSources(user)));
  app.get("/api/execution/export",requireAuth,wrap((_,user)=>executionExport(user)));
  app.get("/api/execution/jobs/:id",requireAuth,wrap((req,user)=>executionDetail(user,id.parse(req.params.id))));
  app.post("/api/execution/jobs",requireAuth,wrap((req,user)=>{
    const {requestId,spec}=z.object({requestId:id,spec:assignmentSpecSchema}).strict().parse(req.body);
    return createAssignment(user,requestId,spec);
  }));
  app.post("/api/execution/jobs/:id/command",requireAuth,wrap((req,user)=>commandAssignment(user,id.parse(req.params.id),command.parse(req.body))));
  app.post("/api/execution/jobs/:id/run",requireAuth,wrap(async(req,user)=>{
    const jobId=id.parse(req.params.id);
    await executionDetail(user,jobId);
    const result=await runExecutionForUser(user,Date.now(),{id:jobId});
    return {...result,...await executionDetail(user,jobId)};
  }));
  app.put("/api/execution/preferences",requireAuth,wrap((req,user)=>saveExecutionPreferences(user,preferences.parse(req.body))));
}
