#!/usr/bin/env bash
# Start a private, disposable DWAI test. Run in a separate test checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077

usage() {
  echo "Usage: bash scripts/start-dwai-iphone-test.sh --ios <Mac private IPv4 address>"
  echo "       bash scripts/start-dwai-iphone-test.sh --check 127.0.0.1"
  exit 2
}

prepare_ios=0
[[ $# == 2 ]] || usage
case "$1" in
  --ios) prepare_ios=1 ;;
  --check) [[ "$2" == "127.0.0.1" ]] || usage ;;
  *) usage ;;
esac
address="$2"
web_port="${DWAI_TEST_WEB_PORT:-55443}"
db_port="${DWAI_TEST_DB_PORT:-55439}"
for port in "$web_port" "$db_port"; do
  [[ "$port" =~ ^[1-9][0-9]{3,4}$ ]] && (( port >= 1024 && port <= 65535 )) || usage
done
[[ "$web_port" != "$db_port" ]] || usage
for command in node initdb pg_ctl openssl curl; do
  command -v "$command" >/dev/null || { echo "Missing $command. See the first iPhone test in the release checklist."; exit 1; }
done
node -e '
  const {isIPv4} = require("node:net");
  const [address, ios] = process.argv.slice(1);
  const privateAddress = /^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(address);
  if (!isIPv4(address) || !(privateAddress || (ios === "0" && address === "127.0.0.1"))) {
    console.error("Use a private IPv4 address assigned to this computer. The iPhone needs the Mac LAN address.");
    process.exit(1);
  }
' "$address" "$prepare_ios"
for file in .env .env.local .env.production .env.production.local; do
  [[ ! -e "$file" ]] || { echo "Use a fresh test checkout without $file."; exit 1; }
done
[[ -x node_modules/.bin/drizzle-kit ]] || { echo "Run npm ci in the test checkout first."; exit 1; }
if [[ "$prepare_ios" == 1 ]]; then
  [[ "$(uname -s)" == Darwin ]] || { echo "The iOS build needs a Mac with Xcode."; exit 1; }
  xcodebuild -version
  command -v pod >/dev/null || { echo "CocoaPods is required to sync the iOS workspace."; exit 1; }
fi

work_dir="$(mktemp -d "${TMPDIR:-/tmp}/dwai-iphone.XXXXXX")"
server_pid=""
ios_config="ios/App/App/capacitor.config.json"
cleanup() {
  if [[ -n "$server_pid" ]]; then
    kill -TERM "$server_pid" 2>/dev/null || true
    for _ in {1..12}; do
      kill -0 "$server_pid" 2>/dev/null || break
      sleep 0.25
    done
    kill -KILL "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  if [[ -f "$work_dir/capacitor.original.json" ]]; then
    cp "$work_dir/capacitor.original.json" "$ios_config"
  fi
  pg_ctl -D "$work_dir/postgres" -m fast -w stop >/dev/null 2>&1 || true
  rm -rf "$work_dir"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

pg_password="$(openssl rand -hex 24)"
printf '%s\n' "$pg_password" > "$work_dir/postgres-password"
initdb -D "$work_dir/postgres" -U dwai_test --auth-host=scram-sha-256 --auth-local=trust \
  --pwfile="$work_dir/postgres-password" --no-instructions > "$work_dir/initdb.log" 2>&1 ||
  { cat "$work_dir/initdb.log"; exit 1; }
rm "$work_dir/postgres-password"
pg_ctl -D "$work_dir/postgres" -l "$work_dir/postgres.log" \
  -o "-h 127.0.0.1 -p $db_port -c unix_socket_directories=''" -w start ||
  { cat "$work_dir/postgres.log"; exit 1; }
clean_env=(env -i "HOME=$HOME" "PATH=$PATH" "LD_LIBRARY_PATH=${LD_LIBRARY_PATH:-}")
"${clean_env[@]}" PGHOST=127.0.0.1 "PGPORT=$db_port" PGUSER=dwai_test PGPASSWORD="$pg_password" PGDATABASE=postgres \
  node --input-type=module -e '
    import pg from "pg";
    const client = new pg.Client();
    await client.connect();
    try { await client.query("CREATE DATABASE dwai_iphone"); }
    finally { await client.end(); }
  '
db_url="postgresql://dwai_test:$pg_password@127.0.0.1:$db_port/dwai_iphone"
unset pg_password

echo "Preparing the disposable database and building the app…"
"${clean_env[@]}" "DATABASE_URL=$db_url" node_modules/.bin/drizzle-kit push --force
"${clean_env[@]}" node --import tsx script/build.ts

# Issue a one-day LAN certificate. The CA private key is removed after signing.
cat > "$work_dir/ca.conf" <<'CONF'
[req]
distinguished_name = subject
x509_extensions = ca
prompt = no
[subject]
CN = DWAI local iPhone test
[ca]
basicConstraints = critical, CA:TRUE, pathlen:0
keyUsage = critical, keyCertSign, cRLSign
subjectKeyIdentifier = hash
CONF
cat > "$work_dir/server.conf" <<CONF
[server]
basicConstraints = critical, CA:FALSE
keyUsage = critical, digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = IP:$address
CONF
if ! {
  openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 1 -config "$work_dir/ca.conf" \
    -out "$work_dir/ca.pem" -keyout "$work_dir/ca.key" &&
  openssl req -newkey rsa:2048 -nodes -sha256 -subj "/CN=$address" \
    -out "$work_dir/server.csr" -keyout "$work_dir/server.key" &&
  openssl x509 -req -sha256 -days 1 -in "$work_dir/server.csr" -CA "$work_dir/ca.pem" \
    -CAkey "$work_dir/ca.key" -CAcreateserial -extfile "$work_dir/server.conf" -extensions server \
    -out "$work_dir/server.pem" &&
  openssl x509 -in "$work_dir/ca.pem" -outform der -out "$work_dir/DWAI-iPhone-Test.cer"
} > "$work_dir/certificate.log" 2>&1; then
  cat "$work_dir/certificate.log"
  exit 1
fi
rm "$work_dir/ca.key"

origin="https://$address:$web_port"
"${clean_env[@]}" "DATABASE_URL=$db_url" "SESSION_SECRET=$(openssl rand -hex 32)" \
  NODE_ENV=production "PORT=$web_port" "DWAI_BIND_HOST=$address" \
  "DWAI_TEST_TLS_CERT=$work_dir/server.pem" "DWAI_TEST_TLS_KEY=$work_dir/server.key" \
  "APP_URL=$origin" "APP_BASE_URL=$origin" DWAI_CHAT_LOCAL_ONLY=1 MEDITATION_AUDIO_PREWARM=0 \
  OPENAI_API_KEY=local-test-placeholder OPENAI_BASE_URL=http://127.0.0.1:1/v1 \
  AI_INTEGRATIONS_OPENAI_API_KEY=local-test-placeholder AI_INTEGRATIONS_OPENAI_BASE_URL=http://127.0.0.1:1/v1 \
  node dist/index.cjs > "$work_dir/server.log" 2>&1 &
server_pid=$!

ready=0
for _ in {1..45}; do
  kill -0 "$server_pid" 2>/dev/null || break
  if curl --noproxy '*' --cacert "$work_dir/ca.pem" -fsS "$origin/api/csrf-token" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 1
done
[[ "$ready" == 1 ]] || { cat "$work_dir/server.log"; exit 1; }

if [[ "$prepare_ios" == 0 ]]; then
  "${clean_env[@]}" NODE_EXTRA_CA_CERTS="$work_dir/ca.pem" DATABASE_URL="$db_url" \
    DWAI_DISPOSABLE_DB=YES DWAI_HTTP_ORIGIN="$origin" node scripts/verify-dwai-http.mjs
  exit
fi

node_modules/.bin/cap sync ios
cp "$ios_config" "$work_dir/capacitor.original.json"
node -e '
  const fs = require("node:fs");
  const [path, url] = process.argv.slice(1);
  const config = JSON.parse(fs.readFileSync(path, "utf8"));
  fs.writeFileSync(path, JSON.stringify({...config, server: {...config.server, url}}, null, 2));
' "$ios_config" "$origin"
node_modules/.bin/cap open ios

echo "DWAI private test is ready at $origin"
echo "Transfer only this public certificate to the iPhone: $work_dir/DWAI-iPhone-Test.cer"
echo "Keep this terminal open. Ctrl-C stops DWAI and removes its test database and certificate files."
wait "$server_pid"
