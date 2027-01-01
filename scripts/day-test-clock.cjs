// Preload in the disposable child server only.
const fs = require("node:fs");
if (process.env.DWAI_DISPOSABLE_DB !== "YES" ||
    !/^\/tmp\/dwai-day\.[\w-]+\/clock$/.test(process.env.DWAI_DAY_CLOCK_FILE ?? "")) {
  throw new Error("Isolated DWAI day test clock required.");
}
const NativeDate = Date;
const now = () => {
  const timestamp = Number(fs.readFileSync(process.env.DWAI_DAY_CLOCK_FILE, "utf8"));
  if (!Number.isFinite(timestamp) || timestamp < 1_000_000_000_000) throw new Error("Invalid day test clock.");
  return timestamp;
};
function TestDate(...args) {
  if (!new.target) return new NativeDate(now()).toString();
  return Reflect.construct(NativeDate, args.length ? args : [now()], new.target);
}
Object.setPrototypeOf(TestDate, NativeDate);
TestDate.prototype = NativeDate.prototype;
TestDate.now = now;
global.Date = TestDate;
