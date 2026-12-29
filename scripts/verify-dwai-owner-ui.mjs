// Offline, mock-backed browser smoke test of the production UI. No real server,
// database, account, external media or paid provider is accessed.
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdirSync } from "node:fs";
import { resolve, extname } from "node:path";
import { chromium } from "playwright";
import { defaultSupport } from "../shared/recovery.ts";
import { journeyView } from "../shared/transformation.ts";

const origin = "https://dwai-owner-review.test";
const root = resolve("dist/public");
assert.ok(existsSync(resolve(root,"index.html")),"Build the application first");
const out = resolve(process.env.DWAI_REVIEW_SCREEN_DIR || "/tmp/dwai-owner-ui");
mkdirSync(out,{recursive:true});
const browser = await chromium.launch({ headless:true, executablePath:process.env.DWAI_CHROMIUM_PATH || "/usr/bin/chromium", args:["--no-sandbox","--disable-dev-shm-usage","--disable-gpu"] });
const context = await browser.newContext({viewport:{width:390,height:844},timezoneId:"America/Los_Angeles",serviceWorkers:"block"});
await context.addInitScript(()=>{localStorage.setItem("dw_terms_accepted","true");localStorage.setItem("dw_e2e","1");sessionStorage.setItem("dw:splash_seen","1");});
const requests=[];
const support=structuredClone(defaultSupport);
const api={
  "/api/auth/me":{user:{id:"owner-review-fixture",email:"demo@example.test",firstName:"Demo",onboardingCompleted:true}},
  "/api/recovery/support":support,
  "/api/transitions":{preferences:{enabled:false,timeZone:"America/Los_Angeles",leadMinutes:15,notificationsEnabled:false},now:null,next:{key:"synthetic-next",kind:"event",sourceId:"test",title:"Prepare dinner",start:new Date(Date.now()+3600000).toISOString(),end:new Date(Date.now()+5400000).toISOString(),recurring:false,record:{key:"synthetic-next",status:"pending",note:null,revision:0},conflicts:0},recent:null,lastReported:null,savedNotes:[],excluded:0,asOf:new Date().toISOString()},
  "/api/transformation":journeyView("active",2),
  "/api/execution/summary":{queued:0,running:0,awaitingApproval:0,blocked:0,verifiedToday:0,needsReview:0,needsRevision:0,cancelPending:0},
  "/api/whats-new/state":{seen:true},
  "/api/accountability/check-in-status":{missedYesterday:false},
  "/api/life-os/together":{session:null,history:[]},
  "/api/operating-cycle/agenda":{date:"2026-12-28",timezone:"America/Los_Angeles",items:[],uncertain:[],calendar:null},
  "/api/goals":[],"/api/habits":[],"/api/tasks":[],"/api/meal-logs":[],"/api/calendar/events":[],"/api/calendar-events":[],"/api/reminders":[],"/api/notifications":[],"/api/schedule-blocks":[],"/api/dw/followups":[],"/api/mood/today":null,
};
await context.route("**/*",async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==origin)return route.abort();
  if(url.pathname.startsWith("/api/")){
    requests.push([req.method(),url.pathname]);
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
  await page.goto(origin+"/command-center");
  await page.getByTestId("transformation-entry-today").waitFor();
  const nav=page.getByRole("navigation",{name:"Life headquarters shortcuts"});
  await nav.waitFor();
  assert.ok(await page.getByText("Now & next",{exact:true}).isVisible());
  const order=await page.evaluate(()=>({
    transition:[...document.querySelectorAll("h2,h3")].find(el=>el.textContent==="Now & next")?.getBoundingClientRect().top,
    journey:document.querySelector('[data-testid="transformation-entry-today"]').getBoundingClientRect().top,
    shortcuts:document.querySelector('[data-testid="life-hq-shortcuts"]').getBoundingClientRect().top
  }));
  assert.ok(order.transition < order.journey && order.journey < order.shortcuts,"Today is above journey and Life OS shortcuts");
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  await page.screenshot({path:resolve(out,"DWAI_Refined_Dashboard.png")});
  await nav.getByRole("link",{name:/Support preferences/}).click();
  await page.getByText("How should DW help you switch activities?",{exact:true}).waitFor();
  assert.ok(await page.getByLabel("Quiet mode until I turn it off").isVisible());
  await page.screenshot({path:resolve(out,"DWAI_Refined_Support.png")});
  await page.goto(origin+"/shared-attention");
  await page.getByText("Shared Attention",{exact:true}).first().waitFor();
  assert.ok(await page.getByRole("link",{name:"Explore The Current"}).isVisible(),"Safe feature-gated fallback");
  assert.equal(await page.getByText("Page Not Found",{exact:true}).count(),0);
  assert.equal(errors.length,0,errors.join("; "));
  console.log("PASS: compiled mobile UI, Today-first order, Life OS navigation, direct quiet-mode settings, Shared Attention disabled fallback; all network mutations blocked");
} finally { await browser.close(); }
