#!/bin/sh
# Runs on every container start: apply admin DB migrations, then start the app.
# Gym (tenant) schemas are migrated by the app itself when AUTO_MIGRATE=true.
set -e
echo "▶ Applying admin database migrations…"
npx prisma migrate deploy --config prisma.config.ts
echo "▶ Starting Gyment on port ${PORT:-3000}"
exec "$@"
