#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${DWAI_CYCLE_TEST_DB_URL:?Supply an isolated empty local PostgreSQL database.}"
: "${DWAI_DISPOSABLE_DB:?Set DWAI_DISPOSABLE_DB=YES for the disposable database.}"
export DATABASE_URL="$DWAI_CYCLE_TEST_DB_URL"
day_port="${DWAI_DAY_TEST_HTTP_PORT:-55470}"
[[ "$day_port" =~ ^[1-9][0-9]{3,4}$ ]] || exit 1
export DWAI_HTTP_ORIGIN="http://localhost:$day_port"
node --input-type=commonjs - <<'JS'
const {Client}=require("pg");
const url=new URL(process.env.DATABASE_URL);
if(process.env.DWAI_DISPOSABLE_DB!=="YES"||!["127.0.0.1","localhost"].includes(url.hostname)||
   url.username!=="dwai_test"||!/^\/dwai_[a-z0-9_]+$/.test(url.pathname)) throw Error("Refusing non-disposable database.");
const client=new Client({connectionString:process.env.DATABASE_URL});
(async()=>{
  await client.connect();
  try {
    const result=await client.query("SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema='public'");
    if(result.rows[0].count!==0)throw Error("Refusing a nonempty database.");
  } finally { await client.end(); }
})().catch(error=>{console.error(error.message);process.exit(1);});
JS
node_modules/.bin/drizzle-kit push --force
if [[ "${DWAI_DAY_USE_BUILT:-0}" != 1 ]]; then
  node --import tsx script/build.ts
fi
day_dir="$(mktemp -d /tmp/dwai-day.XXXXXX)"
export DWAI_DAY_CLOCK_FILE="$day_dir/clock"
node -p 'Date.parse("2026-12-30T07:10:00-08:00")' > "$DWAI_DAY_CLOCK_FILE"

env -i "HOME=$HOME" "PATH=$PATH" "DATABASE_URL=$DATABASE_URL" DWAI_DISPOSABLE_DB=YES \
  "DWAI_DAY_CLOCK_FILE=$DWAI_DAY_CLOCK_FILE" NODE_ENV=production "PORT=$day_port" DWAI_BIND_HOST=127.0.0.1 \
  SESSION_SECRET=local-fictional-day-test-only DWAI_CHAT_LOCAL_ONLY=1 MEDITATION_AUDIO_PREWARM=0 \
  OPENAI_API_KEY=local-test-placeholder OPENAI_BASE_URL=http://127.0.0.1:1/v1 \
  AI_INTEGRATIONS_OPENAI_API_KEY=local-test-placeholder AI_INTEGRATIONS_OPENAI_BASE_URL=http://127.0.0.1:1/v1 \
  node --require ./scripts/day-test-clock.cjs "${DWAI_TEST_DIST_ENTRY:-dist/index.cjs}" > "$day_dir/server.log" 2>&1 &
day_pid=$!
cleanup() {
  kill -TERM "$day_pid" 2>/dev/null || true
  for _ in {1..8}; do
    kill -0 "$day_pid" 2>/dev/null || break
    sleep 0.25
  done
  kill -KILL "$day_pid" 2>/dev/null || true
  wait "$day_pid" 2>/dev/null || true
  rm -rf "$day_dir"
}
trap cleanup EXIT
for _ in {1..40}; do
  if curl --noproxy '*' -fsS "$DWAI_HTTP_ORIGIN/api/csrf-token" >/dev/null 2>&1; then
    node scripts/verify-dwai-day.mjs
    if [[ "${DWAI_LAKE_ACCEPTANCE:-0}" == "1" ]]; then
      node scripts/verify-dwai-lake.mjs
    fi
    exit
  fi
  kill -0 "$day_pid" 2>/dev/null || break
  sleep 1
done
tail -30 "$day_dir/server.log"
exit 1
