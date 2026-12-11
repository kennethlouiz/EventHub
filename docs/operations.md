# Operations

[Documentation index](../README.md) · [Troubleshooting](troubleshooting.md)

## Routine status and process inspection

Run these only against the intended environment; output can contain private operational data.

```sh
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs --tail=100 app
docker compose --env-file .env.docker exec app supervisorctl --configuration=/etc/supervisor/eventhub.conf status
```

The five app children are web, ssr, queue, reverb and scheduler. The custom health check queries Supervisor, HTTP readiness, Reverb readiness and inertia:check-ssr. It does not prove SMTP delivery, S3 write permission or complete user workflows.

## Queue, mail and scheduler

Compose uses database queue/cache/session tables. queue:work is managed by Supervisor, retries up to three times, sleeps between jobs and recycles after max-time. Keep retry_after above timeout. Diagnose failed jobs before retrying; replay can repeat external effects.

StudentEventNotification writes the database channel synchronously and queues mail using mail.notification_queue. The configured connection matters: sync can block/fail the request. Certificate mail can fail during GD/storage/PDF attachment generation before SMTP is contacted.

Administrator codes, organization OTP and verification-decision/submission mail are synchronous sends. A healthy queue is not proof those transports work.

[routes/console.php](../routes/console.php) runs lifecycle synchronization every minute with withoutOverlapping(). It advances statuses and dispatches start notices; page controllers can also synchronize. Without a scheduler or traffic, time-driven state may remain stale.

## Live admin Organizations and Events

Admin layouts subscribe to the private admin.overview channel. AdminOverviewUpdated is an after-commit invalidation marker with no organization/event records in its payload. Only the admin guard with an actual Admin identity can subscribe or request GET /admin/attention.

The counts endpoint supplies pendingOrganizations (status pending) and pendingEvents (verification pending), independently of table filters. Organizations profile-update requests remain separate from the registration badge. Counters are read from the database, not incremented from messages.

The layout coalesces updates for 300 ms. On Organizations/Events, partial reloads preserve the URL, filters, sort, pagination, selected tab, local state and scroll. Open dialogs defer row replacement while counts and safe summary props continue updating. User visits/mutations pause and cancel background requests; queued work resumes after completion.

Visible tabs poll every 15 seconds while disconnected and every 30 seconds while connected. Focus, visibility restoration, reconnection and online events trigger recovery. Hidden tabs pause refresh requests. Logout/unmount aborts requests and removes timers/listeners/channels. Raw SQL, mass updates and suppressed model events rely on this recovery path.

A running Docker app needs a rebuilt/recreated image to receive these PHP/JS changes. No schema migration, new package or extra container is required. Existing Reverb public/internal configuration still needs to match deployment ingress.

## Realtime and SSR

Reverb runs inside app, while public host/port/scheme/origins must match ingress. CompetitionUpdated is a post-commit invalidation; LiveSportScoreUpdated is immediate transient display data. Browser polling is fallback. Live score cache expires after one day and is not committed match history.

SSR requires the built bundle and Node runtime. Current integration uses a separate process. SSR readiness alone does not prove every page is browser-independent; use [testing](testing.md).

## Provision Silo

1. Use the protected administrator credentials from the deployed environment/secret store to access the console through the ICTU-approved route/tunnel.
2. Create SILO_PUBLIC_BUCKET and SILO_PRIVATE_BUCKET with matching names; keep buckets private.
3. Create the restricted application identity matching SILO_ACCESS_KEY_ID/SILO_SECRET_ACCESS_KEY. Grant only needed operations on these buckets; validate read/write/delete/list and any multipart requirements in staging.
4. Configure the application endpoint reachable from inside its container, normally service DNS rather than host localhost.
5. Verify a small public upload through its Laravel URL and a private proposal/certificate through the protected endpoint. Do not make private files anonymous to solve delivery errors.

There is no silo-init service. Root console login does not establish application credentials automatically. Public media is delivered through Laravel /storage from a private bucket.

## Copy existing local files and cut over

Use a maintenance window/quiesced uploads to avoid divergence during the copy:

1. Back up local files, DB references, keys and destination state.
2. Provision buckets/credentials while live STORAGE_BACKEND stays local.
3. Inspect the local source inventory:
    ```sh
    docker compose --env-file .env.docker exec app php artisan storage:migrate-to-silo --dry-run --no-interaction
    ```
4. Copy and verify:
    ```sh
    docker compose --env-file .env.docker exec app php artisan storage:migrate-to-silo --no-interaction
    ```
5. Review exit status/counts and actual public/private readback. Resolve failures before cutover.
6. Change protected deployment configuration to STORAGE_BACKEND=silo and recreate the app through the approved release process.
7. Verify new upload/read/delete paths and protected access. Retain originals until the approved recovery/retention period ends.

The command copies legacy_public→silo_public and local→silo_private, skips hidden/temp paths, checks SHA-256, skips identical targets and stops on conflicting targets without overwriting. Dry-run counts local sources; it does not prove destination connectivity or permissions.

There is no batch rollback. Earlier copies and an object that failed verification can remain. Originals are retained. Diagnose conflicts/checksum failures before retrying; do not delete originals merely because the command exited successfully.

Cutover rollback is not just switching a flag after new writes: reconcile objects created in Silo since cutover, preserve DB references and use the approved restore plan.

## Certificates, backups and maintenance

Generated student PNGs live on the private disk and use a cache lock during creation. The authenticated default preview uses the same GD renderer as issued images. Both organization editors support bundled DejaVu Serif, Sans and Sans Mono fonts independently for recipient names and main text. Choices persist on the event; uploaded backgrounds use only the recipient font. Default layouts manage placement; offsets apply to uploaded backgrounds. Email and bulk PDFs embed saved PNGs without redrawing text. Bulk pages use the event paper size and fit images without stretching. Missing/corrupt saved files raise errors. Later edits do not rewrite saved copies.

Deploy the font-column migration and rebuild frontend assets. Preview legacy default-copy repairs with `php artisan certificates:repair-default`; restrict scope with repeatable `--event=ID`. Apply the reviewed scope with `--apply --no-interaction`. Repair uses current student/event/font details and retains IDs, codes and issue dates; no notifications are resent. New and repaired default images use the `-default-v2.png` suffix. Already updated copies and events currently using uploaded templates are skipped. Historical template settings are unavailable, so selection uses the current event template.

Repair acquires the existing per-certificate lock, validates the original PNG and backs it up with a manifest under private `student-certificates/backups/default-v2/{certificate-id}/`. Original objects remain intact. Only a verified replacement is referenced by the database. Failures retain the old reference and cause an unsuccessful exit; inspect errors before retrying. Missing/corrupt originals require recovery. For rollback, verify the backup and manifest, recover the original private object if needed, then restore `file_path` from the manifest under the same lock without changing certificate identity. Previously downloaded files and delivered attachments cannot be replaced.

Back up DB, Silo objects, local application data where used, APP_KEY and protected configuration coherently. Named volumes are persistence, not backups. Actual backup tooling/retention/restore tests require ICTU confirmation.

Existing maintenance commands include eventhub:prune-orphan-registrations (destructive, confirmation/force), sports:repair-lower-quarterfinals (preview unless --apply), and volttest:verify-integrity (isolated synthetic target only). Review their source/--help in an approved environment before use; they are not routine production recovery shortcuts.
