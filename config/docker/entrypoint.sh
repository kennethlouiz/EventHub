#!/bin/sh
set -eu

cd /var/www/html

mkdir -p storage/app/public storage/app/private storage/framework/cache/data \
    storage/framework/sessions storage/framework/views storage/logs bootstrap/cache

php artisan config:cache --no-interaction

exec "$@"
