/** Real Chromium acceptance against the compiled local app. Use a disposable
 * database/server with no vendor credentials; never take private screenshots.
 * Optional private fixture remains outside the repository. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://localhost:55440");
const db = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
if (process.env.DWAI_DISPOSABLE_DB !== "YES" || !["127.0.0.1","localhost"].includes(origin.hostname) ||
    !["127.0.0.1","localhost"].includes(db.hostname) || db.username !== "dwai_test" ||
    !/^\/dwai_[a-z0-9_]+$/.test(db.pathname) || origin.protocol !== "http:") throw Error("Disposable local environment required.");
const browser = await chromium.launch({
  ...(process.env.DWAI_CHROMIUM_PATH ? {executablePath:process.env.DWAI_CHROMIUM_PATH} : {}),
  headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"],
});
let phase="initialization";
const password="SyntheticPassw0rd!";
const errors=[];
async function context(width=390,height=844,serviceWorkers="block"){
  const c=await browser.newContext({viewport:{width,height},timezoneId:"America/Los_Angeles",serviceWorkers,extraHTTPHeaders:{"x-forwarded-proto":"https"}});
  await c.route("**/*",r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
  return c;
}
async function pageFor(c){
  const p=await c.newPage();
  p.setDefaultTimeout(15_000);
  p.on("pageerror",()=>errors.push(phase)); // Never emit private error details.
  return p;
}
async function api(p,path,method="GET",body){
  const r=await p.evaluate(async ({path,method,body})=>{
    const response=await fetch(path,{method,credentials:"include",...(body===undefined?{}:{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)})});
    let value=null;try{value=await response.json();}catch{}
    return {status:response.status,value};
  },{path,method,body});
  assert.equal(r.status,200,`Unexpected API status for ${path.split("?")[0]}`);
  return r.value;
}
const visible=async loc=>loc.waitFor({state:"visible"});
async function closeNews(p){const button=p.getByRole("button",{name:"Got it",exact:true});if(await button.isVisible())await button.click();}
async function login(p, email, fresh=true){
  await p.goto(origin.origin+"/login");
  if(fresh){await visible(p.getByTestId("checkbox-first-time-terms"));await p.getByTestId("checkbox-first-time-terms").click();await p.getByTestId("button-accept-terms").click();}
  await visible(p.getByTestId("tab-login"));
  if(fresh){
    await p.getByTestId("tab-register").click();
    await p.getByTestId("input-register-email").fill(email);
    await p.getByTestId("input-register-password").fill(password);
    await p.getByTestId("input-register-confirm").fill(password);
    await p.getByTestId("checkbox-terms").click();
    await p.getByTestId("button-register").click();
  }else{
    await p.getByTestId("input-login-email").fill(email);
    await p.getByTestId("input-login-password").fill(password);
    await p.getByTestId("button-login").click();
  }
  await p.waitForURL(/voice-onboarding|command-center|welcome-back|my-plan/);
  if(p.url().includes("voice-onboarding")){
    const skip=p.getByTestId("value-preview-skip").or(p.getByTestId("button-skip-onboarding")).first();
    await visible(skip);
    assert.equal(await p.getByTestId("modal-accountability-checkin").count(),0,"Check-in obstructs onboarding");
    assert.equal(await p.getByTestId("floating-dw-orb").count(),0,"Floating DW obstructs onboarding");
    await skip.click();
  }
  await p.waitForURL(/command-center|my-plan/);
  await closeNews(p);
}
async function hq(p){await p.goto(origin.origin+"/command-center");await visible(p.getByRole("navigation",{name:"Life headquarters shortcuts"}));await closeNews(p);}
async function shortcut(p,name,view){
  await closeNews(p);
  const nav=p.getByRole("navigation",{name:"Life headquarters shortcuts"});
  await nav.getByRole("link",{name:new RegExp(name,"i")}).click();
  await p.waitForURL(new RegExp("view="+view+"(?:&|$)"));
  await visible(p.getByRole("link",{name:"Back to your dashboard",exact:true}));
  await noOverflow(p);
}
async function back(p){await p.getByRole("link",{name:"Back to your dashboard",exact:true}).click();await visible(p.getByRole("navigation",{name:"Life headquarters shortcuts"}));}
async function noOverflow(p){const w=await p.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(w.scroll<=w.viewport+1,"Page causes horizontal overflow");}
const email="uat-"+randomUUID()+"@example.test";
try{
 phase="1 new user registration, onboarding, journey";
 const phone=await context();
 if(process.env.DWAI_POSE_MODEL_PATH){
   await phone.addInitScript(()=>{
     // Synthetic camera input, actual video frames and WebAssembly inference.
     navigator.mediaDevices.getUserMedia=async ()=>{
       const canvas=document.createElement("canvas");
       canvas.width=320;canvas.height=240;
       const drawing=canvas.getContext("2d");
       if(!drawing)throw Error("Synthetic canvas unavailable");
       const stream=canvas.captureStream(12);
       let frame=0;
       const draw=()=>{
         if(stream.getVideoTracks()[0].readyState==="ended"){clearInterval(loop);return;}
         drawing.fillStyle=frame++ % 2 ? "#364153" : "#33515d";
         drawing.fillRect(0,0,canvas.width,canvas.height);
       };
       const loop=setInterval(draw,80);
       draw();
       return stream;
     };
   });
 }
 const p=await pageFor(phone);
 await login(p,email);await visible(p.getByRole("navigation",{name:"Life headquarters shortcuts"}));await noOverflow(p);
 const id=(await api(p,"/api/auth/me")).user.id;
 assert.equal((await api(p,"/api/life-os")).profile,null);
 assert.equal((await api(p,"/api/life-os/together")).session,null);
 assert.equal((await api(p,"/api/knowledge")).sources.length,0);
 assert.equal((await api(p,"/api/accountability/check-in-status")).missedYesterday,false);
 const entry=p.getByTestId("transformation-entry-today");
 await entry.getByRole("button",{name:"Start with DW",exact:true}).click();
 await visible(p.getByTestId("input-talk-message"));
 assert.ok((await p.getByTestId("input-talk-message").inputValue()).includes("90-day"));
 await p.getByTestId("button-send-talk").click();
 await p.waitForFunction(async()=>{const r=await fetch("/api/transformation");const v=await r.json();return v?.status==="active"&&v.completedDays===0;});
 console.log("PASS 1: real signup, first-run choices, no invented missed day, dashboard and generic journey started without inferred completion");
 phase="2 HQ shortcuts, private knowledge, personalized lesson and schedule";
 await hq(p);
 for(const [name,view] of [["Schedule","agenda"],["Routines","routines"],["Workouts","movement"],["Becoming Me","learning"],["DW assignments","assignments"],["Knowledge","knowledge"],["System health","health"]]){
   await shortcut(p,name,view);await back(p);
 }
 await shortcut(p,"Knowledge","knowledge");
 const marker="uat"+randomUUID().replaceAll("-","");
 await p.getByText("Register a selected source",{exact:true}).click();
 await p.getByLabel("Source label",{exact:true}).fill("Synthetic UAT notes");
 await p.getByLabel(/Approved private text/).fill(marker+" preparation note");
 await p.getByLabel(/I authorize this exact private snapshot/).check();
 await p.getByRole("button",{name:"Save selected source"}).click();
 await visible(p.getByRole("heading",{name:"Synthetic UAT notes"}));
 await p.getByLabel("Search saved knowledge").fill(marker);
 await p.getByRole("button",{name:"Search saved records"}).click();
 await visible(p.getByText("1 matching records",{exact:false}));
 await back(p);
 if(process.env.DWAI_PRIVATE_FIXTURE){
   phase="2 private approved import and source-linked schedule";
   const fixturePath=process.env.DWAI_PRIVATE_FIXTURE;
   const fixture=JSON.parse(readFileSync(fixturePath,"utf8"));
   await shortcut(p,"Becoming Me","learning");
   await p.getByText("Import existing curriculum and calendar",{exact:true}).click();
   await p.getByLabel("Private Life OS JSON").setInputFiles(fixturePath);
   await visible(p.getByRole("button",{name:"Approve private import"}));
   await p.getByRole("button",{name:"Approve private import"}).click();
   await visible(p.getByRole("button",{name:"Study with DW"}));
   console.log("Private import screen refreshed.");
   const current=await api(p,"/api/life-os");
   assert.equal(current.profile.bundle.lessons.length,90);
   console.log("Private curriculum count verified.");
   assert.equal(current.journey.completedDays,0);
   assert.ok(current.journey.lesson.title===fixture.lessons.find(l=>l.day===current.journey.lesson.day)?.title);
   await visible(p.getByRole("button",{name:"Study with DW"}));
   await back(p);await shortcut(p,"Schedule","agenda");
   console.log("Private schedule opened.");
   await visible(p.getByText(/read-only calendar records|Last saved calendar read/).first());
   await noOverflow(p);await back(p);
 }
 console.log("PASS 2: all seven HQ focus shortcuts, mobile layout bounds, approved knowledge registration/search and optional private curriculum/calendar import");
 phase="3 guided activities, two viewports, persisted pause";
 const nav=p.getByRole("navigation",{name:"Life headquarters shortcuts"});
 await nav.getByRole("button",{name:/Do it with DW/i}).click();
 const dialog=p.getByRole("dialog",{name:/Do it with DW/i});
 await visible(dialog);
 await dialog.getByRole("button",{name:"Clean",exact:true}).click();
 await dialog.getByRole("button",{name:"Start together",exact:true}).click();
 await visible(dialog.getByText(/Step 1 of /));
 await dialog.getByRole("button",{name:"Done with this step",exact:true}).click();
 await visible(dialog.getByText(/Step 2 of /));
 await dialog.getByRole("button",{name:"Pause & close"}).click();
 await dialog.waitFor({state:"hidden"});
 assert.equal((await api(p,"/api/life-os/together")).session.index,1);
 // A second viewport uses the same authenticated account and persisted record,
 // not a copy of client component state.
 const desktop=await context(1280,900);const d=await pageFor(desktop);
 // New device acceptance uses real login, no synthetic session cookies.
 await d.goto(origin.origin+"/login");
 await visible(d.getByTestId("checkbox-first-time-terms"));
 await d.getByTestId("checkbox-first-time-terms").click();await d.getByTestId("button-accept-terms").click();
 await visible(d.getByTestId("input-login-email"));
 await d.getByTestId("input-login-email").fill(email);await d.getByTestId("input-login-password").fill(password);
 await d.getByTestId("button-login").click();
 await d.waitForURL(/voice-onboarding|command-center|my-plan/);
 if(d.url().includes("voice-onboarding"))await d.getByTestId("value-preview-skip").or(d.getByTestId("button-skip-onboarding")).first().click();
 await visible(d.getByRole("navigation",{name:"Life headquarters shortcuts"}));await closeNews(d);await noOverflow(d);
 assert.equal((await api(d,"/api/auth/me")).user.id,id);
 await d.getByRole("navigation",{name:"Life headquarters shortcuts"}).getByRole("button",{name:/Do it with DW/i}).click();
 const desktopDialog=d.getByRole("dialog",{name:/Do it with DW/i});
 await visible(desktopDialog.getByText(/Step 2 of /));
 await desktopDialog.getByRole("button",{name:"Pause & close"}).click();
 await desktopDialog.waitFor({state:"hidden"});
 // At least six idle simulated minutes must not return to the splash/login.
 await d.clock.install();await d.clock.fastForward(6*60*1000);
 await visible(d.getByRole("navigation",{name:"Life headquarters shortcuts"}));
 await desktop.close();
 console.log("PASS 3: real guided-session controls, persisted step, second-browser login and desktop resume, idle continuity");
 phase="4 transitions and recovery preferences";
 // Seed an explicitly scheduled synthetic event through the real owner API.
 const start=new Date(Date.now()+10*60_000).toISOString(),end=new Date(Date.now()+25*60_000).toISOString();
 await api(p,"/api/calendar","POST",{title:"Synthetic transition exercise",description:"Practice saving your place.",startTime:start,endTime:end,allDay:false});
 await hq(p);
 const card=p.getByTestId("adaptive-transition-card");
 await visible(card);
 await visible(card.getByRole("button",{name:/Synthetic transition exercise/}));
 await card.getByRole("button",{name:/Synthetic transition exercise/}).click();
 await card.getByLabel("Private continuation note").fill("Synthetic checkpoint — resume one step.");
 await card.getByRole("button",{name:"Save note",exact:true}).click();
 await visible(card.getByText("Continuation note saved privately."));
 await card.getByRole("button",{name:"Wrap up & prepare",exact:true}).click();
 await visible(card.getByText(/Reported transition: preparing/));
 await card.getByRole("button",{name:"Choose rest",exact:true}).click();
 assert.ok((await api(p,"/api/calendar")).some(e=>e.title==="Synthetic transition exercise"),"Transition altered calendar");
 await shortcut(p,"System health","health");
 const recovery=p.getByRole("region",{name:"Recovery and approval center"});
 await visible(recovery);
 await recovery.getByLabel("Preferred transition cue").selectOption("small_step");
 await recovery.getByRole("button",{name:"Save my preferences"}).click();
 await p.waitForFunction(async()=>(await(await fetch("/api/recovery/support")).json()).cue==="small_step");
 console.log("PASS 4: private continuation note, explicit preparation and rest, unchanged calendar, owner-selected recovery cue");
 phase="4b reschedule, resume and record one calendar outcome";
 const calendarTitle="Synthetic guided calendar activity";
 await p.goto(origin.origin+"/calendar");
 await p.getByRole("button",{name:"Add event",exact:true}).click();
 const composer=p.getByRole("dialog",{name:"Add event"});
 await composer.getByLabel("Title",{exact:true}).fill(calendarTitle);
 await composer.getByLabel("Activity type").selectOption("workout");
 await composer.getByLabel("Notes and steps for DW").fill("Supported mini squat · 1 × 6\nhttps://www.youtube.com/watch?v=Ubh9yjgBR8s");
 await composer.getByRole("button",{name:"Save event",exact:true}).click();
 await composer.waitFor({state:"hidden"});
 const event=(await api(p,"/api/calendar")).find(record=>record.title===calendarTitle);
 assert.ok(event?.id,"Calendar Plus must persist an owned record");
 await p.getByTestId("event-card-"+event.id).getByRole("button",{name:"Do this with DW"}).click();
 await dialog.getByRole("button",{name:"Prepare requested activity"}).click();
 await dialog.getByRole("button",{name:"Replace saved session and start"}).click();
 await dialog.getByRole("button",{name:"Done with this step"}).click();
 await visible(dialog.getByText(/Step 2 of /));
 await dialog.getByRole("button",{name:"Continue later",exact:true}).click();
 await dialog.waitFor({state:"hidden"});
 const savedIndex=(await api(p,"/api/life-os/together")).session.index;
 await p.goto(origin.origin+"/daily-schedule?selected="+encodeURIComponent(event.id));
 const details=p.getByRole("dialog",{name:"Event Details"});
 await details.getByRole("button",{name:"Edit event",exact:true}).click();
 const edit=p.getByRole("dialog",{name:"Edit event"});
 await edit.getByLabel("Start time",{exact:true}).fill("10:30");
 await edit.getByLabel("End time",{exact:true}).fill("11:30");
 await edit.getByRole("button",{name:"Save event",exact:true}).click();
 await edit.waitFor({state:"hidden"});
 assert.equal((await api(p,"/api/calendar")).filter(record=>record.id===event.id).length,1);
 assert.notEqual((await api(p,"/api/calendar")).find(record=>record.id===event.id).startTime,event.startTime);
 await p.goto(origin.origin+"/");
 await p.waitForURL(/command-center/);
 await p.getByRole("button",{name:"Resume with DW",exact:true}).click();
 await visible(dialog.getByText(new RegExp("Step "+(savedIndex+1)+" of ")));
 await dialog.getByRole("button",{name:"I made partial progress"}).click();
 await visible(dialog.getByText("Saved: Reported partial progress", {exact:true}));
 if(process.env.DWAI_POSE_MODEL_PATH){
   const next=dialog.getByRole("button",{name:"Done with this step"});
   await next.click();
   await visible(dialog.getByText(/Step 3 of /));
   await dialog.getByRole("button",{name:"Open camera mirror"}).click();
   await dialog.getByRole("button",{name:"Use camera coach for this move"}).click();
   await visible(dialog.getByText("Step back or turn sideways so the camera can see the joints."));
   await dialog.getByRole("button",{name:"Close camera"}).click();
   assert.equal(await dialog.getByLabel("Local mirror").count(),0);
   console.log("PASS camera runtime: compiled local model and fake camera ran; no pose or rep was invented");
 }
 await dialog.getByRole("button",{name:"I finished",exact:true}).click();
 await visible(dialog.getByText("Saved: Reported complete", {exact:true}));
 await p.keyboard.press("Escape");
 await dialog.waitFor({state:"hidden"});
 await p.goto(origin.origin+"/my-life?view=review");
 const report=p.getByTestId("guided-calendar-week").getByRole("listitem").filter({hasText:calendarTitle});
 await visible(report.getByText(/Reported complete/));
 assert.equal(await report.count(),1);
 console.log("PASS 4b: Month Plus persisted an exact event, Day edit kept identity, cold Home resumed the saved step, one result in Review");
 phase="4c explicit device-calendar import";
 const oldTitle="Synthetic unclaimed device event";
 await p.evaluate(({title,start,end})=>{
   const guest=JSON.parse(localStorage.getItem("dw_guest_data") || "{}");
   guest.calendarEvents=[{id:"fixture-calendar-guest",title,description:"Fictional device event",startTime:Date.parse(start),endTime:Date.parse(end),isAllDay:false,recurring:false,reminders:[],tags:[],relatedFoundationIds:[]}];
   localStorage.setItem("dw_guest_data",JSON.stringify(guest));
 },{title:oldTitle,start,end});
 await p.goto(origin.origin+"/calendar/manage");
 await visible(p.getByRole("button",{name:"Review device event import"}));
 assert.equal(await p.getByText(oldTitle,{exact:true}).count(),0,"Unclaimed device event must stay out of the signed-in calendar");
 await p.getByRole("button",{name:"Review device event import"}).click();
 const importDialog=p.getByRole("dialog",{name:"Import events from this device?"});
 await visible(importDialog.getByText(new RegExp(oldTitle)));
 await importDialog.getByRole("button",{name:"Import my device events"}).click();
 await visible(p.getByText("1 device events saved to this account."));
 assert.equal((await api(p,"/api/calendar")).filter(event=>event.title===oldTitle).length,1);
 assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem("dw_guest_data")).calendarEvents.length),0);
 console.log("PASS 4c: device events stayed hidden until explicit import, then the verified owned receipt cleared the device copy");
 phase="4d real CSV validation and authorized import";
 const csvTitle="Synthetic verified CSV import";
 await p.getByTestId("button-csv-import").click();
 const csv=p.getByRole("dialog",{name:"Import Calendar Events from CSV"});
 const upload=csv.locator('input[type="file"]');
 await upload.setInputFiles({name:"invalid.csv",mimeType:"text/csv",buffer:Buffer.from("Title,Start Date,Start Time\nDate missing,invalid,09:00")});
 await visible(csv.getByText(/Enter YYYY-MM-DD/));
 assert.equal((await api(p,"/api/calendar")).some(record=>record.title==="Date missing"),false);
 await upload.setInputFiles({name:"calendar.csv",mimeType:"text/csv",buffer:Buffer.from("Title,Start Date,Start Time,End Time,Type\n"+csvTitle+",2027-01-02,09:00,10:00,workout")});
 await visible(csv.getByText(csvTitle,{exact:true}));
 await csv.getByRole("button",{name:"Import 1 Events"}).click();
 await csv.waitFor({state:"hidden"});
 assert.equal((await api(p,"/api/calendar")).find(record=>record.title===csvTitle)?.eventType,"workout");
 console.log("PASS 4d: invalid CSV did not invent a date, and a valid preview saved the real typed event");


 await hq(p);
 await shortcut(p,"System health","health");
 phase="5 approval, verified local receipt and owner isolation";
 await back(p);await shortcut(p,"DW assignments","assignments");
 await p.getByText("Create an assignment",{exact:true}).click();
 await p.getByLabel("Work type").selectOption("knowledge_brief");
 await p.getByLabel("Title",{exact:true}).fill("Synthetic knowledge assignment");
 await p.getByLabel(/Exact knowledge search query/).fill(marker);
 await p.getByRole("button",{name:"Save proposal for approval"}).click();
 const job=p.getByRole("button",{name:/Synthetic knowledge assignment/});
 await visible(job);await job.click();
 await p.getByRole("button",{name:"Approve exact scope"}).click();
 await p.getByRole("button",{name:"Run / check now"}).click();
 await visible(p.getByText("Verified deliverable",{exact:true}));
 await back(p);await shortcut(p,"System health","health");
 await visible(p.getByText("External worker readiness",{exact:true}));
 // Register another user in the same browser storage. It must not inherit
 // prior onboarding, route, approved source or guided session.
 await api(p,"/api/auth/logout","POST");
 await p.goto(origin.origin+"/login");
 await visible(p.getByTestId("tab-register"));
 await p.getByTestId("tab-register").click();
 await p.getByTestId("input-register-email").fill("uat-"+randomUUID()+"@example.test");
 await p.getByTestId("input-register-password").fill(password);
 await p.getByTestId("input-register-confirm").fill(password);
 await p.getByTestId("checkbox-terms").click();
 await p.getByTestId("button-register").click();
 await p.waitForURL(/voice-onboarding/);
 assert.notEqual((await api(p,"/api/auth/me")).user.id,id);
 assert.equal((await api(p,"/api/life-os")).profile,null);
 assert.equal((await api(p,"/api/knowledge")).sources.length,0);
 assert.equal((await api(p,"/api/life-os/together")).session,null);
 assert.ok(!(await api(p,"/api/calendar")).some(record=>[calendarTitle,oldTitle,csvTitle].includes(record.title)));
 console.log("PASS 5: UI proposal, explicit approval, verified saved-source receipt, external readiness, same-browser account isolation");
 phase="6 natural support, preferences and quiet";
 await p.getByTestId("value-preview-skip").or(p.getByTestId("button-skip-onboarding")).first().click();
 await hq(p);
 await p.goto(origin.origin+"/talk");await visible(p.getByTestId("input-talk-message"));
 const reply=p.waitForResponse(r=>r.url().endsWith("/api/chat/smart")&&r.request().method()==="POST");
 await p.getByTestId("input-talk-message").fill("I just want to vent, no advice");
 await p.getByTestId("button-send-talk").click();
 assert.ok((await (await reply).json()).supportModes.includes("listen"));
 assert.ok((await api(p,"/api/recovery/support")).interaction.active.includes("listen"));
 await hq(p);await shortcut(p,"System health","health");
 const prefs=p.getByText("Support preferences & quiet mode",{exact:true}).first();
 await prefs.click();
 await p.getByLabel("Quiet mode until I turn it off").check();
 await p.getByRole("button",{name:"Save my preferences"}).click();
 await p.waitForFunction(async()=>(await(await fetch("/api/recovery/support")).json()).interaction.quiet.enabled);
 await noOverflow(p);
 assert.equal(errors.length,0,"Uncaught page errors during acceptance");
 console.log("PASS 6: natural chat intent, private preference readback, UI quiet mode, mobile layout");
 phase="7 offline startup and reconnection";
 const offlineContext=await context(390,844,"allow");
 const offlinePage=await pageFor(offlineContext);
 await offlineContext.addInitScript(()=>{
   localStorage.setItem("dw_terms_accepted","true");
   sessionStorage.setItem("dw:splash_seen","1");
 });
 await offlinePage.goto(origin.origin+"/login");
 await offlinePage.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
 await offlineContext.setOffline(true);
 await offlinePage.goto(origin.origin+"/my-life");
 await visible(offlinePage.getByRole("heading",{name:"Can’t verify your session"}));
 assert.match(offlinePage.url(),/my-life$/,"Offline startup should keep the requested route");
 await offlineContext.setOffline(false);
 await offlinePage.waitForURL(/voice-onboarding|onboarding/);
 await offlineContext.close();
 assert.equal(errors.length,0,"Uncaught page errors during acceptance");
 console.log("PASS 7: cached public shell opened on an offline deep link, identity stayed unconfirmed, reconnect recovered the authorized route flow");
 console.log("BROWSER ACCEPTANCE PASSED — simulated user actions, local Chromium only; no real device, live connector or paid generation implied.");
}catch(e){
 // Selector names in fixture-related failures could disclose private content.
 console.error("BROWSER ACCEPTANCE FAILED at phase:",phase);
 if(!process.env.DWAI_PRIVATE_FIXTURE) console.error(String(e.message).slice(0,1000));
 else console.error("Failure category (private fixture enabled):",e.name, e instanceof assert.AssertionError ? e.operator : "UI or API");
 process.exitCode=1;
}finally{await browser.close();}
