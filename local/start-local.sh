#!/usr/bin/env bash
set -Eeuo pipefail

LOCAL_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$LOCAL_ROOT"
mkdir -p logs data-node

if [[ ! -f .env ]]; then
  printf 'Missing local/.env. Copy .env.example to .env and set your local MongoDB URI first.\n' >&2
  exit 1
fi

# Read only the local Mongo URI target; never print credentials or query parameters.
MONGO_TARGET="$(node - <<'NODE'
const dotenv = require('dotenv');
const parsed = dotenv.parse(require('fs').readFileSync('.env'));
try {
  const uri = new URL(parsed.MONGO_URI || '');
  process.stdout.write(`${uri.hostname}\t${uri.port || '27017'}`);
} catch {
  process.exitCode = 1;
}
NODE
)" || {
  printf 'MONGO_URI in local/.env is missing or invalid.\n' >&2
  exit 1
}
MONGO_HOST="${MONGO_TARGET%%$'\t'*}"
MONGO_PORT="${MONGO_TARGET##*$'\t'}"
if [[ ! "$MONGO_PORT" =~ ^[0-9]{1,5}$ ]] || (( MONGO_PORT < 1 || MONGO_PORT > 65535 )); then
  printf 'MONGO_URI must use a valid port.\n' >&2
  exit 1
fi

if ! node - <<'NODE'
const dotenv = require('dotenv');
dotenv.config({ quiet: true });
const mongoose = require('mongoose');
const uri = process.env.MONGO_URI;
if (!uri) process.exit(1);
mongoose.connect(uri, { serverSelectionTimeoutMS: 1800 })
  .then(() => mongoose.disconnect().then(() => process.exit(0)))
  .catch(() => process.exit(1));
NODE
then
  if [[ "$MONGO_HOST" != "127.0.0.1" && "$MONGO_HOST" != "localhost" && "$MONGO_HOST" != "::1" ]]; then
    printf 'Configured MongoDB is unreachable. Start that database and retry.\n' >&2
    exit 1
  fi
  if ! command -v mongod >/dev/null 2>&1; then
    printf 'MongoDB is not running and mongod is not installed. Install MongoDB or start your configured database.\n' >&2
    exit 1
  fi
  mongod --dbpath "$LOCAL_ROOT/data-node" --bind_ip 127.0.0.1 --port "$MONGO_PORT" --logpath "$LOCAL_ROOT/logs/mongodb.log" > /dev/null 2>&1 &
  MONGO_PID=$!
  if ! kill -0 "$MONGO_PID" 2>/dev/null; then
    printf 'Could not start MongoDB. Check local/logs/mongodb.log and the existing data directory.\n' >&2
    exit 1
  fi
  mongo_ready=false
  for _ in {1..20}; do
    if node - <<'NODE'
const dotenv = require('dotenv');
dotenv.config({ quiet: true });
const mongoose = require('mongoose');
mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 1000 })
  .then(() => mongoose.disconnect().then(() => process.exit(0)))
  .catch(() => process.exit(1));
NODE
    then
      mongo_ready=true
      break
    fi
    sleep 1
  done
  if [[ "$mongo_ready" != true ]]; then
    printf 'MongoDB did not become ready. See local/logs/mongodb.log.\n' >&2
    kill "$MONGO_PID" 2>/dev/null || true
    exit 1
  fi
fi

API_PID=''
WEB_PID=''
ROUTER_PID=''
cleanup() {
  [[ -z "$WEB_PID" ]] || kill "$WEB_PID" 2>/dev/null || true
  [[ -z "$API_PID" ]] || kill "$API_PID" 2>/dev/null || true
  [[ -z "$ROUTER_PID" ]] || kill "$ROUTER_PID" 2>/dev/null || true
  [[ -z "$WEB_PID" ]] || wait "$WEB_PID" 2>/dev/null || true
  [[ -z "$API_PID" ]] || wait "$API_PID" 2>/dev/null || true
  [[ -z "$ROUTER_PID" ]] || wait "$ROUTER_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

if ! curl --silent --fail --noproxy '*' http://127.0.0.1:3099/health >/dev/null 2>&1; then
  printf 'Starting Chatrix Key-Router on http://127.0.0.1:3099 …\n'
  node ../key-router/server.mjs >logs/key-router.log 2>&1 &
  ROUTER_PID=$!
fi

printf 'Starting Chatrix API on http://127.0.0.1:3080 …\n'
HOST=127.0.0.1 PORT=3080 TRUST_PROXY=0 CONFIG_PATH=./chatrix.yaml CHATRIX_LOCAL_MODE=true DEPLOYMENT_SKILLS_DIR=./skill npm run backend:dev >logs/chatrix-api.log 2>&1 &
API_PID=$!

ready=false
for _ in {1..90}; do
  if curl --silent --fail http://127.0.0.1:3080/health >/dev/null; then
    ready=true
    break
  fi
  if ! kill -0 "$API_PID" 2>/dev/null; then
    break
  fi
  sleep 1
done
if [[ "$ready" != true ]]; then
  printf 'Chatrix API did not become ready. See local/logs/chatrix-api.log.\n' >&2
  exit 1
fi

printf 'Starting Chatrix chat on http://127.0.0.1:3090/c/new …\n'
HOST=127.0.0.1 PORT=3090 VITE_CHATRIX_LOCAL_MODE=true npm run frontend:dev >logs/chatrix-web.log 2>&1 &
WEB_PID=$!
for _ in {1..45}; do
  if curl --silent --fail http://127.0.0.1:3090/c/new >/dev/null; then
    break
  fi
  if ! kill -0 "$WEB_PID" 2>/dev/null; then
    printf 'Chatrix chat did not become ready. See local/logs/chatrix-web.log.\n' >&2
    exit 1
  fi
  sleep 1
done

if command -v open >/dev/null 2>&1; then
  open http://127.0.0.1:3090/c/new
fi
printf 'Chatrix is running. Press Ctrl+C to stop the app; MongoDB data remains in local/data-node.\n'
wait "$WEB_PID"
