#!/usr/bin/env bash
set -euo pipefail

# Ensure writable storage & cache directories exist (important when volumes are mounted)
mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

# Ensure APP_KEY is available in local/containerized dev so first-run `docker compose up` never fails
if [ -z "${APP_KEY:-}" ]; then
  if [ "${APP_ENV:-production}" = "production" ]; then
    echo "ERROR: APP_KEY must be set when APP_ENV=production." >&2
    exit 1
  fi
  export APP_KEY="base64:$(php -r 'echo base64_encode(random_bytes(32));')"
  echo "Notice: Generated ephemeral APP_KEY for local Docker session. Set APP_KEY in .env to persist tokens across restarts."
fi

# Avoid passing empty DB_URL strings to Laravel's URL parser
if [ -z "${DB_URL:-}" ]; then
  unset DB_URL || true
fi

# Ensure SQLite file exists when DB_CONNECTION=sqlite
if [ "${DB_CONNECTION:-sqlite}" = "sqlite" ]; then
  SQLITE_PATH="${DB_DATABASE:-/var/www/html/database/database.sqlite}"
  mkdir -p "$(dirname "${SQLITE_PATH}")"
  touch "${SQLITE_PATH}"
fi

# Ensure public storage symlink exists (already pre-created in Dockerfile to speed up cold starts)
if [ ! -L public/storage ]; then
  php artisan storage:link --no-interaction || true
fi

# Run migrations safely (prefers Neon DIRECT_DB_URL so PgBouncer transaction pooling never blocks DDL)
if [ "${RUN_MIGRATIONS:-true}" = "true" ]; then
  MIGRATE_ATTEMPTS=0
  MAX_ATTEMPTS=20
  until (
    if [ -n "${DIRECT_DB_URL:-}" ]; then
      DB_URL="${DIRECT_DB_URL}" php artisan migrate --force --no-interaction
    else
      php artisan migrate --force --no-interaction
    fi
  ); do
    MIGRATE_ATTEMPTS=$((MIGRATE_ATTEMPTS + 1))
    if [ "${MIGRATE_ATTEMPTS}" -ge "${MAX_ATTEMPTS}" ]; then
      echo "ERROR: Database migration failed after ${MAX_ATTEMPTS} attempts." >&2
      exit 1
    fi
    echo "Waiting for database to be ready (${MIGRATE_ATTEMPTS}/${MAX_ATTEMPTS})..."
    sleep 2
  done
fi

if [ "${RUN_SEED:-false}" = "true" ]; then
  php artisan db:seed --force --no-interaction
fi

if [ "${APP_ENV:-production}" = "local" ]; then
  php artisan optimize:clear --no-interaction || true
else
  # Cache config, routes & events in a single PHP invocation to minimize cold-start time
  php artisan optimize --no-interaction
fi

# Support Azure App Service (WEBSITES_PORT), Azure Container Apps / Render / Railway (PORT), and default 8000
export PORT="${PORT:-${WEBSITES_PORT:-8000}}"
echo "Starting Allocat Laravel 13 API on 0.0.0.0:${PORT}"

if command -v frankenphp >/dev/null 2>&1; then
  exec frankenphp run --config /etc/caddy/Caddyfile --adapter caddyfile
fi

export PHP_CLI_SERVER_WORKERS="${PHP_CLI_SERVER_WORKERS:-4}"
exec php artisan serve --host=0.0.0.0 --port="${PORT}"
