// Standalone, no API calls or DB: node --test scripts/test-transformation.cjs
const assert = require("node:assert/strict");
const { test, after } = require("node:test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "dw-test-journey-"));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
for (const name of ["shared/transformation", "server/lib/transformation-service", "server/feed-engine"]) {
  const out = ts.transpileModule(fs.readFileSync(path.join(root, name + ".ts"), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    reportDiagnostics: true,
  });
  assert.equal(out.diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error).length, 0);
  const file = path.join(tmp, name + ".js");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out.outputText);
}
const { lessonForDay, parseJourneyCommand, journeyView, journeyPrompt, journeyChatUrl } = require(path.join(tmp, "shared/transformation"));
const { executeJourneyCommand } = require(path.join(tmp, "server/lib/transformation-service"));
const { rankFeedItems } = require(path.join(tmp, "server/feed-engine"));

function setUp() {
  const rows = new Map();
  const store = {
    async read(id) { return rows.has(id) ? { ...rows.get(id) } : null; },
    async start(id) { if (!rows.has(id)) rows.set(id, { status: "active", completedDays: 0 }); },
    async setStatus(id, from, to) { const row = rows.get(id); if (row?.status === from) row.status = to; },
    async complete(id, day) {
      const row = rows.get(id);
      if (row?.status === "active" && row.completedDays === day - 1) {
        row.completedDays = day;
        if (day === 90) row.status = "completed";
      }
    },
  };
  return { rows, run: (command, id = "user-a") => executeJourneyCommand(store, id, command) };
}
test("90 distinct daily lessons, 30 in each phase, all with practice and reflection", () => {
  const lessons = Array.from({ length: 90 }, (_, i) => lessonForDay(i+1));
  assert.equal(new Set(lessons.map(l => l.title)).size, 90);
  lessons.forEach((l, i) => {
    assert.equal(l.day, i+1);
    assert.ok(l.concept && l.practice && l.reflection && l.zone && l.searchTerms);
    assert.equal(l.phase, i < 30 ? "Understand" : i < 60 ? "Practice" : "Sustain");
  });
  for (const n of [-1, 0, 91, 1.5, NaN]) assert.equal(lessonForDay(n), null);
});
test("plain chat requests recognized without treating questions, negation or quotes as consent", () => {
  assert.deepEqual(parseJourneyCommand("DW, Start my 90-day transformation!"), { kind: "start" });
  assert.deepEqual(parseJourneyCommand("What's my lesson today?"), { kind: "lesson" });
  assert.deepEqual(parseJourneyCommand("I completed day 12."), { kind: "complete", day: 12 });
  assert.deepEqual(parseJourneyCommand("I finished today's lesson"), { kind: "complete-unspecified" });
  for (const message of ["How do I start my 90-day journey?", "Don't start my 90-day transformation", "If I completed day 12", 'I read "I completed day 12"', "I completed day 12 but I'm not sure", "Teach me about budgeting"]) {
    assert.equal(parseJourneyCommand(message), null, message);
  }
});
test("explicit start, lesson view and repeated start do not advance progress", async () => {
  const { run } = setUp();
  assert.equal((await run({ kind: "lesson" })).journey, null);
  const started = await run({ kind: "start" });
  assert.equal(started.journey.lesson.day, 1);
  assert.match(started.response, /Day 1 of 90/);
  assert.equal((await run({ kind: "start" })).actionsTaken.length, 0);
  assert.equal((await run({ kind: "lesson" })).journey.completedDays, 0);
  assert.equal((await run({ kind: "status" }, "user-b")).journey, null);
});
test("retries, concurrent completion, invalid future days and unnumbered completion do not skip", async () => {
  const { run } = setUp();
  await run({ kind: "start" });
  assert.equal((await run({ kind: "complete", day: 2 })).journey.completedDays, 0);
  assert.equal((await run({ kind: "complete-unspecified" })).journey.completedDays, 0);
  assert.equal((await run({ kind: "complete", day: 91 })).journey.completedDays, 0);
  const results = await Promise.all([run({ kind: "complete", day: 1 }), run({ kind: "complete", day: 1 })]);
  assert.ok(results.every(r => r.journey.completedDays === 1));
  assert.equal((await run({ kind: "complete", day: 1 })).journey.completedDays, 1);
  assert.equal((await run({ kind: "lesson" })).journey.lesson.day, 2);
});
test("pause and resume retain day and prevent unapproved completion", async () => {
  const { run } = setUp();
  await run({ kind: "start" });
  await run({ kind: "complete", day: 1 });
  assert.equal((await run({ kind: "pause" })).journey.status, "paused");
  assert.equal((await run({ kind: "complete", day: 2 })).journey.completedDays, 1);
  assert.equal((await run({ kind: "resume" })).journey.lesson.day, 2);
});
test("finishes at 90 and shifts into maintenance, never day 91", async () => {
  const { run } = setUp();
  await run({ kind: "start" });
  for (let day=1; day<=90; day++) await run({ kind: "complete", day });
  const result = await run({kind:"status"});
  assert.deepEqual(result.journey, { status:"completed", completedDays:90, lesson:null });
  assert.equal((await run({kind:"resume"})).journey.status,"completed");
  assert.equal(journeyPrompt(result.journey),"");
});
test("context is tied to stored state; prefilled chat is editable rather than automatically sent", () => {
  assert.equal(journeyPrompt(null), "");
  assert.equal(journeyPrompt(journeyView("paused", 4)), "");
  assert.match(journeyPrompt(journeyView("active", 4)), /current day 5/);
  const url = new URL(journeyChatUrl('Teach me "values" & choices', "current"), "https://example.test");
  assert.equal(url.pathname, "/talk");
  assert.equal(url.searchParams.get("prefill"), 'Teach me "values" & choices');
});
test("feed preserves recreational/social items and gives actual lesson-related content a reason", () => {
  const zones = Object.fromEntries(["physical","mental","spiritual","financial","relationships","career","learning","environment","creativity","fun","community","rest","identity"].map(z=>[z,{level:3,trend:"steady"}]));
  const context = { currents:{}, zones, cosmicWeather:{activeCurrents:[]}, decisionCompass:"Gut", interests:{deepDives:[],currentObsessions:[],popCulture:[],spiritualCuriosity:[]} };
  const items = [
    {id:"goal",title:"Values and goals",type:"article",category:"identity"},
    {id:"unrelated",title:"A new cooking method",type:"article",category:"nutrition"},
    {id:"joy",title:"A playful meme",type:"meme",category:"fun"},
    {id:"community",title:"Community ideas",type:"article",category:"community"}
  ].map((x,i)=>({...x,description:"",source:"Example",duration:null,thumbnail:null,url:"https://example.test/"+x.id,route:null,createdAt:"2026-01-0"+(i+1)}));
  const result=rankFeedItems(items,{context,journeyFocus:lessonForDay(1),query:"",filter:"all",sort:"relevant",offset:0,limit:10});
  assert.match(result.items.find(x=>x.id==="goal").whyForYou,/current journey theme/);
  assert.equal(result.items.length,4);
  assert.ok(result.items.some(x=>x.streamBucket==="recreational"));
  assert.ok(result.items.some(x=>x.streamBucket==="social"));
  const found=rankFeedItems(items,{context,journeyFocus:lessonForDay(1),query:"cooking",filter:"all",sort:"relevant",offset:0,limit:10});
  assert.deepEqual(found.items.map(x=>x.id),["unrelated"]);
  const latest=rankFeedItems(items,{context,journeyFocus:lessonForDay(1),query:"",filter:"all",sort:"latest",offset:0,limit:10});
  assert.deepEqual(latest.items.map(x=>x.id),["community","joy","unrelated","goal"]);
});
