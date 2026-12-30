#!/usr/bin/env bash
# Checks that the running containers can serve a real request from the database.
set -euo pipefail

API=http://localhost:3000

docker compose exec -T db sh -c 'mysql -uwarranty -p"$MYSQL_PASSWORD"' < database/test-data.sql

json() { node -p "JSON.parse(require('fs').readFileSync(0))$1"; }
login() {
  curl -fsS "$API/auth/login" -H 'Content-Type: application/json' \
    -d "{\"email\":\"$1\",\"password\":\"123456\"}" | json .accessToken
}

admin=$(login admin@test.com)
curl -fsS "$API/dashboard/admin" -H "Authorization: Bearer $admin"
echo

# Uploads: the API must be able to save a file, and still have it after the container is replaced
customer=$(login customer@test.com)
claim=$(curl -fsS "$API/claims" -H "Authorization: Bearer $customer" \
  -H 'Content-Type: application/json' \
  -d '{"warrantyId":"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa","issueDescription":"Smoke test"}' | json .id)
file=$(mktemp)
echo 'smoke test' > "$file"
url=$(curl -fsS "$API/claims/$claim/attachments" -H "Authorization: Bearer $customer" \
  -F "files=@$file;type=image/png" | json '[0].fileUrl')
docker compose up --detach --force-recreate --no-deps --wait --wait-timeout 120 api
curl -fsS "$API$url" | cmp - "$file"
echo "Upload works: $url"

echo 'Smoke test passed'
