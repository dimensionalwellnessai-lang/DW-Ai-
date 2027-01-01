const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const Module = require("node:module");
// Compile shared TS dependencies as well as the transition policy.
require.extensions[".ts"] = (m, filename) => m._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,filename);
const t = require("../shared/transitions.ts");
const pref = { enabled:true,timeZone:"America/Los_Angeles",leadMinutes:15,notificationsEnabled:true };
const task = { id:"a",title:"Read",scheduledStart:"2026-12-28T18:00:00-08:00",scheduledEnd:"2026-12-28T18:30:00-08:00",isCompleted:false };
const event = {id:"b",title:"Class",startTime:"2026-12-29T03:00:00Z",endTime:"2026-12-29T04:00:00Z"};
const now = new Date("2026-12-29T02:15:00Z");
test("one canonical dated source, timezone normalization and explicitly linked task dedupe",()=>{
  const e = {id:"link",title:"Read",startTime:task.scheduledStart,endTime:task.scheduledEnd,linkedType:"task",linkedId:"a"};
  const r=t.collectOccurrences([task],[e,event]);
  assert.deepEqual(r.items.map(i=>i.sourceId),["link","b"]);
  assert.equal(r.items[0].start,"2026-12-29T02:00:00.000Z");
  assert.equal(t.collectOccurrences([{...task,isCompleted:true}],[e]).items.length,0);
});
test("do not guess an offset, all-day items, invalid ends, or completed tasks",()=>{
  const r=t.collectOccurrences([{...task,scheduledStart:"2026-12-28T18:00"}],[{...event,eventType:"all-day"},{...event,id:"invalid",endTime:"2026-12-28T00:00:00Z"}]);
  assert.equal(r.items.length,0);
  assert.equal(r.excluded,2);
});
test("schedule shows now and next without inferring performed activity",()=>{
  const v=t.buildTransitionView([task],[event],[],pref,now);
  assert.equal(v.now.title,"Read"); assert.equal(v.now.record.status,"pending"); assert.equal(v.next.title,"Class"); assert.equal(v.lastReported,null);
  const elapsed=t.buildTransitionView([task],[event],[],pref,new Date("2026-12-29T02:45:00Z"));
  assert.equal(elapsed.now,null); assert.equal(elapsed.recent.title,"Read"); assert.equal(elapsed.recent.record.status,"pending");
});
test("actual overlapping commitments are identified, not automatically moved",()=>{
  const v=t.buildTransitionView([task],[{...event,startTime:"2026-12-29T02:05:00Z"}],[],pref,now);
  assert.equal(v.now.conflicts,1);
});
test("explicit state, repeated actions idempotent, no terminal state silently overwritten",()=>{
  let r=t.blankRecord("occ");r=t.applyTransition(r,"prepare");r=t.applyTransition(r,"ready");r=t.applyTransition(r,"start");r=t.applyTransition(r,"complete");
  assert.equal(r.status,"completed");assert.equal(r.revision,4);assert.equal(t.applyTransition(r,"complete"),r); assert.equal(t.applyTransition(r,"start"),null);
});
test("continuation note is private data, saved and cleared without marking activity done",()=>{
  const r=t.blankRecord("occ");const saved=t.applyTransition(r,"save_note","resume here");assert.equal(saved.status,"pending");assert.equal(saved.note,"resume here");
  assert.equal(t.applyTransition(saved,"save_note","resume here"),saved);assert.equal(t.applyTransition(saved,"clear_note").note,null);assert.equal(t.applyTransition(saved,"save_note","x".repeat(501)),null);
});
test("partial/rest/skipped eliminate catch-up pressure without changing source",()=>{
  const v=t.buildTransitionView([task],[event],[],pref,now);
  for (const a of ["partial","rest","skip"]) {
    const record=t.applyTransition(v.now.record,a);
    const view=t.buildTransitionView([task],[event],[record],pref,now);
    assert.equal(view.now,null);assert.equal(view.next.sourceId,"b");assert.equal(view.lastReported.record.status,record.status);assert.equal(task.isCompleted,false);
  }
});
test("schedule edits invalidate stale occurrence records",()=>{
  const old=t.collectOccurrences([task],[]).items[0];
  const edited={...task,scheduledStart:"2026-12-28T19:30:00-08:00",scheduledEnd:"2026-12-28T20:30:00-08:00"};
  const v=t.buildTransitionView([edited],[],[t.applyTransition(t.blankRecord(old.key),"skip")],pref,now);
  assert.notEqual(v.next.key,old.key);assert.equal(v.next.record.status,"pending");
});
test("quiet-hours respect actual account zone, overnight intervals and daylight saving",()=>{
  assert.equal(t.validTimeZone("Bad/Zone"),false);
  assert.equal(t.inQuietHours(new Date("2026-12-29T06:15:00Z"),pref.timeZone,true,"22:00","08:00"),true);
  assert.equal(t.inQuietHours(new Date("2026-03-08T14:30:00Z"),pref.timeZone,true,"22:00","08:00"),true);
  assert.equal(t.inQuietHours(new Date("2026-03-08T15:30:00Z"),pref.timeZone,true,"22:00","08:00"),false);
  assert.equal(t.inQuietHours(new Date("2026-12-29T06:15:00Z"),pref.timeZone,false,"22:00","08:00"),false);
});
test("only explicit schedule questions bypass model quota; normal DW chat unchanged",()=>{
  for (const s of ["Help me transition to my next scheduled activity.","what's my next scheduled activity?","what should i do next on my schedule?"]) assert.equal(t.isTransitionHelp(s),true);
  for (const s of ["what should i do next?","please help me with my garden","help me transition to my next scheduled activity and post a video"]) assert.equal(t.isTransitionHelp(s),false);
});

test("a linked task and calendar mirror share the task reminder identity; saved transition key survives",()=>{
 const mirror={id:"mirror",title:"Read",startTime:task.scheduledStart,endTime:task.scheduledEnd,linkedType:"task",linkedId:"a",linkedRoute:"/my-plan"};
 const occurrence=t.collectOccurrences([task],[mirror]).items[0];
 assert.equal(occurrence.kind,"event");
 assert.equal(occurrence.reminderTaskId,"a");
 assert.equal(t.collectOccurrences([{...task,status:"done"}],[mirror]).items.length,0);
});

test("server and device projections share terminal suppression without exposing notes",()=>{
 const occurrence=t.collectOccurrences([task],[]).items[0];
 assert.equal(t.reminderOccurrences([task],[],new Map([[occurrence.key,"rest"]])).length,0);
 assert.equal(t.reminderOccurrences([task],[],new Map([[occurrence.key,"preparing"]])).length,1);
});

test("recurring event and weekly routine project on each local day across DST, with distinct reminder IDs",()=>{
  const series={id:"dst",title:"Daily practice",startTime:"2027-03-13T17:00:00Z",endTime:"2027-03-13T17:30:00Z",isRecurring:true,recurrenceRule:"FREQ=DAILY;COUNT=3"};
  const blocks=[{id:"routine",title:"Sunday reset",dayOfWeek:0,startTime:"10:00",endTime:"10:15"}];
  const window=t.transitionWindow(Date.parse("2027-03-14T16:05:00Z"),pref.timeZone,blocks);
  const all=t.collectOccurrences([], [series],window);
  assert.deepEqual(all.items.filter(i=>i.sourceId==="dst").map(i=>i.start),["2027-03-13T17:00:00.000Z","2027-03-14T16:00:00.000Z","2027-03-15T16:00:00.000Z"]);
  assert.equal(all.items.find(i=>i.sourceId==="routine"&&i.start.startsWith("2027-03-14")).start,"2027-03-14T17:00:00.000Z");
  assert.equal(new Set(all.items.map(i=>t.reminderIdentity(i).id)).size,all.items.length);
  const second=all.items.find(i=>i.sourceId==="dst"&&i.start.startsWith("2027-03-14"));
  const remaining=t.reminderOccurrences([], [series], new Map([[second.key,"rest"]]),window);
  assert.equal(remaining.some(i=>i.key===second.key),false);
  assert.equal(remaining.filter(i=>i.sourceId==="dst").length,2);
});
