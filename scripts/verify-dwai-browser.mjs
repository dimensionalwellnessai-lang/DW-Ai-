/** Real Chromium acceptance against the compiled local app. Use a disposable
 * database/server with no vendor credentials; never take private screenshots.
 * Optional private fixture remains outside the repository. */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";
const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://localhost:55440");
const db = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
if (process.env.DWAI_DISPOSABLE_DB !== "YES" || !["127.0.0.1","localhost"].includes(origin.hostname) ||
    !["127.0.0.1","localhost"].includes(db.hostname) || db.username !== "dwai_test" ||
    !/^\/dwai_[a-z0-9_]+$/.test(db.pathname) || origin.protocol !== "http:") throw Error("Disposable local environment required.");
// The old five-tab fixture is retained for its original bundle. Do not silently
// ignore private input or an explicitly requested pose-model verification.
if (process.env.DWAI_LEGACY_NAV_FIXTURE!=="1"){
  if(process.env.DWAI_POSE_MODEL_PATH || process.env.DWAI_PRIVATE_FIXTURE)throw Error("These optional fixtures require their original test bundle.");
  console.log("Current navigation. Historical orbit, import and private fixture scenarios are separate.");
  process.env.DWAI_HTTP_ORIGIN=origin.origin;
  await import("./verify-dwai-lake.mjs");
  if (!process.exitCode) await import("./verify-dwai-continuity.mjs");
  if (!process.exitCode) {
    process.env.DWAI_REVIEW_PATH="activity";
    await import("./verify-dwai-workspaces.mjs");
  }
}else{
const browser = await chromium.launch({
  ...(process.env.DWAI_CHROMIUM_PATH ? {executablePath:process.env.DWAI_CHROMIUM_PATH} : {}),
  headless:true,args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"],
});
let phase="initialization";
const password="SyntheticPassw0rd!";
const errors=[];
async function context(width=390,height=844,serviceWorkers="block"){
  const c=await browser.newContext({viewport:{width,height},hasTouch:width<600,timezoneId:"America/Los_Angeles",serviceWorkers,extraHTTPHeaders:{"x-forwarded-proto":"https"}});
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
async function showHeadquartersShortcuts(p){
  const nav=p.getByRole("navigation",{name:"Life headquarters shortcuts"});
  const disclosure=p.getByTestId("home-shortcuts-disclosure");
  await visible(nav.or(disclosure).or(p.getByRole("button",{name:"Got it",exact:true})).first());
  await closeNews(p);
  if(await disclosure.isVisible() && !await nav.isVisible()) await disclosure.locator("summary").click();
  await visible(nav);
}
async function hq(p){await p.goto(origin.origin+"/command-center");await showHeadquartersShortcuts(p);}
async function selectHomeCard(p,id){
  const rail=p.getByTestId("home-dw-carousel");
  const cardId="home-rail-card-"+id;
  await rail.getByTestId(cardId).waitFor({state:"attached"});
  const cards=rail.locator('[aria-roledescription="slide"]');
  const order=await cards.evaluateAll(slides=>slides.map(slide=>slide.firstElementChild?.getAttribute("data-testid")));
  const index=order.indexOf(cardId);
  assert.ok(index>=0,"The requested Home recommendation has no carousel slide");
  const track=rail.locator('[aria-label="For you, from DW cards"]');
  await track.press("Home");
  for(let i=0;i<index;i++)await track.press("ArrowRight");
  const active=rail.locator('[aria-roledescription="slide"][aria-hidden="false"]').getByTestId(cardId);
  await visible(active);
  return active;
}
async function shortcut(p,name,view){
  await closeNews(p);
  const nav=p.getByRole("navigation",{name:"Life headquarters shortcuts"});
  await nav.getByRole("link",{name:new RegExp(name,"i")}).click();
  await p.waitForURL(new RegExp("view="+view+"(?:&|$)"));
  await visible(p.getByRole("link",{name:"Back to your dashboard",exact:true}));
  await noOverflow(p);
}
async function back(p){await p.getByRole("link",{name:"Back to your dashboard",exact:true}).click();await showHeadquartersShortcuts(p);}
async function noOverflow(p){const w=await p.evaluate(()=>({viewport:innerWidth,scroll:document.documentElement.scrollWidth}));assert.ok(w.scroll<=w.viewport+1,"Page causes horizontal overflow");}
async function calendarRoute(p, view, id){
  await p.waitForURL(url=>url.pathname==="/calendar" &&
    (url.searchParams.get("view") ?? "agenda")===(view ?? "agenda") &&
    (id===undefined || url.searchParams.get("selected")===id));
  const heading=p.getByRole("heading",{name:"Calendar",exact:true});
  await visible(heading.or(p.getByRole("button",{name:"Got it",exact:true})).first());
  await closeNews(p);
  await visible(heading);
  await noOverflow(p);
}
async function revealCalendarEvent(p,eventCard){
  const earlier=p.locator("summary").filter({hasText:/Earlier today \(\d+\)/});
  const visibleCard=eventCard.and(p.locator(":visible"));
  await visible(visibleCard.or(earlier).first());
  if(!await eventCard.isVisible())await earlier.tap();
  await visible(eventCard);
}
function calendarTab(p){
  return p.getByRole("navigation",{name:"Main navigation"}).getByRole("link",{name:"Calendar",exact:true});
}
async function mobilePrimaryTab(p, id, path, ready){
  await p.getByTestId("nav-"+id).tap();
  await p.waitForURL(url=>url.pathname===path);
  await visible(ready);
  await mobilePrimaryLayout(p,id);
}
async function mobilePrimaryLayout(p,id){
  const nav=p.getByRole("navigation",{name:"Main navigation"});
  await visible(nav);
  await noOverflow(p);
  const layout=await nav.evaluate(node=>{
    const links=Array.from(node.querySelectorAll("a"),link=>{
      const rect=link.getBoundingClientRect();
      return {id:link.dataset.testid,active:link.getAttribute("aria-current"),
        x:rect.x,y:rect.y,width:rect.width,height:rect.height,bottom:rect.bottom};
    });
    const main=document.querySelector("#main-content");
    const header=main?.querySelector('[data-testid="page-header"]');
    const navRect=node.getBoundingClientRect();
    return {links,width:innerWidth,height:innerHeight,navHeight:navRect.height,
      mainReserved:main?Number.parseFloat(getComputedStyle(main).paddingBottom)+Math.max(0,innerHeight-main.getBoundingClientRect().bottom):0,
      headerTop:header?.getBoundingClientRect().top??null};
  });
  assert.deepEqual(layout.links.map(link=>link.id),["nav-calendar","nav-shortcuts","nav-dashboard","nav-talk","nav-explore"]);
  assert.deepEqual(layout.links.filter(link=>link.active==="page").map(link=>link.id),["nav-"+id]);
  for(const link of layout.links){
    assert.ok(link.width>=44 && link.height>=44,"Primary tab lost its touch target");
    assert.ok(Math.abs(link.y-layout.links[0].y)<=1,"Primary tabs wrapped onto another row");
    assert.ok(link.x>=0 && link.x+link.width<=layout.width+1 && link.bottom<=layout.height-33,"Primary nav encroaches on the simulated safe area");
  }
  assert.ok(Math.abs(layout.links[2].x+layout.links[2].width/2-layout.width/2)<=2,"Home tab moved off center");
  assert.ok(layout.mainReserved>=layout.navHeight-1,"Main content can extend under the primary tabs");
  if(layout.headerTop!==null) assert.ok(layout.headerTop>=46,"Page header overlaps the simulated top safe area");
}
const calendarView=(p,view)=>p.getByTestId("calendar-view-"+view);
async function calendarScreenshot(p, name){
  const dir=process.env.DWAI_CALENDAR_SCREEN_DIR;
  if(!dir || process.env.DWAI_PRIVATE_FIXTURE) return;
  await mkdir(dir,{recursive:true});
  await p.screenshot({path:join(dir,name+".png"),animations:"disabled",caret:"hide"});
}
async function openGuestCalendarLogin(){
  const guestContext=await context();
  await guestContext.addInitScript(()=>{
    localStorage.setItem("dw_terms_accepted","true");
    sessionStorage.setItem("dw:splash_seen","1");
  });
  const guestPage=await pageFor(guestContext);
  await guestPage.goto(origin.origin+"/calendar");
  await calendarRoute(guestPage,"agenda");
  await closeNews(guestPage);
  assert.equal(await guestPage.evaluate(async()=>(await fetch("/api/auth/me")).status),401);
  assert.equal(await guestPage.evaluate(()=>localStorage.getItem("dw_onboarding_completed")),null);
  assert.equal(await guestPage.getByRole("button",{name:"Add event",exact:true}).count(),0);
  const signIn=guestPage.getByRole("link",{name:"Sign in to Calendar",exact:true});
  await signIn.tap();
  await guestPage.waitForURL(url=>url.pathname==="/login");
  const target=new URL(new URL(guestPage.url()).searchParams.get("returnTo"),origin.origin);
  assert.equal(target.origin,origin.origin);
  assert.equal(target.pathname,"/calendar");
  assert.equal(target.searchParams.get("view") ?? "agenda","agenda");
  return {guestContext,guestPage};
}
async function loginFromGuest(p,email){
  await p.getByTestId("input-login-email").fill(email);
  await p.getByTestId("input-login-password").fill(password);
  await p.getByTestId("button-login").tap();
}
async function withoutChatSend(p, action){
  let sent=0;
  const watch=request=>{
    if(request.method()==="POST" && new URL(request.url()).pathname==="/api/chat/smart") sent++;
  };
  p.on("request",watch);
  try {
    await action();
    assert.equal(sent,0,"Preparing chat context sent a message without consent");
  } finally {
    p.off("request",watch);
  }
}
async function finishCalendarSetup(p){
  await p.waitForURL(url=>url.pathname==="/voice-onboarding");
  const current=new URL(p.url());
  const target=new URL(current.searchParams.get("returnTo"),origin.origin);
  assert.equal(target.origin,origin.origin);
  assert.equal(target.pathname,"/calendar");
  assert.equal(target.searchParams.get("view") ?? "agenda","agenda");
  await p.getByTestId("value-preview-skip").or(p.getByTestId("button-skip-onboarding")).first().tap();
  await calendarRoute(p,"agenda");
}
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
 await login(p,email);await showHeadquartersShortcuts(p);await noOverflow(p);
 const id=(await api(p,"/api/auth/me")).user.id;
 assert.equal((await api(p,"/api/life-os")).profile,null);
 assert.equal((await api(p,"/api/life-os/together")).session,null);
 assert.equal((await api(p,"/api/knowledge")).sources.length,0);
 assert.equal((await api(p,"/api/accountability/check-in-status")).missedYesterday,false);
 phase="1a touch Calendar workspace, signed-in empty agenda and one Back";
 await calendarTab(p).tap();
 await calendarRoute(p,"agenda");
 await visible(p.getByText("No events scheduled",{exact:true}));
 await visible(p.getByRole("button",{name:"Add an event",exact:true}));
 assert.equal(await calendarTab(p).getAttribute("aria-current"),"page");
 assert.deepEqual(await api(p,"/api/calendar"),[],"The registered account unexpectedly has calendar records");
 for(const [view,label] of [["day","Day"],["week","Week"],["month","Month"],["events","Events"],["agenda","Agenda"]]){
   await calendarView(p,view).and(p.getByRole("tab",{name:label,exact:true})).tap();
   await calendarRoute(p,view);
   assert.equal(await calendarView(p,view).getAttribute("aria-selected"),"true");
   assert.equal(await calendarTab(p).getAttribute("aria-current"),"page");
 }
 await calendarView(p,"agenda").press("ArrowRight");
 await calendarRoute(p,"day");
 assert.equal(await calendarView(p,"day").evaluate(tab=>tab===document.activeElement),true);
 await calendarView(p,"day").press("Home");
 await calendarRoute(p,"agenda");
 await p.goBack();
 await p.waitForURL(url=>url.pathname==="/command-center");
 await showHeadquartersShortcuts(p);
 await closeNews(p);
 console.log("PASS 1a: touch Agenda, owner-empty create action, five Calendar views, keyboard tabs and one Back returning Home");
 phase="1b start Becoming Me from Master Life Plan";
 await p.getByTestId("nav-shortcuts").tap();
 await p.waitForURL(url=>url.pathname==="/my-life");
 const entry=p.getByTestId("transformation-entry-plan");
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
 await showHeadquartersShortcuts(d);await noOverflow(d);
 assert.equal((await api(d,"/api/auth/me")).user.id,id);
 await d.getByRole("navigation",{name:"Life headquarters shortcuts"}).getByRole("button",{name:/Do it with DW/i}).click();
 const desktopDialog=d.getByRole("dialog",{name:/Do it with DW/i});
 await visible(desktopDialog.getByText(/Step 2 of /));
 await desktopDialog.getByRole("button",{name:"Pause & close"}).click();
 await desktopDialog.waitFor({state:"hidden"});
 // At least six idle simulated minutes must not return to the splash/login.
 await d.clock.install();await d.clock.fastForward(6*60*1000);
 await showHeadquartersShortcuts(d);
 await desktop.close();
 console.log("PASS 3: real guided-session controls, persisted step, second-browser login and desktop resume, idle continuity");
 phase="4 transitions and recovery preferences";
 // Seed an explicitly scheduled synthetic event through the real owner API.
 const start=new Date(Date.now()+10*60_000).toISOString(),end=new Date(Date.now()+25*60_000).toISOString();
 await api(p,"/api/calendar","POST",{title:"Synthetic transition exercise",description:"Practice saving your place.",startTime:start,endTime:end,allDay:false});
 await hq(p);
 const preferences=p.getByTestId("home-card-preferences");
 await preferences.getByText("Card preferences",{exact:true}).click();
 await preferences.getByText("Transition notes and preferences",{exact:true}).click();
 const card=p.getByTestId("adaptive-transition-card");
 await visible(card);
 await visible(card.getByText("Synthetic transition exercise",{exact:true}).filter({visible:true}));
 await card.getByRole("button",{name:"Prepare or record outcome",exact:true}).click();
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
 await calendarRoute(p,"agenda");
 await p.getByRole("button",{name:"Add event",exact:true}).tap();
 const composer=p.getByRole("dialog",{name:"Add event"});
 await composer.getByLabel("Title",{exact:true}).fill(calendarTitle);
 await composer.getByLabel("Activity type").selectOption("workout");
 await composer.getByLabel("Notes and steps for DW").fill("Clear a little space beside the chair.\nPause and check that your support is stable.\nSupported mini squat · 1 × 6\nhttps://www.youtube.com/watch?v=Ubh9yjgBR8s");
 await composer.getByRole("button",{name:"Save event",exact:true}).click();
 await composer.waitFor({state:"hidden"});
 const created=(await api(p,"/api/calendar")).filter(record=>record.title===calendarTitle);
 assert.equal(created.length,1,"Calendar Plus must save one record");
 const [event]=created;
 assert.ok(event?.id,"Calendar Plus must persist an owned record");
 assert.equal(event.eventType,"workout");
 const eventCard=p.getByTestId("event-card-"+event.id);
 const revealEvent=()=>revealCalendarEvent(p,eventCard);
 const openEvent=async()=>{
   await revealEvent();
   await eventCard.getByRole("button",{name:"Open event: "+calendarTitle,exact:true}).tap();
 };
 await calendarRoute(p,"event",event.id);
 await visible(eventCard.getByRole("heading",{name:calendarTitle,exact:true}));
 await p.getByRole("button",{name:"Back to Calendar",exact:true}).tap();
 await calendarRoute(p,"agenda");
 phase="4b Calendar Agenda return and earlier items";
 await revealEvent();
 await calendarScreenshot(p,"DWAI_Calendar_Agenda");
 for(const view of ["day","week","month","events"]){
   phase="4b Calendar "+view+" view";
   await calendarView(p,view).tap();
   await calendarRoute(p,view);
   await revealEvent();
   await calendarScreenshot(p,"DWAI_Calendar_"+view[0].toUpperCase()+view.slice(1));
 }
 await openEvent();
 await calendarRoute(p,"event",event.id);
 await p.getByRole("button",{name:"Back to Calendar",exact:true}).tap();
 await calendarRoute(p,"events");
 await calendarView(p,"agenda").tap();
 await calendarRoute(p,"agenda");
 phase="4b exact Calendar event and guided outcome";
 await openEvent();
 await calendarRoute(p,"event",event.id);
 await calendarScreenshot(p,"DWAI_Calendar_Event");
 await withoutChatSend(p,async()=>{
   await eventCard.getByRole("link",{name:"Talk to DW about this event",exact:true}).tap();
   await p.waitForURL(url=>url.pathname==="/talk" && url.searchParams.get("calendarEvent")===event.id);
   assert.equal(new URL(p.url()).searchParams.size,1,"Calendar content appeared in the chat URL");
   await visible(p.getByTestId("dw-calendar-context").getByRole("heading",{name:calendarTitle,exact:true}));
   await p.waitForFunction(title=>document.querySelector('[data-testid="input-talk-message"]')?.value.includes(title),calendarTitle);
   await p.goBack();
   await calendarRoute(p,"event",event.id);
   await visible(eventCard.getByRole("heading",{name:calendarTitle,exact:true}));
 });
 console.log("PASS 4b event context: the exact Calendar title prepared a DW draft without sending, and Back opened the same event");
 await eventCard.getByRole("button",{name:"Do this with DW"}).tap();
 const scheduledPreview=dialog.getByTestId("scheduled-guided-preview");
 await visible(scheduledPreview.getByRole("heading",{name:calendarTitle,exact:true}));
 await calendarScreenshot(p,"DWAI_Calendar_Scheduled_Workout_Preview");
 const beforeSwitch=await api(p,"/api/life-os/together");
 await scheduledPreview.getByRole("button",{name:"Start this activity",exact:true}).tap();
 await visible(dialog.getByTestId("scheduled-guided-runner"));
 const afterSwitch=await api(p,"/api/life-os/together");
 assert.ok(afterSwitch.savedActivities.some(activity=>activity.plan.title===beforeSwitch.session.plan.title &&
   activity.index===beforeSwitch.session.index),"Switching to Calendar lost the earlier activity");
 await dialog.getByRole("button",{name:"Done with this step"}).click();
 await visible(dialog.getByText(/Step 2 of /));
 await dialog.getByRole("button",{name:"Continue later",exact:true}).click();
 await dialog.waitFor({state:"hidden"});
 const savedIndex=(await api(p,"/api/life-os/together")).session.index;
 await calendarRoute(p,"event",event.id);
 await p.getByRole("button",{name:"Edit event",exact:true}).tap();
 const edit=p.getByRole("dialog",{name:"Edit event"});
 await edit.getByLabel("Start time",{exact:true}).fill("10:30");
 await edit.getByLabel("End time",{exact:true}).fill("11:30");
 await edit.getByRole("button",{name:"Save event",exact:true}).click();
 await edit.waitFor({state:"hidden"});
 const persisted=(await api(p,"/api/calendar")).filter(record=>record.title===calendarTitle);
 assert.equal(persisted.length,1);
 assert.equal(persisted[0].id,event.id);
 assert.notEqual(persisted[0].startTime,event.startTime);
 await p.reload();
 await calendarRoute(p,"event",event.id);
 await visible(eventCard.getByRole("heading",{name:calendarTitle,exact:true}));
 await p.goto(origin.origin+"/");
 await p.waitForURL(/command-center/);
 const resumeCard=await selectHomeCard(p,"resume");
 await resumeCard.getByRole("button",{name:"Resume with DW",exact:true}).click();
 await visible(dialog.getByText(new RegExp("Step "+(savedIndex+1)+" of ")));
 await dialog.getByRole("button",{name:"I made partial progress"}).click();
 await visible(dialog.getByText("Saved: Reported partial progress", {exact:true}));
 if(process.env.DWAI_POSE_MODEL_PATH){
   const next=dialog.getByRole("button",{name:"Done with this step"});
   await next.click();
   await visible(dialog.getByText(/Step 3 of /));
   const commands=dialog.getByText("Commands and help",{exact:true});
   if(await commands.isVisible() && !await dialog.getByRole("button",{name:"Open camera mirror"}).isVisible())await commands.tap();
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
 console.log("PASS 4b: Calendar Plus persisted one workout, one details Back restored Agenda, editing kept its identity and cold Home resumed the exact saved step into one Review result");
 phase="4c explicit device-calendar import";
 const oldTitle="Synthetic unclaimed device event";
 await p.evaluate(({title,start,end})=>{
   const guest=JSON.parse(localStorage.getItem("dw_guest_data") || "{}");
   guest.calendarEvents=[{id:"fixture-calendar-guest",title,description:"Fictional device event",startTime:Date.parse(start),endTime:Date.parse(end),isAllDay:false,recurring:false,reminders:[],tags:[],relatedFoundationIds:[]}];
   localStorage.setItem("dw_guest_data",JSON.stringify(guest));
 },{title:oldTitle,start,end});
 await p.goto(origin.origin+"/calendar");
 await calendarRoute(p,"agenda");
 await calendarView(p,"month").tap();
 await calendarRoute(p,"month");
 await p.getByRole("button",{name:"Calendar options",exact:true}).tap();
 await p.getByRole("menuitem",{name:"Calendar tools and imports",exact:true}).tap();
 await p.waitForURL(url=>url.pathname==="/calendar/manage");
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
 await p.getByRole("button",{name:"Back to calendar",exact:true}).tap();
 await calendarRoute(p,"month");
 console.log("PASS 4d: invalid CSV did not invent a date, valid preview saved the real typed event, and one Back returned tools to Month");

 phase="4d.1 mixed Calendar timeline and exact detail";
 const monthUrl=p.url();
 const sample=await p.evaluate(()=>{
   const date=new Date();
   date.setDate(date.getDate()+2);
   const localDate=[date.getFullYear(),date.getMonth()+1,date.getDate()].map(value=>String(value).padStart(2,"0")).join("-");
   const interval=(hour,startMinute,endMinute)=>{
     const start=new Date(date),end=new Date(date);
     start.setHours(hour,startMinute,0,0);
     end.setHours(hour,endMinute,0,0);
     return {startTime:start.toISOString(),endTime:end.toISOString()};
   };
   const allDayStart=new Date(date),allDayEnd=new Date(date);
   allDayStart.setHours(0,0,0,0);
   allDayEnd.setHours(23,59,0,0);
   return {date:localDate,dayOfWeek:date.getDay(),allDay:{startTime:allDayStart.toISOString(),endTime:allDayEnd.toISOString()},
     event:interval(9,0,35),task:interval(10,0,25),startOnly:interval(10,45,45).startTime,linked:interval(12,0,30)};
 });
 const allDayTitle="Synthetic mixed all-day event";
 const timedTitle="Synthetic mixed appointment";
 const taskTitle="Synthetic mixed task";
 const startOnlyTitle="Synthetic mixed start-only task";
 const routineTitle="Synthetic mixed routine";
 const linkedTitle="Synthetic mixed linked work";
 await api(p,"/api/calendar","POST",{title:allDayTitle,eventType:"event",...sample.allDay,linkedMeta:{isAllDay:true}});
 await api(p,"/api/calendar","POST",{title:timedTitle,eventType:"event",...sample.event});
 const mixedTask=await api(p,"/api/tasks","POST",{title:taskTitle,scheduledStart:sample.task.startTime,scheduledEnd:sample.task.endTime});
 await api(p,"/api/tasks","POST",{title:startOnlyTitle,scheduledStart:sample.startOnly});
 const mixedRoutine=await api(p,"/api/schedule","POST",{title:routineTitle,dayOfWeek:sample.dayOfWeek,startTime:"11:00",endTime:"11:20"});
 const linkedTask=await api(p,"/api/tasks","POST",{title:linkedTitle,scheduledStart:sample.linked.startTime,scheduledEnd:sample.linked.endTime});
 const linkedCalendar=await api(p,"/api/calendar","POST",{title:linkedTitle,eventType:"task",...sample.linked,linkedType:"task",linkedId:linkedTask.id,linkedRoute:"/my-plan"});
 const dayHref="/calendar?"+new URLSearchParams({view:"day",date:sample.date});
 await p.goto(origin.origin+dayHref);
 await calendarRoute(p,"day");
 const orderedLabels=["Open event: "+allDayTitle,"Open event: "+timedTitle,"Open task: "+taskTitle,"Open task: "+startOnlyTitle,"Open routine: "+routineTitle,"Open event: "+linkedTitle];
 const rows=p.getByRole("tabpanel").getByRole("button",{name:/^Open (event|task|routine): Synthetic mixed /});
 await visible(p.getByRole("button",{name:orderedLabels.at(-1),exact:true}));
 assert.deepEqual(await rows.evaluateAll(nodes=>nodes.map(node=>node.getAttribute("aria-label"))),orderedLabels);
 await visible(p.getByRole("button",{name:orderedLabels[0],exact:true}).getByText("All day",{exact:true}));
 await visible(p.getByRole("button",{name:"Open task: "+startOnlyTitle,exact:true}).getByText("10:45 AM",{exact:true}));
 await calendarScreenshot(p,"DWAI_Calendar_Mixed_Day");
 for(const [kind,title,recordId] of [["task",taskTitle,mixedTask.id],["routine",routineTitle,mixedRoutine.id],["event",linkedTitle,linkedCalendar.id]]){
   const label="Open "+kind+": "+title;
   await p.getByRole("button",{name:label,exact:true}).tap();
   await p.waitForURL(url=>url.pathname==="/calendar" && url.searchParams.get("selected")?.includes(recordId));
   await visible(p.getByRole("heading",{name:title,exact:true}));
   if(kind!=="event"){
     const exactDetail=p.url();
     await p.getByRole("region",{name:"Activity details",exact:true}).getByRole("button",{name:"Do this with DW",exact:true}).tap();
     await visible(scheduledPreview.getByRole("heading",{name:title,exact:true}));
     await visible(scheduledPreview.getByRole("button",{name:"Start this activity",exact:true}));
     await calendarScreenshot(p,"DWAI_Calendar_"+kind+"_Preview");
     await p.keyboard.press("Escape");
     await dialog.waitFor({state:"hidden"});
     assert.equal(p.url(),exactDetail,"Closing a scheduled preview left its exact Calendar detail");
   }
   await p.getByRole("button",{name:"Back to Calendar",exact:true}).tap();
   await p.waitForURL(url=>url.pathname==="/calendar" && url.searchParams.get("view")==="day" && url.searchParams.get("date")===sample.date);
   await p.waitForFunction(expected=>document.activeElement?.getAttribute("aria-label")===expected,label);
 }
 await p.goto(monthUrl);
 await calendarRoute(p,"month");
 console.log("PASS 4d.1: all-day events, timed events, tasks and routines share one day timeline; linked work appears once and exact Back restores focus");

 phase="4e cross-app touch navigation, context and safe areas";
 const device=await phone.newCDPSession(p);
 await device.send("Emulation.setSafeAreaInsetsOverride",{insets:{top:47,bottom:34,left:0,right:0}});
 try {
   await mobilePrimaryLayout(p,"calendar");
   await mobilePrimaryTab(p,"shortcuts","/my-life",p.getByRole("heading",{name:"Master Life Plan",exact:true}));
   await p.getByTestId("master-plan-view-review").tap();
   await p.waitForURL(url=>url.pathname==="/my-life" && url.searchParams.get("view")==="review");
   await visible(report.getByText(/Reported complete/));
   const composerField=p.getByTestId("input-talk-message");
   await mobilePrimaryTab(p,"talk","/talk",composerField);
   await withoutChatSend(p,async()=>{
     await p.getByRole("button",{name:"Choose support",exact:true}).tap();
     const support=p.getByRole("dialog",{name:"How would you like DW to help?",exact:true});
     for(const name of ["Do it for me","Do it with me","Teach me how to do it","Help me figure it out","Remind me to do it","Hold me accountable","Listen to me","Keep me company","Give me space"]){
       await visible(support.getByRole("button",{name,exact:true}));
     }
     await support.getByRole("button",{name:"Listen to me",exact:true}).tap();
     await support.waitFor({state:"hidden"});
     assert.ok((await composerField.inputValue()).startsWith("Listen to me"));
   });
   const draft="Fictional unsent continuity test";
   await composerField.fill(draft);
   const bodyScanEntry=p.getByTestId("button-chat-body-scan");
   if(!await bodyScanEntry.isVisible()) await p.getByTestId("dw-conversation-tools").locator("summary").tap();
   await bodyScanEntry.tap();
   const bodyScan=p.getByRole("dialog",{name:"Body Scan",exact:true});
   await visible(bodyScan);
   await bodyScan.getByRole("button",{name:"Not right now",exact:true}).tap();
   await bodyScan.waitFor({state:"hidden"});
   assert.equal(await composerField.inputValue(),draft,"The chat draft did not survive returning from Body Scan");
   await p.setViewportSize({width:390,height:510});
   await p.emulateMedia({reducedMotion:"reduce"});
   await bodyScanEntry.tap();
   await visible(bodyScan);
   const modal=await bodyScan.boundingBox();
   assert.ok(modal && modal.x>=0 && modal.x+modal.width<=391 && modal.y>=46 && modal.y+modal.height<=477,
     "Reduced-motion dialog is clipped in the short viewport");
   assert.equal(await bodyScan.evaluate(element=>getComputedStyle(element).animationName),"none");
   console.log(`PASS short viewport dialog: x=${Math.round(modal.x)}, y=${Math.round(modal.y)}, ${Math.round(modal.width)}×${Math.round(modal.height)}, bottom=${Math.round(modal.y+modal.height)}, no animation`);
   await bodyScan.getByRole("button",{name:"Not right now",exact:true}).tap();
   await bodyScan.waitFor({state:"hidden"});
   await p.emulateMedia({reducedMotion:"no-preference"});
   await composerField.focus();
   await mobilePrimaryLayout(p,"talk");
   const submit=await p.getByTestId("button-send-talk").boundingBox();
   const nav=await p.getByRole("navigation",{name:"Main navigation"}).boundingBox();
   assert.ok(submit && nav && submit.y>=47 && submit.y+submit.height<=nav.y+1,"The chat Send button is obscured in the short viewport");
   await p.setViewportSize({width:390,height:844});
   const discover=p.getByRole("searchbox",{name:"Search discoveries",exact:true});
   const searchTools=p.locator("summary").filter({hasText:"Search & sort"});
   await mobilePrimaryTab(p,"explore","/feed",searchTools);
   assert.equal(await discover.isVisible(),false,"Explore search should stay collapsed until opened");
   await p.goBack();
   await p.waitForURL(url=>url.pathname==="/talk");
   await visible(composerField);
   assert.equal(await composerField.inputValue(),draft,"The owner draft did not survive switching tabs");
   await mobilePrimaryLayout(p,"talk");
   await p.goBack();
   await p.waitForURL(url=>url.pathname==="/my-life" && url.searchParams.get("view")==="review");
   await visible(report.getByText(/Reported complete/));
   await mobilePrimaryLayout(p,"shortcuts");
   await mobilePrimaryTab(p,"explore","/feed",searchTools);
   const videos=p.getByRole("group",{name:"Content types",exact:true}).getByRole("link",{name:"Videos",exact:true});
   await videos.tap();
   await searchTools.tap();
   await visible(discover);
   await discover.fill("Fictional search context");
   const filteredExplore=url=>url.pathname==="/feed" && url.searchParams.get("filter")==="video" && url.searchParams.get("q")==="Fictional search context";
   await p.waitForURL(filteredExplore);
   await p.reload();
   await visible(discover);
   assert.equal(await discover.inputValue(),"Fictional search context");
   assert.equal(await videos.getAttribute("aria-current"),"true");
   const homeReady=p.getByTestId("home-shortcuts-disclosure").or(p.getByRole("navigation",{name:"Life headquarters shortcuts"})).first();
   await mobilePrimaryTab(p,"dashboard","/command-center",homeReady);
   await p.goBack();
   await p.waitForURL(filteredExplore);
   await visible(discover);
   assert.equal(await discover.inputValue(),"Fictional search context");
   await mobilePrimaryLayout(p,"explore");
 } finally {
   await p.setViewportSize({width:390,height:844});
   await p.emulateMedia({reducedMotion:"no-preference"});
   await device.send("Emulation.setSafeAreaInsetsOverride",{insets:{}});
   await device.detach();
 }
 console.log("PASS 4e: five primary tabs, exact Back to Review and filtered Explore, retained private chat draft, safe areas and visible Send in a short Chromium viewport");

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
 await withoutChatSend(p,async()=>{
   await p.goto(origin.origin+"/talk?calendarEvent="+encodeURIComponent(event.id));
   await visible(p.getByText("This Calendar activity is unavailable. You can still talk to DW.",{exact:true}));
   assert.equal(await p.getByTestId("dw-calendar-context").count(),0);
   assert.equal(await p.getByTestId("input-talk-message").inputValue(),"","Another owner's Calendar activity changed the chat draft");
 });
 await p.goto(origin.origin+"/talk");await visible(p.getByTestId("input-talk-message"));
 assert.equal(await p.getByTestId("input-talk-message").inputValue(),"","New owner inherited a prior owner’s unsent chat draft");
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
 phase="7a prior local onboarding skip, new browser returns to the same Calendar";
 const {guestContext,guestPage}=await openGuestCalendarLogin();
 await loginFromGuest(guestPage,email);
 await finishCalendarSetup(guestPage);
 assert.equal((await api(guestPage,"/api/auth/me")).user.id,id);
 await revealCalendarEvent(guestPage,guestPage.getByTestId("event-card-"+event.id));
 assert.ok(!(await api(guestPage,"/api/auth/me")).user.onboardingCompleted);
 // Make this same fictional owner an established-account fixture. With no
 // messages, the authenticated endpoint marks onboarding complete locally.
 await api(guestPage,"/api/onboarding/voice-complete","POST",{messages:[],onboardingVersion:"v2"});
 assert.equal((await api(guestPage,"/api/auth/me")).user.onboardingCompleted,true);
 await guestContext.close();
 phase="7b established owner signs in directly to the same Calendar";
 const {guestContext:ownerContext,guestPage:ownerPage}=await openGuestCalendarLogin();
 await loginFromGuest(ownerPage,email);
 await calendarRoute(ownerPage,"agenda");
 assert.equal((await api(ownerPage,"/api/auth/me")).user.id,id);
 await revealCalendarEvent(ownerPage,ownerPage.getByTestId("event-card-"+event.id));
 await ownerContext.close();
 phase="7c fresh Calendar signup returns to a separate empty workspace";
 const {guestContext:signupContext,guestPage:signupPage}=await openGuestCalendarLogin();
 await signupPage.getByTestId("tab-register").tap();
 await signupPage.getByTestId("input-register-email").fill("uat-calendar-"+randomUUID()+"@example.test");
 await signupPage.getByTestId("input-register-password").fill(password);
 await signupPage.getByTestId("input-register-confirm").fill(password);
 await signupPage.getByTestId("checkbox-terms").tap();
 await signupPage.getByTestId("button-register").tap();
 await finishCalendarSetup(signupPage);
 await visible(signupPage.getByText("No events scheduled",{exact:true}));
 assert.notEqual((await api(signupPage,"/api/auth/me")).user.id,id);
 assert.deepEqual(await api(signupPage,"/api/calendar"),[]);
 await signupContext.close();
 console.log("PASS 7: device-only setup and fresh signup returned through onboarding to the intended Calendar; an established owner returned directly");
 phase="8 fresh guest to Explore, Calendar sign-in gate and Saved return";
 const crossGuest=await context();
 await crossGuest.addInitScript(()=>{
   localStorage.setItem("dw_terms_accepted","true");
   sessionStorage.setItem("dw:splash_seen","1");
 });
 const g=await pageFor(crossGuest);
 await g.goto(origin.origin+"/");
 await g.waitForURL(url=>url.pathname==="/voice-onboarding");
 await g.getByTestId("value-preview-skip").or(g.getByTestId("button-skip-onboarding")).first().tap();
 await g.waitForURL(url=>url.pathname==="/talk");
 await visible(g.getByTestId("nav-explore").or(g.getByRole("button",{name:"Got it",exact:true})).first());
 await closeNews(g);
 await g.getByTestId("nav-explore").tap();
 await g.waitForURL(url=>url.pathname==="/feed");
 const exploreViews=g.getByRole("navigation",{name:"Explore views",exact:true});
 await exploreViews.getByRole("link",{name:"Saved",exact:true}).tap();
 const savedExplore=url=>url.pathname==="/feed" && url.searchParams.get("tab")==="saved";
 await g.waitForURL(savedExplore);
 const saved=g.getByRole("region",{name:"Saved discoveries",exact:true});
 const saveGate=saved.getByRole("link",{name:"Sign in",exact:true});
 await visible(saveGate);
 await calendarTab(g).tap();
 await calendarRoute(g,"agenda");
 await visible(g.getByRole("link",{name:"Sign in to Calendar",exact:true}));
 await g.goBack();
 await g.waitForURL(savedExplore);
 await saveGate.tap();
 await g.waitForURL(url=>url.pathname==="/login");
 await loginFromGuest(g,email);
 await g.waitForURL(savedExplore);
 await visible(saved.getByText("Save something in Explore and it will appear here.", {exact:true}));
 assert.equal((await api(g,"/api/auth/me")).user.id,id);
 await saved.getByRole("link",{name:"Open your Life OS Library"}).tap();
 await g.waitForURL(url=>url.pathname==="/my-life" && url.searchParams.get("view")==="library");
 await visible(g.getByRole("heading",{name:"Master Life Plan",exact:true}));
 await g.goBack();
 await g.waitForURL(savedExplore);
 await visible(saved);
 await crossGuest.close();
 console.log("PASS 8: real guest setup, Explore/Saved and Calendar gates, exact established sign-in return, one Back from My Life Library");
 phase="9 offline startup and reconnection";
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
 console.log("PASS 9: cached public shell opened on an offline deep link, identity stayed unconfirmed, reconnect recovered the authorized route flow");
 console.log("BROWSER ACCEPTANCE PASSED — simulated user actions, local Chromium only; no real device, live connector or paid generation implied.");
}catch(e){
 // Selector names in fixture-related failures could disclose private content.
 console.error("BROWSER ACCEPTANCE FAILED at phase:",phase);
 if(!process.env.DWAI_PRIVATE_FIXTURE) console.error(String(e.message).slice(0,1000));
 else console.error("Failure category (private fixture enabled):",e.name, e instanceof assert.AssertionError ? e.operator : "UI or API");
 process.exitCode=1;
}finally{await browser.close();}
}
