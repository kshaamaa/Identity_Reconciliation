#!/usr/bin/env python3
"""
Run all spec test cases for the /identify endpoint.
Usage:  python3 run_tests.py
"""
import json
import urllib.request
import urllib.error

BASE = "http://localhost:3000/identify"


def post(label: str, body: dict) -> dict:
    data = json.dumps(body).encode()
    req = urllib.request.Request(
        BASE, data=data, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(req) as resp:
            result = json.loads(resp.read())
            print(f"\n{'─'*60}")
            print(f"  {label}")
            print(f"  Request : {json.dumps(body)}")
            print(f"  Response: {json.dumps(result, indent=4)}")
            return result
    except urllib.error.HTTPError as e:
        body_text = e.read().decode()
        print(f"\n{'─'*60}")
        print(f"  {label}")
        print(f"  ERROR {e.code}: {body_text}")
        return {}


def check(label: str, result: dict, expected_primary_idx: int, expected_sec_count: int):
    c = result.get("contact", {})
    pid = c.get("primaryContatctId")
    sids = c.get("secondaryContactIds", [])
    if expected_primary_idx is not None and pid != expected_primary_idx:
        print(f"  ⚠️  MISMATCH: expected primaryId={expected_primary_idx}, got {pid}")
    elif expected_sec_count is not None and len(sids) != expected_sec_count:
        print(f"  ⚠️  MISMATCH: expected {expected_sec_count} secondaries, got {len(sids)}")
    else:
        print(f"  ✅  PASS")


print("=" * 60)
print("  Bitespeed /identify — Full spec test suite")
print("=" * 60)

# ── SCENARIO A: lorraine + mcfly / 123456 ──────────────────────────────────────
print("\n▶ SCENARIO A — lorraine/mcfly cluster (seeded)\n")

r1 = post("mcfly + 123456  → lorraine=primary, mcfly=secondary",
          {"email": "mcfly@hillvalley.edu", "phoneNumber": "123456"})
# id 1 = lorraine (primary), id 2 = mcfly (secondary)
check("Scenario A / request 1", r1, 1, 1)
assert r1["contact"]["emails"][0] == "lorraine@hillvalley.edu", "primary email must be first"
assert "mcfly@hillvalley.edu" in r1["contact"]["emails"]

r2 = post("phone only  → same consolidated cluster",
          {"email": None, "phoneNumber": "123456"})
check("Scenario A / phone only", r2, 1, 1)

r3 = post("lorraine email only  → same consolidated cluster",
          {"email": "lorraine@hillvalley.edu", "phoneNumber": None})
check("Scenario A / lorraine email only", r3, 1, 1)

r4 = post("mcfly email only  → same consolidated cluster",
          {"email": "mcfly@hillvalley.edu", "phoneNumber": None})
check("Scenario A / mcfly email only", r4, 1, 1)

# ── SCENARIO B: george + biff merge ───────────────────────────────────────────
print("\n▶ SCENARIO B — two primaries merge\n")

r5 = post("george only  → george=primary, no secondaries",
          {"email": "george@hillvalley.edu", "phoneNumber": "919191"})
george_id = r5["contact"]["primaryContatctId"]
check("Scenario B / george alone", r5, george_id, 0)

r6 = post("biff only  → biff=primary, no secondaries",
          {"email": "biffsucks@hillvalley.edu", "phoneNumber": "717171"})
check("Scenario B / biff alone", r6, r6["contact"]["primaryContatctId"], 0)

r7 = post("BRIDGE: george-email + biff-phone  → george=primary, biff=secondary",
          {"email": "george@hillvalley.edu", "phoneNumber": "717171"})
check("Scenario B / bridge", r7, george_id, 1)
assert "biffsucks@hillvalley.edu" in r7["contact"]["emails"], "biff email must appear"
assert "george@hillvalley.edu" == r7["contact"]["emails"][0], "george email must be first"

# ── SCENARIO C: brand-new customer ────────────────────────────────────────────
print("\n▶ SCENARIO C — brand-new customer\n")

r8 = post("doc + 000000  → fresh primary, no secondaries",
          {"email": "doc@hillvalley.edu", "phoneNumber": "000000"})
check("Scenario C / new customer", r8, r8["contact"]["primaryContatctId"], 0)

# ── Error case ────────────────────────────────────────────────────────────────
print("\n▶ ERROR CASE — no email or phone\n")
req = urllib.request.Request(
    BASE, data=b"{}",
    headers={"Content-Type": "application/json"}, method="POST"
)
try:
    with urllib.request.urlopen(req) as resp:
        print("  ⚠️  Expected 400 but got 200")
except urllib.error.HTTPError as e:
    if e.code == 400:
        print(f"  ✅  PASS  (got 400 as expected: {e.read().decode()})")
    else:
        print(f"  ⚠️  Wrong status {e.code}")

print(f"\n{'='*60}")
print("  All tests complete!")
print(f"{'='*60}\n")
