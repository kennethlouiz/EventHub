# Troubleshooting

[Documentation index](../README.md) · [Operations](operations.md)

## Diagnostic discipline

Identify the environment, release, timestamp, account role/workspace, route and HTTP status first. Inspect a redacted failure, not credentials or an entire environment dump. A passed health check covers readiness, not the full workflow.

Use existing status/log commands:

```sh
docker compose --env-file .env.docker ps
docker compose --env-file .env.docker logs --tail=100 app
docker compose --env-file .env.docker exec app supervisorctl --configuration=/etc/supervisor/eventhub.conf status
```

Commands that boot Laravel can trigger compatibility work; use approved environments. Never use migrate:fresh, arbitrary seeders or volume deletion as a troubleshooting shortcut.

## Symptoms and recovery

| Symptom                                            | Check                                                                                                 | Recovery/limit                                                                                     |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Oversized logo/unformatted page                    | Client asset requests, manifest/build output, stale image, APP_URL/proxy scheme                       | Rebuild/recreate app through release procedure; host npm build alone does not replace image assets |
| Registration says verification code cannot be sent | Synchronous mail exception, MAIL_MAILER, SMTP reachability/authentication, sender/TLS                 | Correct protected SMTP configuration and resend through UI; log mailer is not delivery             |
| Notification appears in-app but no email           | Configured mail queue, worker, failed job, recipient, rendering                                       | Diagnose/retry approved failed work; DB notification and mail have separate outcomes               |
| Certificate mail/download fails                    | Private object, public template, GD/fonts/memory, PNG/PDF conversion, cache lock                      | Restore missing referenced data or correct environment; do not silently replace historical records |
| Upload not visible in Silo                         | STORAGE_BACKEND, selected disk alias, internal endpoint, exact bucket/key, app credentials            | Verify a new upload/readback; console-only upload does not prove application integration           |
| Public image returns 404                           | Stored key/legacy URL normalization, public bucket object, Laravel storage route, stale local symlink | Restore/correct the object/reference; private bucket need not become anonymous                     |
| Proposal/certificate access denied                 | Actual role, workspace, policy/duty, own-record endpoint                                              | Resolve intended permission; do not bypass protected delivery                                      |
| Silo migration stops                               | Exit status, permissions/connectivity, checksum/conflicting target                                    | Originals remain; earlier copies may remain. Reconcile conflict before retry/cutover               |
| Database app connection fails                      | Service health, database DNS, configured DB name/user/password, migrated runtime tables               | Correct intended environment; do not recreate/delete data volume                                   |
| Fresh migration references missing sport table     | Historical filename prerequisite order                                                                | Use documented prerequisite sequence in a disposable/new installation                              |
| Pending migrations fail during startup             | App logs, compatible backup/schema, selected image                                                    | Stop blind restarts, review failed migration and restore/forward-correction plan                   |
| Reverb disconnects                                 | Public vs internal address, TLS, origins, proxy WebSocket upgrade, private auth                       | Fix ingress/config; browser fallback polling is not proof realtime works                           |
| Scores appear stale                                | Editing block, navigation/in-flight request, private channel/polling, cache vs committed result       | Save/cancel local edits or explicitly refresh; manual refresh can discard changes                  |
| Swiss stale revision                               | Another mutation changed tournament state                                                             | Reload authoritative state and re-enter intent; do not blindly replay stale requests               |
| QR invalid/expired                                 | Current token, server clocks, consistent APP_KEY, correct event/session                               | Regenerate current QR; ten-second boundaries leave less than ten seconds remaining                 |
| Attendance session unavailable                     | Date/start/gap day/open state/concluded event                                                         | Select/open an eligible session; end_time is lateness cutoff, not auto-close                       |
| Evaluation exists but no certificate               | Attendance requirement, committed response, after-commit path                                         | Certificate needs both attendance and evaluation even with evaluation waiver                       |
| Status did not advance                             | Scheduler child, next tick, date/timezone/status/verification                                         | Restore scheduler and inspect source rules; do not manually alter status to conceal cause          |
| Officer can see tab but write denied               | Membership/workspace, effective event grant, required duty, owner-only rule                           | UI is advisory; resolve server-authorized context                                                  |
| Catalog deletion rejected                          | Alias/history/event rules reference the entry                                                         | Deactivate rather than destroy historical identity                                                 |
| Setting saved but behavior unchanged               | Whether a consumer exists; config cache vs stored DB preference                                       | See known inactive switches in business-rules; do not assume UI switch enforces policy             |
| Draft recovery unavailable/lost image              | Browser storage permissions/quota, IndexedDB, session ownership/age                                   | Recovery is best-effort; reselect missing files and submit normally                                |
| SSR error                                          | Built SSR bundle, Node, Supervisor ssr, browser-only module usage                                     | Rebuild/check process; avoid assuming every window/navigator reference is SSR-safe                 |

## Live admin indicators

If Organizations/Events badges or rows are stale, verify the rebuilt app image, the admin attention endpoint, the private-channel auth request, Reverb public host/origin/TLS and the browser network connection. The UI recovers through polling without a manual page refresh; a hidden tab waits until visible again. Organization signup becomes countable after OTP verification creates the pending account.

Rows intentionally wait while a detail/review dialog is open, although badge and safe summary counts remain live. Close the dialog to apply pending rows. Existing search/filter/pagination can legitimately keep a newly created row out of the current table slice. Zero pending items hides the visual badge/dot.

## Source-specific caveats

Public event detail naming does not mean anonymous access. Global session revocation is not established by current-session logout. Host/proxy/CSRF and OAuth decisions require separate security review, not permissive workarounds.

When reporting an unrelated defect, record a minimal reproduction, expected/actual behavior, affected entry points and a focused test proposal. Keep behavior fixes separate from documentation-only changes.

Actual alerting, retention, incident escalation, restore tooling and production runbook ownership must be confirmed by ICTU.
