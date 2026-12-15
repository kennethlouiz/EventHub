# ICTU technical turnover checklist

[Documentation index](../README.md) · [Documentation register](documentation-register.md)

Unchecked items require verification; this list is not a certificate of compliance. Assign an ICTU owner, evidence reference and acceptance date for each operational item. Keep sensitive evidence in an approved private system.

## Source and knowledge transfer

- [ ] Identify release revision, repository ownership, access and dependency lock files.
- [ ] Confirm the approved proposal PDF/build input and institutional rule version.
- [ ] Review architecture, module map, permissions and state diagrams with incoming maintainers.
- [ ] Trace one approval, registration, attendance, certificate and report from route to test.
- [ ] Confirm documentation standards and future review ownership.
- [ ] Review unchanged defects/decisions in authorization/business-rules and assign separate work.

## Protected configuration and infrastructure

- [ ] Transfer configuration/APP_KEY through a secure channel; preserve key for imported data.
- [ ] Confirm domain, HTTPS, proxy trust, direct-origin exposure and session cookies.
- [ ] Confirm three-service Compose topology and five app child processes.
- [ ] Confirm SMTP sender/TLS/authentication and Google/Turnstile hostname registration.
- [ ] Confirm private Silo buckets, restricted app identity and console/API exposure.
- [ ] Confirm disk capacity, image/version retention and logging/monitoring ownership.
- [ ] Confirm migration window and historical prerequisite ordering.
- [ ] Configure bootstrap admin values in the protected deployment environment, deploy, verify login, remove the bootstrap password, and complete two-factor setup without demo credentials.

## Workflow acceptance in staging

- [ ] Organization registration delivers OTP, verifies, expires and resends correctly.
- [ ] Student Google/password-exception and confirmed 2FA paths meet approved policy.
- [ ] Admin email/password flows enforce timing/attempts and agreed session-revocation behavior.
- [ ] Officer workspace/duties and collaborator restrictions reject unauthorized writes.
- [ ] Event submit/return/reject/verify, material edits and rescheduling follow intended rules.
- [ ] Registration checks eligibility/capacity/deadline and preserves structured Other answers.
- [ ] Payment/waiver and immutable receipt behavior are verified.
- [ ] QR clock/window, duplicate scan, session dates/gaps and lateness are verified.
- [ ] Evaluation waiver and stricter certificate eligibility are understood.
- [ ] Certificate image/PDF generation, private storage and email attachments work.
- [ ] Announcements/in-app/mail notifications and failed-delivery handling work.
- [ ] Sport/cultural/Swiss scoring, revisions, locks, corrections and finalization are exercised.
- [ ] Realtime plus polling fallback do not overwrite unsaved edits.
- [ ] Report/export filters, denominators, weighting and null handling are reconciled.
- [ ] Catalog deactivation/deletion and historical aliases are verified.
- [ ] Public/private upload readback and a Silo migration/cutover rehearsal are complete.
- [ ] Browser camera permission/secure context, draft recovery and supported devices are checked.

## Recovery and operations

- [ ] Verify readiness plus functional checks; do not substitute one for the other.
- [ ] Establish coordinated DB/object/config backups and test restoration.
- [ ] Confirm retention, encryption, RPO/RTO and recovery ownership.
- [ ] Document queue failures/retries, scheduler monitoring, SSR/Reverb incidents and escalation.
- [ ] Confirm safe release rollback, including post-cutover objects and irreversible migrations.
- [ ] Review isolated load-harness prerequisites before any approved load test.

## Items unavailable from the workspace

Campus infrastructure, deployed secret values, provider dashboards, live bucket policies, actual backup evidence, capacity targets, production test results and ICTU's formal acceptance rubric require ICTU confirmation. A documentation implementation does not establish these facts.
