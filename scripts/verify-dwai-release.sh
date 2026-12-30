#!/usr/bin/env bash
# Explicit local-only release candidate gate. Never installs, deploys, pushes,
# calls paid models, or changes a production DB. Run against a fresh disposable DB.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DWAI_CYCLE_TEST_DB_URL:?Set a disposable local PostgreSQL URL.}"
: "${DWAI_DISPOSABLE_DB:?Set DWAI_DISPOSABLE_DB=YES only for a disposable test database.}"
node --input-type=commonjs -e '
 const u=new URL(process.env.DWAI_CYCLE_TEST_DB_URL);
 if(process.env.DWAI_DISPOSABLE_DB!=="YES"||!["127.0.0.1","localhost"].includes(u.hostname)||u.username!=="dwai_test"||!/^\/dwai_[a-z0-9_]+$/.test(u.pathname)||!["postgres:","postgresql:"].includes(u.protocol))throw Error("Refusing non-disposable database.");
'
export DATABASE_URL="$DWAI_CYCLE_TEST_DB_URL"
# No live provider configuration is allowed; connector tests opt in only to
# their own mocked transports. Paid model fallback is a local unreachable URL.
unset DW_KNOWLEDGE_ENABLED DW_CALENDAR_ENABLED DW_EXECUTION_GATEWAY_ENABLED DW_EXECUTION_GATEWAY_ZERO_COST DW_KNOWLEDGE_ZERO_COST
export OPENAI_API_KEY=local-test-placeholder OPENAI_BASE_URL=http://127.0.0.1:1/v1 AI_INTEGRATIONS_OPENAI_API_KEY=local-test-placeholder AI_INTEGRATIONS_OPENAI_BASE_URL=http://127.0.0.1:1/v1
node --input-type=commonjs -e '
 const {Client}=require("pg");const c=new Client({connectionString:process.env.DATABASE_URL});(async()=>{await c.connect();const q=await c.query("SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema=\x27public\x27");if(q.rows[0].count!==0)throw Error("Refusing to overwrite nonempty test database.");await c.end()})().catch(e=>{console.error(e.message);process.exit(1)})
'
for bin in drizzle-kit vitest tsc; do test -x "node_modules/.bin/$bin" || { echo "Install dependencies separately before running this gate."; exit 1; }; done
git diff --check
node_modules/.bin/drizzle-kit push --force
node --input-type=commonjs -e '
 const {Client}=require("pg"),fs=require("fs");const c=new Client({connectionString:process.env.DATABASE_URL});(async()=>{await c.connect();for(let pass=0;pass<2;pass++)for(const f of fs.readdirSync("migrations").sort().filter(f=>/^0049_|^0050_|^0051_|^0052_|^0053_|^0054_|^0055_|^0056_/.test(f)))await c.query(fs.readFileSync("migrations/"+f,"utf8"));await c.end()})().catch(e=>{console.error(e.message);process.exit(1)})
'
npm run check
node_modules/.bin/vitest run --maxWorkers="${DWAI_TEST_WORKERS:-1}" --minWorkers=1
node --test scripts/test-adaptive-transitions.cjs scripts/test-transformation.cjs
node --import tsx script/build.ts
# Exercise the compiled server, not an Express test-auth stub. A sterile
# environment prevents provider credentials or background TTS spend.
HTTP_PORT=55440
HTTP_ORIGIN="http://127.0.0.1:$HTTP_PORT"
SERVER_LOG="$(mktemp)"
env -i HOME="$HOME" PATH="$PATH" LD_LIBRARY_PATH="${LD_LIBRARY_PATH:-}" DATABASE_URL="$DATABASE_URL" SESSION_SECRET=disposable-release-local-only NODE_ENV=production PORT="$HTTP_PORT" OPENAI_API_KEY=local-test-placeholder OPENAI_BASE_URL=http://127.0.0.1:1/v1 AI_INTEGRATIONS_OPENAI_API_KEY=local-test-placeholder AI_INTEGRATIONS_OPENAI_BASE_URL=http://127.0.0.1:1/v1 MEDITATION_AUDIO_PREWARM=0 DWAI_CHAT_LOCAL_ONLY=1 node dist/index.cjs >"$SERVER_LOG" 2>&1 &
SERVER_PID=$!
cleanup_http() {
  # Give the scheduler's SIGTERM lease release a short grace period.
  # Its interval timers can keep the disposable process alive indefinitely.
  kill -TERM "$SERVER_PID" 2>/dev/null || true
  for _ in $(seq 1 12); do
    kill -0 "$SERVER_PID" 2>/dev/null || break
    sleep 0.25
  done
  kill -KILL "$SERVER_PID" 2>/dev/null || true
  wait "$SERVER_PID" 2>/dev/null || true
  rm -f "$SERVER_LOG"
}
trap cleanup_http EXIT
ready=0
for _ in $(seq 1 60); do
  kill -0 "$SERVER_PID" 2>/dev/null || { echo "Compiled server exited during startup; inspect local configuration."; exit 1; }
  if curl -fsS "$HTTP_ORIGIN/api/csrf-token" >/dev/null 2>&1; then ready=1; break; fi
  sleep 1
done
test "$ready" = 1 || { echo "Compiled server did not become ready."; exit 1; }
DWAI_HTTP_ORIGIN="$HTTP_ORIGIN" node scripts/verify-dwai-http.mjs
if [[ "${DWAI_BROWSER_ACCEPTANCE:-0}" = "1" ]]; then
  DWAI_HTTP_ORIGIN="http://localhost:$HTTP_PORT" node scripts/verify-dwai-browser.mjs
else
  echo "Browser UAT not requested. Set DWAI_BROWSER_ACCEPTANCE=1 with a locally provisioned Chromium."
fi
cleanup_http
trap - EXIT
echo "LOCAL RELEASE GATES PASSED. No production, live vendor, device or deployment verification is implied."
