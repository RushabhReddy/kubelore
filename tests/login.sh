#!/usr/bin/env bash
# Checks the login of a running Kubelore from the outside. GitHub itself isn't used.
# It saves chats, so only use it on a test copy. SESSION_SECRET has to be the same as Kubelore's.
# Usage: SESSION_SECRET=... tests/login.sh http://localhost:3100
set -euo pipefail
site=$1

check() { # name, command...
  if "${@:2}" >/dev/null; then echo "ok    $1"; else echo "FAIL  $1"; exit 1; fi
}
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
encode() { basenc --base64url -w0 | tr -d =; }
session() { # id, secret, milliseconds until it ends
  local text
  text=$(printf '{"id":%s,"name":"user%s","until":%s}' "$1" "$1" $(($(date +%s) * 1000 + $3)) | encode)
  echo "kubelore-session=$text.$(printf %s "$text" | openssl dgst -sha256 -hmac "$2" -binary | encode)"
}
one=$(session 1 "$SESSION_SECRET" 60000)
two=$(session 2 "$SESSION_SECRET" 60000)
chats="$site/api/chats"
ask() { # session, chat: the question is saved, even if no AI service answers it
  curl -sSf --max-time 90 -b "$1" -H 'Content-Type: application/json' -d "{\"question\": \"What is $2?\", \"thread_id\": \"$2\"}" "$site/api/chat"
}
first="login-$RANDOM$RANDOM"
second="login-$RANDOM$RANDOM"

check "visitors are asked to sign in" grep -q "Sign in with GitHub" <<<"$(curl -sSf "$site/")"
for path in chats chats/x; do
  check "visitors can't read $path" test "$(status "$site/api/$path")" = 401
done
check "visitors can't delete an account" test "$(status -X DELETE "$site/api/account")" = 401
for path in chat feedback; do
  check "visitors can't send to $path" test "$(status -d '{}' "$site/api/$path")" = 401
done
check "visitors can't say who they are" test "$(status -H 'X-Owner: github:1' "$site/api/chats")" = 401
check "a made-up session is refused" test "$(status -b "$(session 1 wrong 60000)" "$site/api/chats")" = 401
check "an old session is refused" test "$(status -b "$(session 1 "$SESSION_SECRET" -1000)" "$site/api/chats")" = 401

check "someone signed in sees their name" grep -q "user1" <<<"$(curl -sSf -b "$one" "$site/")"
check "they can ask a question" ask "$one" "$first"
check "someone else can too" ask "$two" "$second"
check "they see their own chat" grep -q "$first" <<<"$(curl -sSf -b "$one" "$chats")"
check "they don't see anyone else's" test -z "$(curl -sSf -b "$one" -H 'X-Owner: github:2' "$chats" | grep "$second")"
check "they can't open it" test "$(status -b "$one" "$chats/$second")" = 404
check "they can't delete it" test "$(status -X DELETE -b "$one" "$chats/$second")" = 404
check "they can't write in it" grep -q '"type": "error"' <<<"$(ask "$one" "$second")"

check "other websites can't delete an account" \
  test "$(status -X DELETE -b "$one" -H 'Origin: https://example.com' "$site/api/account")" = 403
check "someone can delete their account" curl -sSf -X DELETE -b "$one" "$site/api/account"
check "their chat is gone" test "$(status -b "$one" "$chats/$first")" = 404
check "the other person's isn't" test "$(status -b "$two" "$chats/$second")" = 200

start=$(curl -sS -o /dev/null -D - "$site/auth/login")
check "signing in goes to GitHub" grep -qi '^location: https://github.com/login/oauth/authorize?.*state=.*code_challenge=' <<<"$start"
check "scripts can't read the cookies" grep -qi '^set-cookie: .*HttpOnly; SameSite=Lax' <<<"$start"
other=$(curl -sS -o /dev/null -D - -H 'Host: 127.0.0.1:3100' "$site/auth/login")
check "the other name for this computer leads to the right one" grep -qi '^location: http://localhost:3100/' <<<"$other"
back=$(curl -sS -o /dev/null -D - -b "kubelore-signing-in=a.b" "$site/auth/callback?code=x&state=other")
check "an answer for another browser is refused" grep -qi '^location: /?signin=failed' <<<"$back"
check "and nobody is signed in" test -z "$(grep -i 'kubelore-session' <<<"$back")"
check "other websites can't sign you out" test "$(status -X POST -H 'Origin: https://example.com' "$site/auth/logout")" = 403
check "signing out works" grep -qi 'kubelore-session=; .*Max-Age=0' <<<"$(curl -sS -D - -X POST "$site/auth/logout")"
