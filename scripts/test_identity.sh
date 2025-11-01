#!/usr/bin/env bash
set -euo pipefail

BASE_URL="http://localhost:3000"

sep() { echo -e "\n==================== $1 ====================\n"; }

sep "Health"
curl -s ${BASE_URL}/health; echo

# 1) Create first contact (primary)
sep "Create primary (lorraine + 123456)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"lorraine@hillvalley.edu","phoneNumber":"123456"}'; echo

# 2) Add second contact with same phone, new email (becomes secondary)
sep "Add secondary (mcfly + 123456)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"mcfly@hillvalley.edu","phoneNumber":"123456"}'; echo

# 3) Query by phone only (consolidated)
sep "Query by phone only (123456)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"phoneNumber":"123456"}'; echo

# 4) Query by primary email only (consolidated)
sep "Query by email only (lorraine)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"lorraine@hillvalley.edu"}'; echo

# 5) Create separate primaries A and B
sep "Create primary A (george + 919191)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"george@hillvalley.edu","phoneNumber":"919191"}'; echo

sep "Create primary B (biffsucks + 717171)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"biffsucks@hillvalley.edu","phoneNumber":"717171"}'; echo

# 6) Bridge them to merge (demote newer primary)
sep "Merge by bridging (george + 717171)"
curl -s -X POST ${BASE_URL}/identify \
  -H "Content-Type: application/json" \
  -d '{"email":"george@hillvalley.edu","phoneNumber":"717171"}'; echo

sep "Done"
