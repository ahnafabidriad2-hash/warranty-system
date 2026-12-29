#!/usr/bin/env bash
# Checks that the running containers can serve a real request from the database.
set -euo pipefail

API=http://localhost:3000

docker compose exec -T db sh -c 'mysql -uwarranty -p"$MYSQL_PASSWORD"' < database/test-data.sql

token=$(curl -fsS "$API/auth/login" \
  -H 'Content-Type: application/json' \
  -d '{"email":"admin@test.com","password":"123456"}' |
  node -p 'JSON.parse(require("fs").readFileSync(0)).accessToken')
test -n "$token"

curl -fsS "$API/dashboard/admin" -H "Authorization: Bearer $token"
echo
echo 'Smoke test passed'
