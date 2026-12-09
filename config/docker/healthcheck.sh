#!/bin/sh
set -eu
# Readiness only: SMTP, S3 permissions and complete user workflows still need the
# acceptance checks described in docs/ictu-turnover-checklist.md.

cd /var/www/html

supervisorctl --configuration=/etc/supervisor/eventhub.conf \
    status web ssr queue reverb scheduler > /dev/null
curl --fail --silent --show-error --max-time 3 http://127.0.0.1:8080/up > /dev/null
curl --fail --silent --show-error --max-time 3 http://127.0.0.1:8081/up > /dev/null
php artisan inertia:check-ssr --no-interaction > /dev/null
