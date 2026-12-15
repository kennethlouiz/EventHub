# CSPC EventHub

CSPC EventHub manages campus organizations, events, registration, attendance, evaluations, certificates, and sports/cultural competitions. This repository contains the Laravel backend, Inertia/React frontend, database history and Docker deployment definition.

Start with [development setup](docs/development-setup.md), [architecture](docs/architecture.md), and the [ICTU turnover checklist](docs/ictu-turnover-checklist.md).

## Stack and runtime

PHP 8.4+, Laravel 13, Fortify, Socialite, Reverb, Wayfinder, Dompdf, Inertia 3, React 19, TypeScript, Tailwind CSS 4 and Vite 7. Exact constraints/locks: [composer.json](composer.json), [composer.lock](composer.lock), [package.json](package.json), [package-lock.json](package-lock.json).

Compose defines three long-running services: app, database (MySQL 8.4), silo (S3-compatible storage). The app uses Apache/mod_php, with Supervisor-managed SSR, queue, Reverb and scheduler processes. No silo-init, Nginx or PHP-FPM service is defined.

[vite.config.ts](vite.config.ts) currently uses laravel-vite-plugin and resources/js/ssr.tsx. An installed @inertiajs/vite package does not mean its automatic SSR integration is active.

## Development commands

After configuring an isolated development database and following the migration prerequisites:

```sh
composer install
npm ci
composer run dev
```

For built SSR development use `composer run dev:ssr`, not npm run dev:ssr. The ordinary dev script runs Laravel, queue, Vite and Reverb; the SSR script builds bundles and runs a separate SSR server. Neither starts the scheduler. See [development setup](docs/development-setup.md).

These are instructions for operators, not commands executed by this documentation update. Composer/build/Artisan commands can boot Laravel, including historical schema compatibility work in AppServiceProvider. Do not point a development checkout at production.

## Documentation

| Guide                                                      | Purpose                                            |
| ---------------------------------------------------------- | -------------------------------------------------- |
| [Architecture](docs/architecture.md)                       | Boundaries, runtime processes and dependencies     |
| [Development setup](docs/development-setup.md)             | Prerequisites, environment and commands            |
| [Codebase guide](docs/codebase-guide.md)                   | Module navigation and extension points             |
| [Business rules](docs/business-rules.md)                   | Eligibility, state, calculations and limitations   |
| [Authorization](docs/authorization.md)                     | Guards, permissions, workspaces and trust          |
| [Workflows](docs/system-workflows.md)                      | Cross-layer traces and state diagrams              |
| [Database](docs/database.md)                               | Relationships, migrations, seeders and rollback    |
| [Configuration](docs/configuration.md)                     | Environment keys and integration dependencies      |
| [Deployment](docs/deployment.md)                           | Existing Docker architecture and release procedure |
| [Operations](docs/operations.md)                           | Processes, storage and maintenance                 |
| [Troubleshooting](docs/troubleshooting.md)                 | Diagnostics and recovery                           |
| [Testing](docs/testing.md)                                 | PHP/Node suites and isolated load harness          |
| [Documentation standards](docs/documentation-standards.md) | PHPDoc, JSDoc and maintenance                      |
| [Documentation register](docs/documentation-register.md)   | Coverage, source/test links and evidence           |
| [ICTU checklist](docs/ictu-turnover-checklist.md)          | Handover verification and confirmations            |

## Initial administrator

Use the dedicated [administrator provisioning procedure](docs/deployment.md). Docker startup runs AdminSeeder after migrations when BOOTSTRAP_ADMIN_EMAIL is configured; it has no default login and does not reset an existing account. DatabaseSeeder remains demo data.

## Source boundaries

First-party code is under app, routes, config, database and maintained resources files. Tests are under tests and resources/js/lib/\*.test.mjs. Do not hand-edit generated resources/js/actions, resources/js/routes, resources/js/wayfinder, dependency directories, caches or compiled assets.

The approved intramurals proposal is a build input and rule provenance reference. Its historical 2025 dates are not automatic current event deadlines.

## Acceptance limits

These guides describe implementation, not security, performance, reliability or compliance certification. ICTU must confirm campus domains, TLS/proxy rules, SMTP, bucket policies, backups, recovery objectives and production acceptance.

Keep secrets outside source/documentation; preserve APP_KEY when importing existing data. Database rows and uploaded objects require coordinated backups.
