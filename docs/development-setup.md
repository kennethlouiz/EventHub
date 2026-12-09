# Development setup

[Documentation index](../README.md) · [Database](database.md)

## Prerequisites

PHP 8.4+, Composer 2, and a Node version compatible with the locked Vite toolchain; Docker uses Node 22. Image extensions include bcmath, GD/FreeType/JPEG/WebP, intl, mbstring, OPcache, pcntl, PDO MySQL/SQLite and zip. Windows process support differs from Linux.

Use an isolated local database. Local/test SQLite configuration exists; production Compose uses MySQL 8.4. Certificates require GD and bundled Dompdf fonts. Google, Turnstile and SMTP require provider configuration owned by ICTU.

## Install

1. Obtain the source and approved proposal PDF through turnover.
2. Copy .env.example to .env; configure an isolated database before booting application commands.
3. Install locked dependencies:
    ```sh
    composer install
    npm ci
    ```
4. Generate APP_KEY only for a new installation:
    ```sh
    php artisan key:generate --no-interaction
    ```
    Preserve an existing key with imported data.
5. Prepare the selected DB and apply migration prerequisites below.
6. Use baseline catalog migration data. Demo seeding is optional and belongs only in disposable development data.
7. Local public storage requires `php artisan storage:link --no-interaction`. Silo instead requires its application delivery route and provisioned buckets.

Composer hooks and Vite/Wayfinder builds can boot Laravel. AppServiceProvider contains schema compatibility work. The composer setup shortcut also migrates/builds and is not a read-only installer.

## Fresh DB ordering

A historical sport_teams filename sorts before sport_events. Docker handles this in its entrypoint; use equivalent prerequisites locally:

```sh
php artisan migrate --no-interaction --path=database/migrations/2026_03_02_000002_create_organizations_table.php --path=database/migrations/2026_04_25_131440_create_events_table.php --path=database/migrations/2026_05_17_083954_create_sport_events_table.php
php artisan migrate --no-interaction
```

These write schema/data and were not executed for documentation. Review [rollback limitations](database.md) before reversing historical data conversions.

## Development and SSR

```sh
composer run dev
```

Runs Laravel, queue:listen, Vite and Reverb via concurrently. For time-driven lifecycle testing, separately run:

```sh
php artisan schedule:work --no-interaction
```

Built SSR development:

```sh
composer run dev:ssr
```

First builds client/SSR bundles, then runs Laravel, queue, log tailing, SSR and Reverb. No npm dev:ssr script exists. The current Vite configuration uses laravel-vite-plugin and a separate SSR process.

| Existing command           | Effect                                             |
| -------------------------- | -------------------------------------------------- |
| npm run build              | Client bundle and configured Wayfinder integration |
| npm run build:ssr          | Client and SSR bundles                             |
| npm run types              | TypeScript no-emit validation                      |
| npm run format:check       | Non-writing resource formatting check              |
| npm run lint               | ESLint --fix; changes files                        |
| composer run lint          | Pint formatter; changes files                      |
| composer run test:lint     | Pint check                                         |
| php artisan test --compact | Boots tests; requires isolated test configuration  |

## Integration checks

FILESYSTEM_DISK is not the Silo switch; explicit public/private aliases follow STORAGE_BACKEND. See [configuration](configuration.md) and [operations](operations.md).

MAIL_MAILER=log does not deliver registration OTPs. Use approved test SMTP for end-to-end mail testing. Google callback must match the provider registration and app scheme/host. Turnstile requires valid hostname/site settings.

Never infer external integration health from a successful build. Use [ICTU acceptance checks](ictu-turnover-checklist.md).
