#!/bin/bash
# Quick smoke test for the /identify endpoint

BASE="http://localhost:3001/identify"
CT="Content-Type: application/json"
PASS=0
FAIL=0

check() {
  local label="$1"
  local body="$2"
  local expect_primary="$3"
  local expect_sec_count="$4"

  response=$(curl -sf -X POST "$BASE" -H "$CT" -d "$body")
  if [ $? -ne 0 ]; then
    echo "FAIL [$label] — curl error"
    FAIL=$((FAIL+1))
    return
  fi

  primary=$(echo "$response" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['contact']['primaryContatctId'])" 2>/dev/null)
  sec_count=$(echo "$response" | python3 -c "import sys,json; d=json.load(sys.stdin); print(len(d['contact']['secondaryContactIds']))" 2>/dev/null)

  if [ "$primary" = "$expect_primary" ] && [ "$sec_count" = "$expect_sec_count" ]; then
    echo "PASS [$label]  primaryId=$primary  secondaries=$sec_count"
    PASS=$((PASS+1))
  else
    echo "FAIL [$label]  got primaryId=$primary secondaries=$sec_count  expected primaryId=$expect_primary secondaries=$expect_sec_count"
    echo "       raw: $response"
    FAIL=$((FAIL+1))
  fi
}

# --- fresh cluster A ---
check "T1 new primary"          '{"email":"a@test.com","phoneNumber":"111"}' "" "0"   # any id, 0 secondaries
# capture the id
A_PRIMARY=$(curl -sf -X POST "$BASE" -H "$CT" -d '{"email":"a@test.com","phoneNumber":"111"}' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['contact']['primaryContatctId'])")

check "T2 secondary created"    '{"email":"b@test.com","phoneNumber":"111"}' "$A_PRIMARY" "1"
check "T3 exact match no row"   '{"email":"b@test.com","phoneNumber":"111"}' "$A_PRIMARY" "1"

# --- two separate primaries then merge ---
check "T4 new primary george"       '{"email":"george@test.com","phoneNumber":"919"}' "" "0"
G=$(curl -sf -X POST "$BASE" -H "$CT" -d '{"email":"george@test.com","phoneNumber":"919"}' | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['contact']['primaryContatctId'])")

check "T5 new primary biff"         '{"email":"biff@test.com","phoneNumber":"717"}'   "" "0"

check "T6 bridge => george primary" '{"email":"george@test.com","phoneNumber":"717"}' "$G"  "1"

echo ""
echo "Results: $PASS passed, $FAIL failed"
