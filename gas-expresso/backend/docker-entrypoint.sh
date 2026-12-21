#!/bin/sh
set -e

if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  echo "A aplicar migrações Prisma..."
  npx prisma migrate deploy
fi

if [ "${ADMIN_CREATE:-true}" = "true" ] && [ -n "${ADMIN_PHONE}" ] && [ -n "${ADMIN_PASSWORD}" ]; then
  echo "A garantir administrador..."
  node scripts/create-admin.js
fi

exec node dist/main.js
