#!/usr/bin/env bash
set -euo pipefail

# Ensure public storage symlink exists for local/public disk receipts
php artisan storage:link --no-interaction || true

# Run migrations safely (prefers Neon DIRECT_DB_URL if set so PgBouncer pooling never blocks DDL)
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  if [ -n "${DIRECT_DB_URL:-}" ]; then
    DB_URL="${DIRECT_DB_URL}" php artisan migrate --force --no-interaction
  else
    php artisan migrate --force --no-interaction
  fi
fi

php artisan config:cache
php artisan route:cache

PORT_TO_USE="${PORT:-8000}"
echo "Starting Allocat Laravel 13 API on 0.0.0.0:${PORT_TO_USE}"
exec php artisan serve --host=0.0.0.0 --port="${PORT_TO_USE}"
