#!/usr/bin/env bash
# Checks a running Kubelore from the outside, without needing an AI service.
# It saves a chat and a practice attempt, so only use it on a test copy.
# Usage: tests/smoke.sh http://localhost:3100
set -euo pipefail
site=$1

check() { # name, command...
  if "${@:2}" >/dev/null; then echo "ok    $1"; else echo "FAIL  $1"; exit 1; fi
}
send() { curl -sSf --max-time 90 -H 'Content-Type: application/json' -d "$2" "$site/api/$1"; }

home=$(curl -sSf --max-time 10 "$site/")
check "the website answers" grep -q "What are you working on?" <<<"$home"
check "unknown pages are 404" test "$(curl -s -o /dev/null -w '%{http_code}' "$site/nothing")" = 404
check "the API can't be reached around the list of known paths" \
  test "$(curl -s -o /dev/null -w '%{http_code}' "$site/api/docs")" = 404

check "other websites can't use the API" \
  test "$(curl -s -o /dev/null -w '%{http_code}' -H 'Origin: https://example.com' "$site/api/chats")" = 403
check "a made-up site name is refused" \
  test "$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: example.com' "$site/api/chats")" = 403

solution=$(curl -sSf "$site/api/practice/role/solution" | jq '{answer: .solution}')
check "a right answer passes the real validator" jq -e .passed <<<"$(send practice/role "$solution")"
wrong=$(jq '.answer |= sub("verbs:"; "verb:")' <<<"$solution")
check "a typo is found" jq -e '.passed == false and (.problems | length > 0)' <<<"$(send practice/role "$wrong")"

chat="smoke-$RANDOM$RANDOM"
events=$(send chat "{\"question\": \"Login fails with DB_PASSWORD=hunter2\", \"thread_id\": \"$chat\"}")
check "a question always gets a reply" grep -qE '"type": "(final|error)"' <<<"$events"
saved=$(curl -sSf "$site/api/chats/$chat")
check "the question is saved" grep -q "DB_PASSWORD=HIDDEN" <<<"$saved"
check "the secret isn't saved or sent back" test -z "$(grep hunter2 <<<"$events$saved")"
check "a chat can be deleted" curl -sSf -X DELETE "$site/api/chats/$chat"
