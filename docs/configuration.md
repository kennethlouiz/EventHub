# Configuration reference

[Documentation index](../README.md) · [Deployment](deployment.md)

## Configuration sources

[.env.example](../.env.example) is the local template; [.env.docker.example](../.env.docker.example) is the deployment template. Actual .env/.env.docker contents are private and were not inspected for this documentation. [Config files](../config) and [Compose](../compose.yaml) determine precedence.

Compose interpolation requires `--env-file .env.docker`; the app's env_file is a separate mechanism. Compose environment entries override values supplied through that env_file. Several runtime values are deliberately fixed by Compose (production/debug, DB host, sessions/cache/queue, SSR and internal Reverb).

Never copy secrets into this guide. Use an approved secret store or protected environment file. Frontend VITE values and Reverb public connection data are visible to browsers.

## Application, DB and sessions

| Keys                                                                      | Meaning/dependency                                                                      |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| APP_NAME, VITE_APP_NAME                                                   | Server branding versus build-time client name                                           |
| APP_ENV, APP_DEBUG                                                        | Compose forces production/false                                                         |
| APP_KEY, APP_PREVIOUS_KEYS                                                | Encryption compatibility; preserve existing key with imported data                      |
| APP_URL                                                                   | Canonical external scheme/host/port; generated storage/provider links depend on it      |
| APP_TIMEZONE                                                              | Runtime date interpretation; default examples use Asia/Manila                           |
| APP_LOCALE, APP_FALLBACK_LOCALE                                           | Translation defaults                                                                    |
| APP_BIND_ADDRESS, APP_PORT, IMAGE_TAG                                     | Compose host binding and application image tag                                          |
| DB_CONNECTION, DB_HOST, DB_PORT                                           | Compose fixes mysql/database/3306 internally                                            |
| DB_DATABASE, DB_USERNAME, DB_PASSWORD, MYSQL_ROOT_PASSWORD                | DB creation/access; use separate protected application/root passwords                   |
| SESSION_DRIVER, SESSION_LIFETIME, SESSION_ENCRYPT                         | Compose uses DB sessions; lifetime is server-side configuration                         |
| SESSION_SECURE_COOKIE, SESSION_DOMAIN, SESSION_SAME_SITE                  | Align with actual TLS/domain deployment                                                 |
| CACHE_STORE, QUEUE_CONNECTION                                             | Compose uses database; requires migrated runtime tables                                 |
| DB_QUEUE_RETRY_AFTER                                                      | Must exceed worker timeout to avoid overlapping retries                                 |
| INACTIVITY_TIMEOUT_MINUTES                                                | Student browser warning threshold                                                       |
| INACTIVITY_TIMEOUT_MINUTES_ORGANIZATION, INACTIVITY_TIMEOUT_MINUTES_ADMIN | Separate role thresholds, default 30 minutes                                            |
| INACTIVITY_WARNING_SECONDS, INACTIVITY_WARNING_MINUTES                    | Warning duration is added after idle threshold; seconds takes precedence in client hook |

Runtime files: [app](../config/app.php), [database](../config/database.php), [session](../config/session.php), [cache](../config/cache.php), [queue](../config/queue.php), [inactivity](../config/inactivity.php).

Stored PlatformSetting timezone does not globally replace APP_TIMEZONE. Several stored switches have no identified enforcement consumers; see [business rules](business-rules.md).

## One-time administrator provisioning

[AdminSeeder](../database/seeders/AdminSeeder.php) reads [bootstrap-admin.php](../config/bootstrap-admin.php). Set BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD in the protected deployment environment to provision an administrator. The Docker entrypoint invokes it after migrations on normal Supervisor startup when BOOTSTRAP_ADMIN_EMAIL is set; there is no fallback email/password. Existing matching administrators are safe on startup reruns.

Use a non-student email and a 12–128 character password with uppercase, lowercase, numbers and symbols. Existing matching administrators are left unchanged, including password and two-factor setup. Remove the bootstrap password from the protected environment after provisioning and refresh/recreate the app configuration as described in [deployment](deployment.md).

## Mail and identity providers

| Keys                                                            | Meaning                                                                          |
| --------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| MAIL_MAILER                                                     | log is not delivery; use ICTU-approved transport for OTPs                        |
| MAIL_HOST, MAIL_PORT, MAIL_SCHEME, MAIL_USERNAME, MAIL_PASSWORD | SMTP endpoint/TLS/authentication; provider-specific details require confirmation |
| MAIL_FROM_ADDRESS, MAIL_FROM_NAME                               | Approved sender identity                                                         |
| MAIL_NOTIFICATION_QUEUE                                         | Student notification mail connection; Compose uses database                      |
| GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI     | Student OAuth; callback must exactly match provider registration                 |
| TURNSTILE_ENABLED, TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY     | Site/hostname plus server verification configuration                             |

See [mail](../config/mail.php), [services](../config/services.php), [Fortify](../config/fortify.php), [auth](../config/auth.php). Synchronous OTP/proposal mail is not repaired by starting a queue worker alone.

Other standard mail/provider options remain in config; no Postmark/SES/Slack service is established by their presence in default configuration.

## Realtime and SSR

| Keys                                                         | Meaning                                                                 |
| ------------------------------------------------------------ | ----------------------------------------------------------------------- |
| BROADCAST_CONNECTION                                         | Compose selects reverb                                                  |
| REVERB_APP_ID, REVERB_APP_KEY, REVERB_APP_SECRET             | Shared internal publisher/server identity; key is public, secret is not |
| REVERB_HOST, REVERB_PORT, REVERB_SCHEME                      | Laravel internal publisher endpoint; Compose uses loopback HTTP         |
| REVERB_SERVER_HOST, REVERB_SERVER_PORT                       | Server listener within app container                                    |
| REVERB_BIND_ADDRESS, REVERB_BIND_PORT                        | Compose host exposure                                                   |
| REVERB_PUBLIC_HOST, REVERB_PUBLIC_PORT, REVERB_PUBLIC_SCHEME | Browser connection; must match campus TLS/proxy address                 |
| REVERB_ALLOWED_ORIGINS                                       | Allowed browser origins; match final deployment                         |
| LIVE_SCORE_CACHE_STORE                                       | Transient score store; shared store needed across replicas              |
| INERTIA_SSR_ENABLED, INERTIA_SSR_URL                         | Compose enables local SSR at its configured loopback service            |

See [realtime](../config/realtime.php), [Reverb](../config/reverb.php), [broadcasting](../config/broadcasting.php), [Inertia](../config/inertia.php). Internal and external addresses need not be identical.

## Silo/local storage

| Keys                                                | Meaning                                                                 |
| --------------------------------------------------- | ----------------------------------------------------------------------- |
| STORAGE_BACKEND                                     | Only local or silo; invalid values fail configuration loading           |
| FILESYSTEM_DISK                                     | Unqualified disk operations, not the switch for public/private aliases  |
| SILO_ENDPOINT, SILO_REGION                          | App S3 API endpoint/region; container default uses silo:9000            |
| SILO_PUBLIC_BUCKET, SILO_PRIVATE_BUCKET             | Provision both private buckets before cutover                           |
| SILO_ACCESS_KEY_ID, SILO_SECRET_ACCESS_KEY          | Restricted application identity for file operations                     |
| SILO_ROOT_USER, SILO_ROOT_PASSWORD                  | Storage administrator/console identity; Compose clears these inside app |
| SILO_BIND_ADDRESS, SILO_API_PORT, SILO_CONSOLE_PORT | Operator host exposure                                                  |

[filesystems.php](../config/filesystems.php) uses path-style S3 addressing and private visibility without ACL readback. The public alias delivers URLs through Laravel /storage. local remains a fixed private local root; legacy_public/silo_public/silo_private are explicit migration aliases.

There is no bucket/user initializer service. Root credentials do not automatically create the restricted app user or buckets. See [operations](operations.md).

AWS\_\* and generic s3 disk options are separate fallback configuration, not evidence the application uses AWS or that a Redis/SQS service exists in Compose.

## Cache and change management

The entrypoint caches configuration. Editing an environment file does not update an already running container's environment. Recreate the app through the approved release process after validating changes; rebuild for build-time values/code. Queue/SSR/Reverb processes are long-lived.

Do not use config dumps or resolved Compose output in shared tickets without redaction. ICTU must supply final domain, proxy trust model, SMTP/provider credentials, storage policy, backup ownership and environment-specific capacity settings.
