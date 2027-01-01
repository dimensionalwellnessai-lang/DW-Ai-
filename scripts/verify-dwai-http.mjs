/** Authenticated HTTP walkthrough of a locally running production build.
 * Run only against a disposable DB and a sterile, provider-disabled server.
 * No data, secrets, or private fixture contents are printed.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://127.0.0.1:55440");
const db = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
const directHttps = origin.protocol === "https:";
if (process.env.DWAI_DISPOSABLE_DB !== "YES" ||
    !["127.0.0.1", "localhost"].includes(origin.hostname) ||
    !["127.0.0.1", "localhost"].includes(db.hostname) ||
    db.username !== "dwai_test" || !/^\/dwai_[a-z0-9_]+$/.test(db.pathname) ||
    (!directHttps && origin.protocol !== "http:") || origin.pathname !== "/") {
  throw new Error("Refusing non-disposable test environment.");
}

function client() {
  const cookies = new Map();
  let csrf;
  async function request(path, method = "GET", body, expected = 200,expectedOwner, omitCsrf = false) {
    const url = new URL(path, origin);
    if (url.origin !== origin.origin) throw new Error("Nonlocal request refused");
    const response = await fetch(url, {
      method, redirect: "manual", signal: AbortSignal.timeout(20_000),
      headers: {
        ...(directHttps ? {} : {"x-forwarded-proto": "https"}),
        ...(cookies.size ? {cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join("; ")} : {}),
        ...(expectedOwner?{"x-dwai-owner":expectedOwner}:{}),
        ...(csrf && !omitCsrf ? {"x-csrf-token": csrf} : {}),
        ...(body === undefined ? {} : {"content-type": "application/json"}),
      },
      ...(body === undefined ? {} : {body: JSON.stringify(body)}),
    });
    for (const raw of response.headers.getSetCookie()) {
      const match = /^([^=]+)=([^;]*)/.exec(raw);
      if (match) cookies.set(match[1], match[2]);
    }
    assert.ok([expected].flat().includes(response.status), `${method} ${path.split("?")[0]} returned ${response.status}, expected ${expected}`);
    if (response.headers.get("content-type")?.includes("application/json")) return response.json();
    return response.text();
  }
  return {
    request,
    async register() {
      csrf = (await request("/api/csrf-token")).token;
      const email = `walkthrough-${randomUUID()}@example.test`;
      const result = await request("/api/auth/register", "POST", {
        email, password: "SyntheticOnlyPassw0rd!",
      }, [200,201]);
      // Verify the real session cookie, not a test-auth bypass.
      const auth = await request("/api/auth/me");
      assert.ok(result.user?.id && auth.user?.id === result.user.id, "Registration session not confirmed");
      return { id: auth.user.id, email };
    },
    async login(email) {
      csrf = (await request("/api/csrf-token")).token;
      return request("/api/auth/login", "POST", { email, password: "SyntheticOnlyPassw0rd!" });
    },
  };
}
const anonymous = client();
await anonymous.request("/api/life-os", "GET", undefined, 401);
await anonymous.request("/api/knowledge", "GET", undefined, 401);
const newcomer = client(), owner = client();
await newcomer.register();
const ownerAccount = await owner.register();
for (const path of ["/", "/command-center", "/my-plan?view=agenda", "/my-plan?view=learning", "/my-plan?view=knowledge", "/my-plan?view=assignments", "/my-plan?view=health", "/my-plan?view=movement", "/my-plan?view=routines"]) {
  const html = await newcomer.request(path);
  assert.ok(typeof html === "string" && html.includes("<html"), "App shell unavailable");
}
const clean = await newcomer.request("/api/life-os");
assert.equal(clean.profile, null);
assert.equal((await newcomer.request("/api/knowledge")).sources.length, 0);
assert.equal((await newcomer.request("/api/life-os/together")).session, null);
for (const path of ["/api/operating-cycle?timezone=America%2FLos_Angeles", "/api/transitions", "/api/execution/summary", "/api/recovery", "/api/knowledge/health", "/api/transformation"]) {
  await newcomer.request(path);
}
console.log("PASS: two real CSRF-protected registration sessions, authenticated app shell routes and empty newcomer state");
assert.equal((await newcomer.request("/api/auth/role")).role, "user");
await newcomer.request("/api/admin/metrics/summary", "GET", undefined, 403);
for (const path of ["/api/life-dimension-assessments", "/api/dimension-systems", "/api/wellness-preferences", "/api/astrology/predictions", "/api/cosmic/consent"]) {
  await newcomer.request(path);
}
await newcomer.request("/api/cosmic/consent", "PATCH", { useAstrologyInGuidance: true });
assert.equal((await newcomer.request("/api/cosmic/consent")).useAstrologyInGuidance, true);
assert.equal((await owner.request("/api/cosmic/consent")).useAstrologyInGuidance, false);
console.log("PASS: mounted role, admin, dimension and Cosmic handlers returned their expected owner-scoped contracts");
// Verify the same API writes as the phone journey, with a real account boundary.
// All users below were registered in the disposable DB above.
const personalProject = await owner.request("/api/projects","POST",{name:"Morning portfolio"});
const projectURL = "/api/projects/"+personalProject.id;
for (const method of ["GET","PATCH","DELETE"]) {
  await newcomer.request(projectURL,method,method==="PATCH"?{name:"Unexpected change"}:undefined,404);
  assert.deepEqual(await owner.request(projectURL),personalProject);
}
assert.ok(!(await newcomer.request("/api/projects")).some(row=>row.id===personalProject.id));
console.log("PASS: project details and edits scoped to the owner");
const originalTasks = await newcomer.request("/api/tasks");
await newcomer.request("/api/tasks", "POST", { title: "Unconfirmed switch", expectedOwner: ownerAccount.id }, 409);
assert.deepEqual(await newcomer.request("/api/tasks"), originalTasks);
const chats="/api/conversations";
const transcript=[{role:"user",content:"Workshop on Thursday"}];
const first={id:"talk_owner_01",title:"Workshop",messages:transcript};
const second={id:"talk_owner_02",title:"Workshop",messages:[{role:"user",content:"Workshop on Friday"}]};
const save=(client,list,expected=200)=>client.request(chats+"/sync","POST",{expectedOwner:ownerAccount.id,conversations:list},expected);
assert.equal((await save(owner,[first,second])).imported,2);
assert.equal((await save(owner,[first,second])).imported,0);
await save(newcomer,[first],409);
const c=(await owner.request(chats)).find(c=>c.guestId==="dw:"+first.id);
assert.ok(c);
const extended={...first,messages:transcript.concat({role:"assistant",content:"Thursday confirmed"})};
assert.equal((await save(owner,[extended])).imported,1);
await save(owner,[first],409);
assert.equal((await owner.request(chats)).filter(c=>c.title==="Workshop").length,2);
assert.deepEqual((await owner.request(chats+"/"+c.id)).messages,extended.messages);
for(const op of ["GET","PATCH","DELETE"]) await newcomer.request(chats+"/"+c.id,op,op==="PATCH"?{title:"Other"}:undefined,404);
assert.equal((await newcomer.request(chats)).length,0);
const other=await newcomer.request(chats,"POST",{title:"Private",messages:transcript});
const root="/api/sync/sessions",itemRoot="/api/sync/items";
const sessionA=await owner.request(root,"POST",{conversationId:c.id});
const sessionB=await newcomer.request(root,"POST",{conversationId:other.id});
const pathA=root+"/"+sessionA.id, pathB=root+"/"+sessionB.id;
const record={sessionId:sessionA.id,itemType:"event",title:"Fictional practice group",startTime:"2027-01-15T15:00:00.000Z",recurrenceGroupKey:"group-a"};
const [one,two]=await owner.request(itemRoot,"POST",[record,{...record,recurrenceGroupKey:"group-b"}]);
const originalA=await owner.request(pathA), originalB=await newcomer.request(pathB);
assert.equal((await newcomer.request(root)).length,1);
assert.equal((await newcomer.request(root+"/active")).session.id,sessionB.id);
const group=(key,op)=>itemRoot+"/group/"+sessionA.id+"/"+key+"/"+op;
await newcomer.request(root,"POST",{conversationId:c.id},404);
await newcomer.request(pathB,"PATCH",{conversationId:c.id},404);
await newcomer.request(pathA,"GET",undefined,404);
await newcomer.request(pathA,"PATCH",{totalItems:88},404);
await newcomer.request(itemRoot,"POST",record,404);
await newcomer.request(itemRoot,"POST",[{...record,sessionId:sessionB.id},record],404);
await newcomer.request(itemRoot+"/"+one.id,"PATCH",{status:"accepted",userDecision:"accepted"},404);
await newcomer.request(group("group-a","accept"),"POST",{},404);
await newcomer.request(group("group-a","reject"),"POST",{},404);
await owner.request(itemRoot+"/"+one.id,"PATCH",{sessionId:sessionB.id},400);
assert.deepEqual(await owner.request(pathA),originalA);
assert.deepEqual(await newcomer.request(pathB),originalB);
assert.equal((await newcomer.request(root)).length,1);
assert.equal((await newcomer.request("/api/calendar")).length,0);
assert.equal((await owner.request("/api/calendar")).length,0);
assert.equal((await owner.request(pathA,"PATCH",{totalItems:2})).totalItems,2);
assert.equal((await owner.request(itemRoot+"/"+two.id,"PATCH",{description:"Owner updated"})).description,"Owner updated");
for(const [key,op] of [["group-a","accept"],["group-b","reject"]]){
  const route=group(key,op);
  await Promise.all([owner.request(route,"POST",{}),owner.request(route,"POST",{})]);
  const before=await owner.request(pathA);
  await owner.request(route,"POST",{});
  assert.deepEqual(await owner.request(pathA),before);
}
await owner.request(group("group-a","reject"),"POST",{},409);
assert.equal((await owner.request("/api/calendar")).filter(e=>e.title===record.title).length,1);
assert.equal((await newcomer.request("/api/calendar")).length,0);
assert.equal((await owner.request(pathA)).items.find(i=>i.id===two.id).status,"rejected");
console.log("PASS: separate same-title chats, safe extension, protected conversation links, sync details, updates, mixed batches, repeat and concurrent group decisions");

const mealPayload={expectedOwner:ownerAccount.id,requestId:randomUUID(),title:"Oat bowl",items:[{name:"banana"}]};
const practicePayload={expectedOwner:ownerAccount.id,requestId:randomUUID(),title:"Seated chest press",sessionType:"strength"};
for(const [path,body,status] of [["/api/meal-logs",mealPayload,200],["/api/workout-sessions",practicePayload,201]]){
  const send=()=>owner.request(path,"POST",body,status);
  const [a,b]=await Promise.all([send(),send()]);
  assert.equal(a.id,b.id);
  assert.equal((await send()).id,a.id);
  await owner.request(path,"POST",{...body,title:"Changed payload"},409);
  await newcomer.request(path,"POST",body,409);
  assert.equal((await owner.request(path)).length,1);
  assert.equal((await newcomer.request(path)).length,0);
}
console.log("PASS: one meal and session per request across simultaneous and stale-owner retries");
const loggedMeal=await owner.request("/api/meal-logs","POST",mealPayload);
assert.ok((await owner.request("/api/meal-logs")).some(m=>m.id===loggedMeal.id && m.items[0].name==="banana"));
const practice=await owner.request("/api/workout-sessions","POST",practicePayload,201);
const workoutPath = "/api/workout-sessions/" + practice.id;
const recordedSet = {
  title: practice.title, stepType: "strength", completed: true,
  setsCompleted: 2, repsPerSet: "[8,10]", weightPerSet: "[13.61,15.75]",
};
await owner.request(workoutPath + "/steps/0", "PUT", recordedSet);
await owner.request(workoutPath + "/steps/0", "PUT", recordedSet);
await owner.request(workoutPath, "PATCH", {
  status: "completed", durationSeconds: 80, completedAt: new Date().toISOString(),
  metadata: { lakeSets: [{ move: "press", weight: 30, unit: "lb", reps: 8 }, { move: "press", weight: 15.75, unit: "kg", reps: 10 }] },
});
const savedPractice = await owner.request(workoutPath);
assert.equal(savedPractice.steps.length, 1);
assert.equal(savedPractice.metadata.lakeSets[0].weight, 30);
const unfinished = await owner.request("/api/workout-sessions","POST",{title:"Unfinished practice"},201);
await owner.request("/api/workout-sessions/"+unfinished.id+"/steps/0","PUT",{...recordedSet,weightPerSet:"[50.5]"});
const stats = await owner.request("/api/workout-sessions/analytics");
assert.equal(stats.totalSeconds,80);
assert.equal(stats.totalSessions, 1);
assert.equal(Number(stats.personalRecords[0].max_weight), 15.75);
assert.equal((await newcomer.request("/api/workout-sessions/analytics")).totalSessions, 0);
console.log("PASS: meal ingredients, logged sets, retry, multiple loads, analytics and account isolation");

const activityDraft = {
  title: "Fictional Calendar retry", description: "Put on comfortable shoes.", eventType: "workout",
  startTime: "2027-01-01T17:00:00.000Z", endTime: "2027-01-01T17:30:00.000Z",
  requestId: randomUUID(), expectedOwner: ownerAccount.id,
};
const [firstCalendar, duplicateCalendar] = await Promise.all([
  owner.request("/api/calendar", "POST", activityDraft),
  owner.request("/api/calendar", "POST", activityDraft),
]);
assert.equal(firstCalendar.id, duplicateCalendar.id);
assert.equal(firstCalendar.userId, ownerAccount.id);
assert.equal((await owner.request("/api/calendar")).filter(event => event.id === firstCalendar.id).length, 1);
const calendarPath = "/api/calendar/" + firstCalendar.id;
await newcomer.request(calendarPath, "GET", undefined, 404);
await newcomer.request(calendarPath, "PATCH", { title: "Do not change" }, 404);
await newcomer.request("/api/calendar", "POST", activityDraft, 409);
assert.equal((await newcomer.request("/api/calendar")).some(event => event.title === activityDraft.title), false);
const task = await owner.request(calendarPath + "/tasks", "POST", { title: "Fictional private preparation" });
assert.ok(task.id);
assert.deepEqual(await newcomer.request(calendarPath + "/tasks"), []);
assert.deepEqual(await newcomer.request(calendarPath + "/tasks", "POST", { title: "Reject foreign task" }, 404),
  { error: "Event not found" });
assert.deepEqual(await newcomer.request(calendarPath, "DELETE", undefined, 404), { error: "Event not found" });
assert.equal((await owner.request(calendarPath)).title, activityDraft.title);
assert.deepEqual((await owner.request(calendarPath + "/tasks")).map(eventTask => eventTask.id), [task.id]);
console.log("PASS: Calendar retries returned one owned event, and a separate account could neither read, change, attach a task, nor delete it");
const mediaAvailability = await owner.request("/api/body-scan/availability");
assert.equal(mediaAvailability.available, false);
await owner.request("/api/body-scan/analyze", "POST", {}, 503);
console.log("PASS: private test reports visual analysis unavailable and does not accept media for a disabled provider");



const marker = "walkthrough" + randomUUID().replaceAll("-", "");
const source = await owner.request("/api/knowledge/sources", "POST", {
  selector: {provider:"manual", key:randomUUID()},
  title: "Synthetic walkthrough source", content: marker + " saved preparation notes", consent:true, background:false,
});
assert.equal(source.status, "verified");
const found = await owner.request("/api/knowledge/search", "POST", {query:marker});
assert.ok(found.hits.some(hit => hit.sourceId === source.id), "Owner search did not index selected source");
assert.equal((await newcomer.request("/api/knowledge/search", "POST", {query:marker})).hits.length, 0);
await newcomer.request("/api/knowledge/sources/" + source.id, "GET", undefined, 404);
const job = await owner.request("/api/execution/jobs", "POST", {requestId:randomUUID(), spec:{
  provider:"dw_local",operation:"knowledge_brief", title:"Synthetic source brief", brief:"Use only saved records.", knowledgeQuery:marker, priority:"normal", dependsOn:[],
}});
assert.equal(job.status, "awaiting_approval");
await owner.request("/api/execution/jobs/" + job.id + "/command", "POST", {action:"approve",revision:job.revision,digest:job.digest,shareExternal:false});
const done = await owner.request("/api/execution/jobs/" + job.id + "/run", "POST", {});
assert.equal(done.item.status, "verified");
assert.ok(done.item.receipt?.text?.includes(marker), "Assignment receipt did not contain verified saved evidence");
await newcomer.request("/api/execution/jobs/" + job.id, "GET", undefined, 404);
console.log("PASS: private knowledge search, local assignment approval, verified execution receipt and account isolation");

const session = {plan:{kind:"clean",title:"Synthetic reset",steps:[{text:"Put one item away",seconds:30},{text:"Review",seconds:0}]},index:1,remaining:0,deadline:null,marks:["done"],note:"Synthetic pause point"};
const saved = await owner.request("/api/life-os/together","PUT",{revision:0,session});
assert.equal(saved.revision,1);
assert.equal((await owner.request("/api/life-os/together")).session.index,1);
await owner.request("/api/life-os/together","PUT",{revision:0,session},409);
assert.equal((await newcomer.request("/api/life-os/together")).session,null);
console.log("PASS: guided-session save, resume, conflict protection and owner isolation");

// Provider-disabled natural support, explicit outcomes and account boundaries.
const sequence = [
 ["Could you prepare a report for me?", "execute"],
 ["Cook with me", "together"],
 ["Teach me how to make this meal", "teach"],
 ["Help me figure out why it did not work", "think"],
 ["Remind me to check the oven in 20 minutes", "remind"],
 ["Hold me accountable for practicing", "accountable"],
 ["I just want to vent, no advice", "listen"],
 ["Keep me company while I clean", "company"],
 ["Give me space until tomorrow", "space"],
];
for (const [message,mode] of sequence) {
  const reply=await owner.request("/api/chat/smart","POST",{message,conversationHistory:[]});
  assert.ok(reply.supportModes.includes(mode), "Expected mode "+mode);
  assert.equal((await owner.request("/api/recovery/support")).interaction.active.includes(mode),true);
}
assert.equal((await owner.request("/api/recovery/support")).interaction.quiet.enabled,true);
assert.deepEqual((await newcomer.request("/api/recovery/support")).interaction.active,[]);
const resume=await owner.request("/api/chat/command","POST",{message:"I'm ready to talk"});
assert.equal((await owner.request("/api/recovery/support")).interaction.quiet.enabled,false);
const answer=await owner.request("/api/life-os/together/conversation","POST",{revision:1,message:"Why are we doing this step?"});
assert.equal(answer.session.index,1);
assert.deepEqual(answer.session.marks,["done"]);
assert.equal(answer.reply.source,"local");
assert.equal(answer.session.conversation.length,1);
await owner.request("/api/life-os/together/conversation","POST",{revision:1,message:"Where were we?"},409);
await newcomer.request("/api/life-os/together/conversation","POST",{revision:2,message:"Where were we?"},409);
const current=await owner.request("/api/life-os/together");
assert.equal(current.session.conversation.length,1);
assert.equal((await owner.request("/api/life-os/together/conversation-readiness")).providerEnabled,false);
const reset=await owner.request("/api/chat/smart","POST",{message:"I woke up later. Interrupted sleep, neutral, I want to be by myself today, haven't had my water. I'm about to get in the shower."});
assert.match(reset.response,/shower/i);
assert.match(reset.response,/water/i);
assert.match(reset.response,/nothing was marked complete or rescheduled/i);
console.log("PASS: nine support choices saved privately, quiet and resume, local guided question with retained step, stale revision rejected, read-only morning adaptation");

if (process.env.DWAI_PRIVATE_FIXTURE) {
  const bundle = JSON.parse(readFileSync(process.env.DWAI_PRIVATE_FIXTURE,"utf8"));
  const p = await owner.request("/api/life-os/preview", "POST", bundle);
  await owner.request("/api/life-os/import", "POST", {bundle, digest:p.digest,expectedRevision:p.expectedRevision,carryExisting:false});
  const imported = await owner.request("/api/life-os");
  assert.equal(imported.profile.bundle.lessons.length, 90);
  assert.equal(imported.journey.completedDays, 0);
  assert.equal(imported.profile.bundle.calendar?.events.length, bundle.calendar?.events.length);
  assert.ok(imported.journey.lesson.title === bundle.lessons.find(l=>l.day === imported.journey.lesson.day)?.title, "Lesson differs from imported source");
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:bundle.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const agenda = await owner.request("/api/operating-cycle/agenda?date="+today+"&timezone="+encodeURIComponent(bundle.timezone));
  assert.ok(Array.isArray(agenda.items), "Schedule response missing items");
  assert.equal((await newcomer.request("/api/life-os")).profile, null);
  assert.equal(await newcomer.request("/api/life-os/export"), null);
  console.log("PASS: owner-approved 90-lesson import, current lesson, schedule endpoint and private account separation");
}
const profilePath="/api/community/profile";
await client().request(profilePath,"GET",undefined,401);
assert.equal((await owner.request(profilePath)).profile, null);
const optIn = await owner.request(profilePath, "PUT", {displayName:"Sample walker"});
assert.equal(optIn.profile.userId,ownerAccount.id);
assert.equal(optIn.profile.shareRoleMapLevel,false);
assert.equal((await newcomer.request(profilePath)).profile,null);
await newcomer.request(profilePath,"DELETE",undefined,409,ownerAccount.id);
assert.equal((await owner.request(profilePath)).profile.displayName,"Sample walker");
await owner.request(profilePath,"DELETE");
assert.equal((await owner.request(profilePath)).profile,null);
for (const section of ["/api/life-os/together/export", "/api/life-os/export", "/api/conversations"]) {
  await newcomer.request(section,"GET",undefined,409,ownerAccount.id);
  await owner.request(section,"GET",undefined,200,ownerAccount.id);
}
for (const endpoint of ["/api/import/upload","/api/import/analyze/"+randomUUID()]) {
  const refusal = await owner.request(endpoint,"POST",{},503);
  assert.match(refusal.error,/unavailable in local mode/);
}
console.log("PASS private profile opt-in, separate accounts, opt-out, export owner and local document guards");
const unknownToken = await owner.request("/api/calendar","POST",{},403,ownerAccount.id,true);
assert.equal(unknownToken.message,"invalid csrf token");
assert.equal((await owner.request("/api/auth/me")).user.id,ownerAccount.id);
console.log("PASS missing CSRF is readable JSON, session usable after refusal");
const chartPath="/api/astrology/chart";
const birth={birthDate:"1992-03-08",birthTime:"07:30",expectedOwner:ownerAccount.id};
await newcomer.request(chartPath,"POST",birth,409);
for(const bad of [{birthDate:"1992-02-31"},{birthTime:"25:99"},{longitude:190}])
 await owner.request(chartPath,"POST",{...birth,...bad},400);
await owner.request(chartPath,"POST",birth);
await newcomer.request(chartPath,"GET",undefined,404);
assert.equal((await owner.request(chartPath)).birthDate,birth.birthDate);
assert.equal((await owner.request("/api/cosmic/consent")).useAstrologyInGuidance,false);
console.log("PASS optional chart, input validation, cross-account refusal, no automatic guidance consent");
const accounts="/api/finance/accounts",txns="/api/finance/transactions";
const acct=await owner.request(accounts,"POST",{type:"checking",name:"Local sample"});
assert.equal((await owner.request("/api/finance/summary")).netWorth,null);
const entry={amount:8,date:"2026-01-25",category:"Income",accountId:acct.id};
await newcomer.request(txns,"POST",entry,400);
const mine=await owner.request(txns,"POST",entry);
const foreign=await newcomer.request(txns,"POST",{...entry,accountId:null});
await newcomer.request(txns+"/"+foreign.id,"PATCH",{accountId:acct.id},400);
await newcomer.request(txns+"/"+mine.id,"PATCH",{amount:72},404);
assert.equal((await owner.request(txns))[0].amount,8);
assert.equal((await newcomer.request(txns))[0].accountId,null);
const goal=await owner.request("/api/goals","POST",{title:"Fictional weekly goal"});
await newcomer.request("/api/tasks","POST",{title:"Unlinked",goalId:goal.id},400);
const step={title:"First step",expectedOwner:ownerAccount.id,goalId:goal.id,requestId:randomUUID(),dueDate:"2026-12-30"};
const savedStep=await owner.request("/api/tasks","POST",step);
assert.equal((await owner.request("/api/tasks","POST",step)).id,savedStep.id);
await owner.request("/api/tasks","POST",{...step,dueDate:"2026-12-31"},409);
console.log("PASS manual entries and goal links owner-scoped, lost confirmation returns the same step");
await newcomer.request("/api/finance/summary","GET",undefined,409,ownerAccount.id);
await owner.request("/api/finance/summary","GET",undefined,200,ownerAccount.id);
await newcomer.request("/api/auth/delete-account","DELETE",undefined,409,ownerAccount.id);
await newcomer.request("/api/auth/me");
await owner.request("/api/accountability/partner/invite/"+"0".repeat(64),"GET",undefined,404);
await newcomer.request("/api/accountability/partner/invite/invalid","GET",undefined,400);
console.log("PASS stale owner read and deletion refused, account intact and unknown invitations rejected");
// Delete only the disposable account registered for this run.
const secondarySession = client();
await secondarySession.login(ownerAccount.email);
assert.equal((await secondarySession.request("/api/auth/me")).user.id, ownerAccount.id);
const deleted = await owner.request("/api/auth/delete-account", "DELETE");
assert.equal(deleted.success, true);
await owner.request("/api/auth/me", "GET", undefined, 401);
await owner.request("/api/life-os/together/export", "GET", undefined, 401);
await secondarySession.request("/api/life-os/together/export", "GET", undefined, 401);
assert.ok((await newcomer.request("/api/auth/me")).user.id);
assert.equal((await newcomer.request("/api/knowledge")).sources.length, 0);
console.log("PASS: synthetic account deletion ended both owner sessions and left the second account intact");
console.log("HTTP WALKTHROUGH PASSED (not interactive browser, device, vendor or deployment verification).");
