#!/usr/bin/env bash
# Auth smoke test against a RUNNING build (start with: PORT=3000 pnpm --filter web start).
# Usage: BASE_URL=http://localhost:3000 bash scripts/smoke-auth.sh
# BASE_URL must equal BETTER_AUTH_URL, otherwise trusted-origin checks reject the request.
set -u
BASE_URL="${BASE_URL:-http://localhost:3000}"
JSON='-H Content-Type:application/json'
PASS=0; FAIL=0
check() { # name expected actual
  if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "PASS  $1 ($3)"; else FAIL=$((FAIL+1)); echo "FAIL  $1 (expected $2, got $3)"; fi
}
JAR="$(mktemp)"; E="smoke$RANDOM@example.com"

check "sign-in page loads" 200 "$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/sign-in")"

check "sign-up creates user" 200 "$(curl -s -c "$JAR" -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/sign-up/email" $JSON -H "Origin: $BASE_URL" -d "{\"name\":\"Smoke Tester\",\"email\":\"$E\",\"password\":\"smoke-test-pass-123\"}")"
check "sign-up rejects short password" 400 "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/sign-up/email" $JSON -H "Origin: $BASE_URL" -d "{\"name\":\"Bad\",\"email\":\"bad$RANDOM@example.com\",\"password\":\"short\"}")"
check "session cookie issued" 1 "$(grep -c -i session_token "$JAR")"
check "get-session returns session" 200 "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' "$BASE_URL/api/auth/get-session")"
check "dashboard requires auth" 307 "$(curl -s -o /dev/null -w '%{http_code}' "$BASE_URL/dashboard")"
check "dashboard loads when signed in" 200 "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' "$BASE_URL/dashboard")"

check "org create with session" 200 "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/organization/create" $JSON -H "Origin: $BASE_URL" -d "{\"name\":\"Smoke Lab\",\"slug\":\"smoke-lab-$RANDOM\"}")"
check "org create without session" 401 "$(curl -s -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/organization/create" $JSON -H "Origin: $BASE_URL" -d "{\"name\":\"Anon Lab\",\"slug\":\"anon-lab-$RANDOM\"}")"
check "org create from untrusted origin" 403 "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/organization/create" $JSON -H "Origin: http://evil.example.com" -d "{\"name\":\"Evil\",\"slug\":\"evil-$RANDOM\"}")"

check "sign-out" 200 "$(curl -s -b "$JAR" -c "$JAR" -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/sign-out" -H "Origin: $BASE_URL")"
check "session invalid after sign-out" 401 "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' -X POST "$BASE_URL/api/auth/organization/create" $JSON -H "Origin: $BASE_URL" -d "{\"name\":\"Anon Lab\",\"slug\":\"anon-lab-$RANDOM\"}")"
check "dashboard redirects after sign-out" 307 "$(curl -s -b "$JAR" -o /dev/null -w '%{http_code}' "$BASE_URL/dashboard")"

rm -f "$JAR"
echo "----"; echo "passed: $PASS  failed: $FAIL"
echo "note: leaves one smoke user ($E) in the database."
[ "$FAIL" -eq 0 ]
