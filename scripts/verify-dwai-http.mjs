/** Authenticated HTTP walkthrough of a locally running production build.
 * Run only against a disposable DB and a sterile, provider-disabled server.
 * No data, secrets, or private fixture contents are printed.
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
const origin = new URL(process.env.DWAI_HTTP_ORIGIN ?? "http://127.0.0.1:55440");
const db = new URL(process.env.DATABASE_URL ?? "postgres://invalid");
if (process.env.DWAI_DISPOSABLE_DB !== "YES" ||
    !["127.0.0.1", "localhost"].includes(origin.hostname) ||
    !["127.0.0.1", "localhost"].includes(db.hostname) ||
    db.username !== "dwai_test" || !/^\/dwai_[a-z0-9_]+$/.test(db.pathname) ||
    origin.protocol !== "http:" || origin.pathname !== "/") {
  throw new Error("Refusing non-disposable test environment.");
}

function client() {
  const cookies = new Map();
  let csrf;
  async function request(path, method = "GET", body, expected = 200) {
    const url = new URL(path, origin);
    if (url.origin !== origin.origin) throw new Error("Nonlocal request refused");
    const response = await fetch(url, {
      method, redirect: "manual", signal: AbortSignal.timeout(20_000),
      headers: {
        "x-forwarded-proto": "https",
        ...(cookies.size ? {cookie: [...cookies].map(([k,v]) => `${k}=${v}`).join("; ")} : {}),
        ...(csrf ? {"x-csrf-token": csrf} : {}),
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
      const result = await request("/api/auth/register", "POST", {
        email: `walkthrough-${randomUUID()}@example.test`, password: "SyntheticOnlyPassw0rd!",
      }, [200,201]);
      // Verify the real session cookie, not a test-auth bypass.
      const auth = await request("/api/auth/me");
      assert.ok(result.user?.id && auth.user?.id === result.user.id, "Registration session not confirmed");
    },
  };
}
const anonymous = client();
await anonymous.request("/api/life-os", "GET", undefined, 401);
await anonymous.request("/api/knowledge", "GET", undefined, 401);
const newcomer = client(), owner = client();
await newcomer.register();
await owner.register();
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

if (process.env.DWAI_PRIVATE_FIXTURE) {
  const bundle = JSON.parse(readFileSync(process.env.DWAI_PRIVATE_FIXTURE,"utf8"));
  const p = await owner.request("/api/life-os/preview", "POST", bundle);
  await owner.request("/api/life-os/import", "POST", {bundle, digest:p.digest,expectedRevision:p.expectedRevision,carryExisting:false});
  const imported = await owner.request("/api/life-os");
  assert.equal(imported.profile.bundle.lessons.length, 90);
  assert.equal(imported.journey.completedDays, 0);
  assert.ok(imported.profile.bundle.calendar.events.length > 300);
  assert.ok(imported.journey.lesson.title === bundle.lessons.find(l=>l.day === imported.journey.lesson.day)?.title, "Lesson differs from imported source");
  const today = new Intl.DateTimeFormat("en-CA",{timeZone:bundle.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
  const agenda = await owner.request("/api/operating-cycle/agenda?date="+today+"&timezone="+encodeURIComponent(bundle.timezone));
  assert.ok(Array.isArray(agenda.items), "Schedule response missing items");
  assert.equal((await newcomer.request("/api/life-os")).profile, null);
  assert.equal(await newcomer.request("/api/life-os/export"), null);
  console.log("PASS: owner-approved 90-lesson import, current lesson, schedule endpoint and private account separation");
}
console.log("HTTP WALKTHROUGH PASSED (not interactive browser, device, vendor or deployment verification).");
