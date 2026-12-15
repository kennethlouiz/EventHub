# Existing deployment architecture and release procedure

[Documentation index](../README.md) · [Configuration](configuration.md) · [Operations](operations.md)

This is an operator runbook, not a record of executed deployment. Campus-specific infrastructure must be confirmed by ICTU.

## What the repository deploys

[Dockerfile](../Dockerfile) builds PHP 8.4 Apache/mod_php, Composer dependencies, client/SSR bundles and runtime Node. [Compose](../compose.yaml) defines app, database and silo. There is no silo-init, Nginx or PHP-FPM service.

App Supervisor runs Apache, SSR, queue:work, reverb:start and schedule:work. It logs children to Docker stdout/stderr. Database and Silo use independent persistent volumes.

The root approved proposal PDF is copied into the production image; missing build context/file prevents that step. .dockerignore excludes private environment/dependency/cache inputs as configured.

## First installation

1. Confirm an approved release/source revision, Docker/Compose availability, storage capacity and ownership.
2. Copy .env.docker.example to .env.docker through a protected channel. Set final APP_URL, DB/key/provider/Reverb/Silo settings. Never commit the real file.
3. Generate APP_KEY only for a genuinely new installation; retain it for imported databases. The template documents an existing key-generation command.
4. Build the application:
    ```sh
    docker compose --env-file .env.docker build app
    ```
5. Provision Silo before accepting uploads. Start the Silo service through the approved procedure, create the two private buckets and restricted application identity, and configure matching app credentials. No initializer performs this.
6. Apply approved network/TLS/proxy configuration. Loopback bindings in the template expect an external proxy/tunnel.
7. Set the bootstrap administrator values in the protected environment before the first app start. Follow the dedicated procedure below.
8. Start the defined services:
    ```sh
    docker compose --env-file .env.docker up -d
    ```
    Normal app startup runs configuration caching and migrations. It is a schema/data-changing operation.
9. Verify process/readiness and complete the workflow checks in the [ICTU checklist](ictu-turnover-checklist.md). On normal Supervisor startup, the entrypoint provisions the admin after migrations. DatabaseSeeder creates demo data and is not the production bootstrap path.

For existing local uploads, keep STORAGE_BACKEND=local until the verified copy/cutover process in [operations](operations.md) is complete.

## Provision the initial administrator

1. In the protected .env.docker file, set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD to your chosen values. No credentials are supplied by default. Use an administrator address outside @my.cspc.edu.ph and a 12–128 character password containing uppercase, lowercase, numbers and symbols. Single-quote literal passwords in the environment file when they contain interpolation/comment characters.
2. Ensure the deployment environment provides these values to the app container. Compose passes them through `.env.docker`; ICTU-hosted Docker setups should add them to the protected app environment. Do not commit the password or include it in the image.
3. Build/recreate the app through the release procedure. On normal Supervisor startup, the entrypoint runs migrations and then `AdminSeeder` when `BOOTSTRAP_ADMIN_EMAIL` is set. Missing required credentials fail startup rather than creating a weak/default account. Startup skips admin provisioning when no email is configured.
4. Sign in using BOOTSTRAP_ADMIN_EMAIL and the password you supplied. The password is hashed in the database and is not printed. Repeating the seeder never resets an existing matching administrator or its two-factor configuration.
5. Remove BOOTSTRAP_ADMIN_PASSWORD from the protected environment, then recreate the app through the approved procedure to remove it from the running environment and regenerated configuration cache. The seeder safely skips password validation for an already existing matching email. Do not share resolved configuration or Docker inspection output containing secrets.
6. Complete two-factor setup and the agreed account acceptance checks.

For a local isolated installation, set the same variables in .env and run php artisan db:seed --class=AdminSeeder --no-interaction after migrations. A missing/weak password fails before creating an account. Once that email already exists, the bootstrap password is not required for a rerun. This seeder is not a password reset mechanism.

No production administrator was provisioned by this repository change; deployment requires ICTU to supply the credentials and deploy the updated image.

## Updating an installation

Before updating: identify target, back up DB/objects/configuration, preserve APP_KEY, review pending migrations and rollback limits, establish a maintenance/release window and confirm the restore path.

```sh
docker compose --env-file .env.docker build app
docker compose --env-file .env.docker up -d --force-recreate app
```

These rebuild/recreate the app and restart its long-lived processes. Startup applies migrations. Do not use volume-removing teardown as an upgrade step. Source is copied into the image, not bind-mounted; a host npm build alone does not update a running image. OPcache timestamp checks are disabled.

When intentionally updating database/Silo services too, review image tags and data compatibility separately. The Silo image is pinned in Compose; do not substitute a moving latest tag without review.

## Process and shutdown details

[Supervisor](../config/docker/supervisord.conf) manages five children and restarts failures. Queue workers have a 60-second timeout and periodic max-time recycle. Compose grants 120 seconds stop grace; individual processes have their own graceful-stop periods. These are configured limits, not a guarantee every workload finishes.

[Entrypoint](../config/docker/entrypoint.sh) prepares writable directories, caches config, manages public storage link behavior, runs prerequisite/full migrations for Supervisor startup, and execs the command. One-off commands skip that explicit migration block but can still boot Laravel.

[PHP settings](../config/docker/php.ini) set memory/upload/execution/OPcache limits. Request validation can impose lower upload limits. [Apache](../config/docker/apache.conf) serves public/ and uses the application rewrite rules.

## Ingress and acceptance

Repository host bindings default to loopback. ICTU must confirm:

- HTTPS termination and forwarded-header trust; direct-origin reachability.
- Browser WebSocket routing/origin and public Reverb scheme/host/port.
- Google/Turnstile hostname registration and cookie scope.
- Console/API exposure policy, restricted app credentials and bucket policy.
- SMTP sender approval, backup/restore tooling, monitoring, resource sizing and recovery targets.

No campus Nginx/proxy config, automated restore system, HA setup or production acceptance evidence is supplied here. Health checks are narrower than functional/security verification.
