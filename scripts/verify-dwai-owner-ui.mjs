// Offline, mock-backed browser smoke test of the production UI. No real server,
// database, account, external media or paid provider is accessed.
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";
import { defaultSupport } from "../shared/recovery.ts";
import { journeyView } from "../shared/transformation.ts";
import {buildOperatingCycle} from "../shared/operating-cycle.ts";
import {begin,starter} from "../shared/together.ts";

const origin = "https://dwai-owner-review.test";
const root = resolve(process.env.DWAI_REVIEW_WEB_ROOT || "dist/public");
assert.ok(existsSync(resolve(root,"index.html")),"Build the application first");
const out = resolve(process.env.DWAI_REVIEW_SCREEN_DIR || "/tmp/dwai-owner-ui");
mkdirSync(out,{recursive:true});
const browser = await chromium.launch({ headless:true, executablePath:process.env.DWAI_CHROMIUM_PATH || "/usr/bin/chromium", args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"] });
const context = await browser.newContext({viewport:{width:390,height:844},timezoneId:"America/Los_Angeles",colorScheme:process.env.DWAI_REVIEW_THEME==="light"?"light":"dark",serviceWorkers:"block"});
await context.addInitScript(()=>{localStorage.setItem("dw_terms_accepted","true");localStorage.setItem("dw_e2e","1");sessionStorage.setItem("dw:splash_seen","1");});
const requests=[];
const support=structuredClone(defaultSupport);
const savedTask={id:"practice-task",title:"Confirm practice appointment",isCompleted:false};
const cycleInput={profile:{generatedDirection:"Build a steady practice"},pillars:[],goals:[{id:"g1",title:"Learn a skill"}],projects:[{id:"p1",name:"Practice project",status:"active"}],lifeProjects:[],insights:[],followups:[],tasks:[],events:[],blocks:[],habits:[{id:"h1",title:"Practice"}],habitLogs:[{habitId:"h1",completedAt:new Date()}],milestones:[{id:"m1",projectId:"p1",title:"Finished practice milestone",doneAt:new Date(),dueDate:null}]};
const cycle=()=>buildOperatingCycle(cycleInput,Date.now(),"America/Los_Angeles");
const api={
  "/api/feed/interactions":{ownerId:"owner-review-fixture",dismissedIds:[]},
  "/api/workout-sessions":[],"/api/health-metrics":[],"/api/finance/budgets":[],
  "/api/auth/me":{user:{id:"owner-review-fixture",email:"demo@example.test",firstName:"Demo",onboardingCompleted:true}},
  "/api/recovery/support":support,
  "/api/wellness-preferences":{astrologyEnabled:false},
  "/api/csrf-token":{token:"offline-fixture-token"},
  "/api/operating-cycle":cycle(),
  "/api/transitions":{preferences:{enabled:false,timeZone:"America/Los_Angeles",leadMinutes:15,notificationsEnabled:false},now:null,next:{key:"synthetic-next",kind:"event",sourceId:"test",title:"Prepare dinner",start:new Date(Date.now()+600000).toISOString(),end:new Date(Date.now()+2400000).toISOString(),recurring:false,record:{key:"synthetic-next",status:"pending",note:null,revision:0},conflicts:0},recent:null,lastReported:null,savedNotes:[],excluded:0,asOf:new Date().toISOString()},
  "/api/transformation":journeyView("active",2),
  "/api/execution/summary":{queued:0,running:0,awaitingApproval:1,blocked:0,verifiedToday:0,needsReview:0,needsRevision:0,cancelPending:0},
  "/api/whats-new/state":{seen:true},
  "/api/accountability/check-in-status":{missedYesterday:false},
  "/api/life-os/together":{revision:1,session:null},
  "/api/calendar":[{id:"event-future",userId:"second-owner-fixture",title:"Practice calendar handoff",description:"Set out a notebook.\nReview one practice example.",startTime:"2027-01-09T02:00:00.000Z",endTime:"2027-01-09T02:30:00.000Z",eventType:"custom",dimensionTags:[]}],
  "/api/operating-cycle/agenda":{date:"2026-12-28",timezone:"America/Los_Angeles",items:[],uncertain:[],calendar:null},
  "/api/goals":[],"/api/habits":[],"/api/tasks":[savedTask],"/api/meal-logs":[],"/api/calendar/events":[],"/api/calendar-events":[],"/api/reminders":[],"/api/notifications":[],"/api/schedule-blocks":[],"/api/dw/followups":[],"/api/mood/today":null,
};
await context.route("**/*",async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname.startsWith("/api/")){
    requests.push([req.method(),url.pathname]);
    if(req.method()==="POST"&&url.pathname==="/api/knowledge/search"){
      const body=req.postDataJSON();assert.equal(body.query,"practice milestone");
      return route.fulfill({json:{matching:1,staleExcluded:0,hits:[{id:"app:milestone:m1",title:"Finished practice milestone",kind:"milestone",href:"/plans/p1",excerpt:"Recorded complete",freshness:"saved"}],limitations:"Synthetic saved search only."}});
    }
    if(req.method()==="POST"&&url.pathname==="/api/search/unified"){
      assert.deepEqual(req.postDataJSON(),{query:"practice appointment",categories:["tasks"]});
      return route.fulfill({json:{results:[savedTask]}});
    }
    if(req.method()==="POST"&&url.pathname==="/api/tasks"){
      assert.deepEqual(req.postDataJSON(),{title:"Prepare meeting notes"});
      const task={id:"new-task-fixture",title:"Prepare meeting notes",isCompleted:false};
      api["/api/tasks"].push(task);
      return route.fulfill({json:task});
    }
    if(req.method()==="PATCH"&&url.pathname==="/api/tasks/new-task-fixture"){
      assert.deepEqual(req.postDataJSON(),{isCompleted:true,status:"done"});
      const task=api["/api/tasks"].find(item=>item.id==="new-task-fixture");
      task.isCompleted=true;
      return route.fulfill({json:task});
    }
    if(req.method()!=="GET")return route.fulfill({status:403,json:{message:"Offline fixture: mutations blocked"}});
    if(url.pathname in api)return route.fulfill({json:api[url.pathname]});
    return route.fulfill({status:503,json:{message:"Not covered by this isolated UI fixture"}});
  }
  const file=resolve(root,"."+url.pathname);
  if(file.startsWith(root+"/")&&existsSync(file)&&extname(file))return route.fulfill({path:file});
  return route.fulfill({path:resolve(root,"index.html"),contentType:"text/html"});
});
try{
  const page=await context.newPage();
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  if(process.env.DWAI_LEGACY_NAV_FIXTURE!=="1"){
    page.setDefaultTimeout(9000);
    const button=name=>page.getByRole("button",{name,exact:true});
    const visible=loc=>loc.waitFor({state:"visible"});
    await page.goto(origin+"/command-center");
    await visible(page.getByTestId("home-lake-scene"));
    for(const width of [320,390,430,768]){
      await page.setViewportSize({width,height:844});
      await visible(page.getByTestId("home-dw-carousel"));
      const scroller=page.locator(".dw-scroll").first();
      assert.ok(await scroller.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
      assert.equal(await page.getByTestId("floating-dw-orb").count(),0);
      await button("Discover").click();
      await visible(page.getByTestId("discover-rail"));
      await button("For you").click();
      await visible(page.getByTestId("home-dw-carousel"));
    }
    await context.setOffline(true);
    await visible(page.getByTestId("connection-status"));
    await context.setOffline(false);
    await page.getByTestId("connection-status").waitFor({state:"detached"});
    await page.getByRole("link",{name:"Explore all 8 dimensions",exact:true}).click();
    for(const name of ["Physical","Emotional","Social","Intellectual","Spiritual","Occupational","Environmental","Financial"]){
      await page.getByText(name,{exact:true}).first().click();
      await visible(page.getByRole("heading",{name,exact:true}));
      await button("Back").click();
      await visible(page.getByText("Explore your life"));
    }
    assert.deepEqual(errors,[]);
    assert.equal(requests.some(([method,path])=>method==="POST"&&/chat|visual-reading|outcome/.test(path)),false);
    console.log("PASS offline fixture only. Lake rail, Discover, reconnect and return from each dimension at mobile widths. Legacy orbit checks excluded.");
  }else{
  const isWellnessResponse=response=>response.url()===origin+"/api/wellness-preferences"&&response.ok();
  await Promise.all([page.waitForResponse(isWellnessResponse),page.goto(origin+"/command-center")]);
  await page.getByTestId("transformation-entry-today").waitFor();
  const nav=page.getByRole("navigation",{name:"Life headquarters shortcuts"});
  async function openHomeShortcuts(){
    const disclosure=page.getByTestId("home-shortcuts-disclosure").locator("summary");
    if(!(await nav.isVisible())) await disclosure.click();
    await nav.waitFor();
  }
  async function openLifeAreas(){
    const disclosure=page.getByTestId("home-life-areas");
    if(await disclosure.getAttribute("open")===null) await disclosure.locator(":scope > summary").click();
  }
  await openHomeShortcuts();
  assert.ok(await page.getByRole("heading",{name:"Prepare dinner",exact:true}).isVisible());
  assert.match(await page.getByRole("link", { name:"Open calendar event" }).getAttribute("href"),
    /^\/calendar\?view=event&selected=test&from=day&date=\d{4}-\d{2}-\d{2}$/);

  const order=await page.evaluate(()=>{
    const transition=document.querySelector('[data-testid="home-rail-card-transition"]');
    const journey=document.querySelector('[data-testid="transformation-entry-today"]');
    const shortcuts=document.querySelector('[data-testid="life-hq-shortcuts"]');
    return !!(transition.compareDocumentPosition(journey)&Node.DOCUMENT_POSITION_FOLLOWING) &&
      !!(journey.compareDocumentPosition(shortcuts)&Node.DOCUMENT_POSITION_FOLLOWING);
  });
  assert.ok(order,"Today comes first in the rail before journey and legacy Life OS shortcuts");
  assert.equal(await page.locator('[data-testid^="orbit-module-"]').count(),9);
  assert.equal(await page.locator('[aria-roledescription="carousel"]').count(),1);
  assert.equal(await page.getByTestId("home-cosmic-shortcut").count(),0,"Cosmic stays off Home until enabled");
  assert.equal(await page.getByTestId("floating-dw-orb").count(),0,"The persistent DW tab replaces the floating widget");
  await page.evaluate(()=>localStorage.setItem("dw:lastRoute:owner-review-fixture","/workout"));
  await page.goto(origin+"/");
  await page.waitForURL("**/command-center");
  await openHomeShortcuts();
  assert.equal(await page.getByTestId("connection-status").count(),0);
  await context.setOffline(true);
  await page.getByTestId("connection-status").waitFor();
  assert.match(await page.getByTestId("connection-status").textContent(),/You’re offline/);
  await context.setOffline(false);
  await page.getByTestId("connection-status").waitFor({state:"detached"});
  const greeting=page.getByTestId("text-greeting");
  const beforeScroll=await greeting.evaluate(heading=>heading.getBoundingClientRect().top);
  const homeScroll=page.getByTestId("home-scroll-region");
  await homeScroll.evaluate(region=>{region.scrollTop=region.scrollHeight;});
  assert.ok(await homeScroll.evaluate(region=>region.scrollTop>0),"Home content is scrollable");
  assert.equal(await greeting.evaluate(heading=>heading.getBoundingClientRect().top),beforeScroll);
  await homeScroll.evaluate(region=>{region.scrollTop=0;});
  await page.getByRole("button",{name:"Search DWAI"}).click();
  const searchDialog=page.getByRole("dialog",{name:"Search DWAI"});
  const searchInput=searchDialog.getByRole("searchbox",{name:"Features, settings, and saved tasks"});
  await searchInput.fill("quiet mode");
  assert.equal(await searchDialog.getByRole("link",{name:"Support & quiet mode",exact:true}).getAttribute("href"),"/my-plan?view=support");
  await searchInput.fill("practice appointment");
  await searchDialog.getByRole("button",{name:"Search my tasks"}).click();
  await searchDialog.getByRole("link",{name:savedTask.title}).click();
  await page.waitForURL("**/tasks?selected=practice-task");
  const taskCard=page.getByTestId("card-task-practice-task");
  await taskCard.getByRole("button",{name:`Complete ${savedTask.title}`}).waitFor();
  assert.equal(await taskCard.evaluate(element=>element===document.activeElement),true,"Search opens the selected task");
  await page.goto(origin+"/tasks?selected=foreign-task");
  await page.getByText("That task isn’t available in your account.",{exact:true}).waitFor();
  await page.getByRole("button",{name:"Add task",exact:true}).click();
  await page.getByLabel("Task name",{exact:true}).fill("Prepare meeting notes");
  await page.getByRole("button",{name:"Save task",exact:true}).click();
  await page.getByRole("button",{name:"Complete Prepare meeting notes",exact:true}).click();
  await page.getByRole("button",{name:"Reopen Prepare meeting notes",exact:true}).waitFor();
  await page.reload();
  await page.getByRole("button",{name:"Reopen Prepare meeting notes",exact:true}).waitFor();
  await page.getByTestId("nav-dashboard").click();
  const homeDetails = page.getByTestId("home-daily-details").locator("summary");
  assert.equal(await page.getByTestId("section-feeling-chips").isVisible(), false);
  await homeDetails.click();
  assert.ok(await page.getByTestId("section-feeling-chips").isVisible());
  const discover=page.getByTestId("home-discovery-disclosure");
  await discover.locator(":scope > summary").click();
  assert.ok(await discover.evaluate(element=>element.open));
  assert.equal(await page.locator('[aria-roledescription="carousel"]').count(),1);
  await discover.locator(":scope > summary").click();
  await homeDetails.click();
  const tabs=page.getByTestId("nav-bottom").getByRole("link");
  assert.deepEqual(await tabs.allTextContents(),["Calendar","My Life","Home","DW","Explore"]);
  await page.setViewportSize({width:320,height:720});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const labelsFit=await tabs.evaluateAll(buttons=>buttons.every(button=>{
    const label=button.lastElementChild;
    const range=document.createRange();
    range.selectNodeContents(label);
    return range.getClientRects().length===1 && label.getBoundingClientRect().width<=button.getBoundingClientRect().width;
  }));
  assert.ok(labelsFit,"All five labels fit on a single line at 320px");
  await page.setViewportSize({width:390,height:844});
  await homeScroll.evaluate(region=>{region.scrollTop=0;});
  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Refined_Dashboard.png")});
  await page.getByRole("button",{name:"Next card: For you, from DW"}).click();
  await page.waitForFunction(()=>document.querySelector('[aria-label="For you, from DW cards"]').scrollLeft>0);
  await page.getByRole("button",{name:"Previous card: For you, from DW"}).click();
  await openLifeAreas();
  await page.getByTestId("orbit-module-body").click();
  await page.getByRole("heading",{name:"My Body",exact:true}).waitFor();
  assert.ok(await page.getByRole("link",{name:"Meal prep",exact:true}).isVisible());
  assert.match(page.url(),/view=areas&area=body/);
  await page.reload();
  await page.getByRole("heading",{name:"My Body",exact:true}).waitFor();
  await page.getByTestId("nav-shortcuts").click();
  await page.getByTestId("my-life-section-focus-points").waitFor();
  assert.equal(await page.getByTestId("floating-dw-orb").count(),0,"Plan content is unobstructed by the floating orb");
  assert.ok(await page.getByRole("button",{name:"With DW",exact:true}).isVisible());
  assert.ok(await page.getByRole("button",{name:"Ask DW anything",exact:true}).isVisible());
  await page.getByTestId("my-life-section-projects").waitFor();
  await page.getByTestId("transformation-entry-plan").waitFor();
  const week=page.getByTestId("master-plan-week");
  assert.ok(await week.getByText("Your saved week").isVisible());
  await week.getByText("No activities or milestones are scheduled for this week.",{exact:true}).waitFor();
  assert.ok(await page.getByText("Build a steady practice",{exact:true}).first().isVisible());

  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Master_Life_Plan.png")});
  await page.getByTestId("master-plan-view-areas").click();
  await page.getByRole("heading",{name:"My life areas",exact:true}).waitFor();
  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Master_Life_Areas.png")});
  await page.getByTestId("master-plan-view-library").click();
  assert.ok(await page.getByRole("navigation",{name:"Master Life Plan views"}).evaluate(el=>el.getBoundingClientRect().width>=innerWidth-40),"Library retains full content width");
  assert.ok(await page.getByRole("link",{name:"Saved knowledge",exact:true}).isVisible());
  await page.getByLabel("Search saved knowledge").fill("practice milestone");
  await page.getByRole("button",{name:"Search saved records"}).click();
  await page.getByRole("link",{name:"Finished practice milestone",exact:true}).waitFor();
  assert.equal(await page.getByRole("link",{name:"Finished practice milestone",exact:true}).getAttribute("href"),"/plans/p1");
  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Master_Life_Library.png")});
  await page.getByTestId("master-plan-view-review").click();
  assert.ok(await page.getByRole("navigation",{name:"Master Life Plan views"}).evaluate(el=>el.getBoundingClientRect().width>=innerWidth-40),"Review retains full content width");
  assert.ok(await page.getByRole("link",{name:"Support preferences and quiet mode",exact:true}).isVisible());
  await page.getByTestId("master-plan-week-review").getByText("Finished practice milestone",{exact:true}).waitFor();
  await page.getByTestId("dw-work-status").getByText("Awaiting approval",{exact:true}).waitFor();
  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Master_Life_Review.png")});
  await page.getByTestId("nav-dashboard").click();
  await openHomeShortcuts();
  await nav.getByRole("link",{name:/Support preferences/}).click();
  await page.getByText("How should DW help you switch activities?",{exact:true}).waitFor();
  assert.ok(await page.getByLabel("Quiet mode until I turn it off").isVisible());
  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Refined_Support.png")});
  await page.goto(origin+"/shared-attention");
  await page.getByText("Shared Attention",{exact:true}).first().waitFor();
  assert.ok(await page.getByRole("link",{name:"Explore The Current"}).isVisible(),"Safe feature-gated fallback");
  assert.equal(await page.getByText("Page Not Found",{exact:true}).count(),0);
  await page.goto(origin+"/command-center");
  const pin=page.getByLabel("Preferred first home card");
  async function openHomeCardPreferences(){
    if(!(await pin.isVisible())) await page.getByTestId("home-card-preferences").locator(":scope > summary").click();
    await pin.waitFor();
  }
  await openHomeCardPreferences();
  await pin.selectOption("work");
  assert.equal(await page.locator('[data-testid^="home-rail-card-"]').first().getAttribute("data-testid"),"home-rail-card-work");
  await page.reload();
  await openHomeCardPreferences();
  assert.equal(await pin.inputValue(),"work");
  await pin.selectOption("");
  api["/api/life-os/together"]={revision:2,session:begin(starter("clean"))};
  api["/api/transitions"].next=null;
  await page.reload();
  await page.getByTestId("home-rail-card-resume").waitFor();
  assert.equal(await page.locator('[data-testid^="home-rail-card-"]').first().getAttribute("data-testid"),"home-rail-card-resume");
  await page.getByRole("button",{name:"Resume with DW",exact:true}).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await openHomeCardPreferences();
  await pin.selectOption("work");
  // Quiet is a fixture preference, not a write to a real account.
  support.interaction.quiet={enabled:true,until:null,keepScheduleReminders:false,keepCustomReminders:false};
  api["/api/wellness-preferences"]={astrologyEnabled:true};
  await page.reload();
  await page.getByTestId("home-quiet-rail").waitFor();
  assert.equal(await page.getByTestId("home-dw-carousel").isVisible(),false);
  const cosmicShortcut=page.getByTestId("home-cosmic-shortcut");
  await openLifeAreas();
  await cosmicShortcut.waitFor();
  assert.equal(await cosmicShortcut.getAttribute("href"),"/cosmic","Opted-in Cosmic remains a manual shortcut in quiet mode");
  assert.ok(await page.getByRole("link",{name:"My schedule",exact:true}).isVisible());
  await page.getByText("Open my cards",{exact:true}).click();
  assert.ok(await page.getByTestId("home-dw-carousel").isVisible());
  await page.goto(origin+"/app-tour");
  await page.getByRole("button",{name:/Take the Guided Tour/}).click();
  const tour=page.getByRole("dialog",{name:"Guided app tour"});
  await tour.waitFor();
  await tour.getByRole("button",{name:"Skip tour",exact:true}).click();
  await tour.waitFor({state:"hidden"});
  await page.waitForURL("**/command-center");
  support.interaction.quiet.enabled=false;
  api["/api/auth/me"]={user:{id:"second-owner-fixture",email:"second@example.test",firstName:"Second",onboardingCompleted:true}};
  api["/api/wellness-preferences"]=null;
  api["/api/life-os/together"]={revision:0,session:null};
  api["/api/operating-cycle"]=buildOperatingCycle({...cycleInput,profile:null,projects:[],milestones:[],habitLogs:[],habits:[],goals:[]},Date.now(),"America/Los_Angeles");
  await Promise.all([page.waitForResponse(isWellnessResponse),page.reload()]);
  await openHomeCardPreferences();
  assert.equal(await pin.inputValue(),"","Pin preference is owner scoped");
  assert.equal(await page.getByTestId("home-rail-card-resume").count(),0);
  assert.equal(await cosmicShortcut.count(),0,"An account without preferences has no Cosmic shortcut");
  await openLifeAreas();
  await page.getByTestId("orbit-module-identity").click();
  assert.equal(await page.getByRole("link",{name:"Cosmic Hub",exact:true}).getAttribute("href"),"/cosmic","My Identity still offers direct Cosmic access");
  await page.getByTestId("nav-shortcuts").click();
  await page.getByTestId("master-plan-week").getByText("No activities or milestones are scheduled for this week.",{exact:true}).waitFor();
  assert.equal(await page.getByText("Build a steady practice",{exact:true}).count(),0);
  await page.setViewportSize({width:1440,height:900});
  await page.getByTestId("nav-dashboard").click();
  await page.getByTestId("home-dw-carousel").waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"Desktop home does not overflow horizontally");
  await page.screenshot({animations:"disabled",path:resolve(out,"DWAI_Desktop_Home.png")});
  await page.goto(origin + "/daily-schedule?date=2027-01-08&selected=event-future");
  await page.getByRole("dialog").getByText("Practice calendar handoff", { exact:true }).waitFor();
  await page.getByRole("dialog").getByRole("button", { name:"Do this with DW" }).click();
  const guided = page.getByRole("dialog", { name:"Do it with DW" });
  await guided.getByTestId("scheduled-first-step").waitFor();
  assert.equal(await guided.getByTestId("scheduled-first-step").textContent(),"Set out a notebook.");
  await guided.getByText("Review steps", { exact:true }).click();
  assert.ok(await guided.getByText("Review one practice example.", { exact:true }).isVisible());
  assert.equal(errors.length,0,errors.join("; "));
  console.log("PASS: compiled mobile UI, nine orbit links, 320px single-line five-tab shell, cold Home, offline recovery, stationary greeting, exact task search, mocked task write/readback, quiet-mode tour replay, carousel interaction, refreshed area context, Master Life Plan views, preserved Life OS shortcuts, direct quiet-mode settings, Shared Attention disabled fallback, weekly outcomes, saved search, ranked/pinned carousel, session resume, quiet visibility and owner-specific pin, optional Cosmic, calendar event handoff; all real network mutations blocked");
  }
} finally { await browser.close(); }
