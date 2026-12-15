#!/bin/sh
set -eu
# Startup caches configuration before launching the supplied command. Normal
# Supervisor startup also migrates the DB; one-off commands skip that block.

cd /var/www/html

mkdir -p storage/app/public storage/app/private storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

php artisan config:cache --no-interaction
# Silo media must pass through Laravel; a public local symlink would bypass it.

if [ "${STORAGE_BACKEND:-local}" = silo ]; then
    if [ -L public/storage ]; then
        rm public/storage
    elif [ -e public/storage ]; then
        echo 'public/storage must not be a real directory when Silo storage is enabled.' >&2
        exit 1
    fi
elif [ ! -e public/storage ] && [ ! -L public/storage ]; then
    php artisan storage:link --no-interaction
fi

if [ "${1:-}" = "/usr/bin/supervisord" ]; then
    # sport_teams has a historical filename that sorts before its sport_events
    # prerequisite. Run dependencies first on fresh DBs, then the complete set.
    php artisan migrate --force --no-interaction \
        --path=database/migrations/2026_03_02_000002_create_organizations_table.php \
        --path=database/migrations/2026_04_25_131440_create_events_table.php \
        --path=database/migrations/2026_05_17_083954_create_sport_events_table.php
    php artisan migrate --force --no-interaction

    # Provision the initial administrator when credentials are supplied by the
    # deployment environment. AdminSeeder is safe to rerun after provisioning.
    if [ -n "${BOOTSTRAP_ADMIN_EMAIL:-}" ]; then
        php artisan db:seed --class=AdminSeeder --force --no-interaction
    fi
fi

exec "$@"
