#!/bin/sh
set -eu

cd /var/www/html

mkdir -p storage/app/public storage/app/private storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

php artisan config:cache --no-interaction

if [ "${1:-}" = "/usr/bin/supervisord" ]; then
    # Preserve the prerequisite order of the historical sport table migrations.
    php artisan migrate --force --no-interaction \
        --path=database/migrations/2026_03_02_000002_create_organizations_table.php \
        --path=database/migrations/2026_04_25_131440_create_events_table.php \
        --path=database/migrations/2026_05_17_083954_create_sport_events_table.php
    php artisan migrate --force --no-interaction
fi

exec "$@"
