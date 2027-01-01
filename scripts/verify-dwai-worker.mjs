// A disposable browser profile with the real compiled service worker enabled.
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://localhost:55440");
const db = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
if (process.env.DWAI_DISPOSABLE_DB !== "YES" || !["127.0.0.1","localhost"].includes(origin.hostname) ||
    !["127.0.0.1","localhost"].includes(db.hostname) || db.username !== "dwai_test" ||
    !/^\/dwai_[a-z0-9_]+$/.test(db.pathname) || origin.protocol !== "http:") throw Error("Disposable local environment required.");
const browser = await chromium.launch({
  executablePath:process.env.DWAI_CHROMIUM_PATH || undefined,
  args:["--disable-dev-shm-usage","--disable-gpu"]
});
try {
  const context=await browser.newContext({baseURL:origin.origin, viewport:{width:390,height:844}, serviceWorkers:"allow"});
  await context.route("**/*",r=>new URL(r.request().url()).origin===origin.origin?r.continue():r.abort());
  await context.addInitScript(()=>{
    localStorage.setItem("dw_terms_accepted","true");
    sessionStorage.setItem("dw:splash_seen","1");
  });
  const page=await context.newPage();
  page.setDefaultTimeout(15000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("/login");
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
  const listing=()=>page.evaluate(async()=>{
    const keys=await caches.keys();
    return (await Promise.all(keys.map(async k=>(await (await caches.open(k)).keys()).map(r=>r.url)))).flat();
  });
  await page.evaluate(async()=>{
    for(const path of ["/api/auth/me","/home-scene/morning.webp","/favicon.png?token=fixture","/accountability/accept-invite/fixture"]){
      await fetch(path).then(r=>r.arrayBuffer());
    }
  });
  const urls=await listing();
  assert.ok(urls.some(x=>x.endsWith("/index.html")));
  assert.ok(urls.some(x=>x.endsWith("/home-scene/morning.webp")));
  assert.ok(urls.some(x=>x.includes("/assets/") && x.endsWith(".js")));
  const onlyPublic = url => {
    const u=new URL(url);
    return u.origin===origin.origin && !u.search &&
      /^\/(assets\/|home-scene\/|index\.html$|favicon\.png$|icon-(192|512)\.png$|manifest\.json$)/.test(u.pathname);
  };
  assert.ok(urls.every(onlyPublic));
  await context.setOffline(true);
  await page.goto("/my-life");
  await expect(page.getByRole("heading",{name:"Can’t verify your session"})).toBeVisible({timeout:16000});
  assert.equal(new URL(page.url()).pathname,"/my-life");
  await context.setOffline(false);
  await page.waitForURL(/voice-onboarding|onboarding|login/);
  assert.ok((await listing()).every(onlyPublic));
  assert.deepEqual(errors,[]);
  console.log("PASS worker caches public shell, scripts and lake only. API, query and invitation excluded. Offline deep link stays private. Reconnect returns to setup or login.");
} finally { await browser.close(); }
