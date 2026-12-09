# Business rules and implementation limits

[Documentation index](../README.md) · [Authorization](authorization.md)

These describe current implementation. Policy changes need separate behavior changes and tests.

## Accounts and settings

Password login searches admin then organization; the test-domain exception also searches students. Normal institutional student login uses Google. Google account linking/avatar behavior differs from password login.

Organization registration stages submitted data in session, sends mail, then creates the account after OTP verification. Never log pending state. Organization approval and profile completion are separate gates. Core identity/affiliation edits can require review; description/office edits can be applied immediately. Institutional affiliation clears college department.

Admin email changes require current password and distinct codes to current/proposed mailboxes. Codes expire after ten minutes; resends wait sixty seconds; five failures discard pending state. State is bound to account ID, email and password fingerprint. Password changes verify current password/code, save, then invalidate the current session. This does not establish global session revocation.

## Event verification and scheduling

[EventVerification](../app/Support/EventVerification.php) has not_submitted, pending, for_revision, verified and rejected states. Event status separately uses draft, published, ongoing, completed and cancelled.

- Submission forces draft/pending and requires a proposal if none exists.
- Material fields cover venue/location, start/end, schedule mode and selected days.
- Material changes invalidate pending approval and verified draft/published approval.
- Active non-concluded event schedule/venue changes are rejected.
- Material rescheduling of verified concluded events demotes to draft/not_submitted.
- Admin verification rechecks venue, publishes and applies schedule-derived status.
- Return/reject require remarks and restore draft.
- Admin moderation cannot publish/start an unverified event.
- hasConcluded() treats draft/cancelled as false, completed as true, otherwise checks end time.
- Scheduled synchronization runs every minute; some page requests also trigger it.

Specific-day schedules have gaps. Outer bounds do not make all intermediate days eligible. AppDateTime exports application-timezone wall clocks; other ISO timestamps can carry offsets. Do not treat them interchangeably.

## Registration and answers

[RegistrationController](../app/Http/Controllers/Student/RegistrationController.php) checks status/conclusion, registration toggle, deadline, academic eligibility, duplicates and capacity. Registered/waitlisted rows count toward capacity; successful normal registration writes registered. An inactive prior row can be reused.

Preliminary capacity checks occur before the transaction without an event-capacity row lock. Do not claim a hard concurrent overbooking guarantee.

Registration/payment defaults and replacement answers persist together; notification follows commit. Fee-bearing registrations become unpaid or automatically waived according to academic exemptions.

Option answers accept legacy scalar/list and structured selected_options/other_selected/other_text input. Unknown questions/options are rejected. Other text is trimmed/limited and persisted separately as well as in display text.

[SyncFormQuestions](../app/Support/SyncFormQuestions.php) preserves IDs. Removing sections moves questions to a prior retained section/unsectioned group; other omitted questions are deleted. Unsectioned questions order first. The caller owns the transaction and the retained form is limited to 50 question IDs.

## Payments and receipts

Payment changes lock the registration. Newly paid rows receive an immutable snapshot. Custom templates apply only when their update timestamp is not later than payment. New payments use default layout version 2 when applicable. Later event/template edits do not rewrite snapshots.

Paid and waived differ; exemption is not a paid receipt. Participant listing may persist automatic waiver reconciliation with saveQuietly(). See [ReceiptService](../app/Services/ReceiptService.php).

## Attendance, evaluation and certificates

QR tokens are HMAC-signed base64 JSON, not encrypted. Payload binds registration, student, event, session and the current server-clock window. Windows are ten seconds; remaining lifetime is 1–10 seconds. Previous windows are rejected. APP_KEY and clocks must be consistent across instances.

The scan controller separately checks scanner access/duty and event/session/student eligibility. Expected failures use HTTP 422 codes. Existing check-ins return 200; new ones return 201. Browser throttling is not server duplicate-write enforcement.

Manual sessions require the eligible app-timezone date/start. end_time marks lateness after the full end minute; it does not close the session. System roster attendance uses a closed system session.

Evaluation requires an eligible active registration, open/started form and its attendance rule. An evaluation attendance waiver does not waive certificate attendance. Certificate eligibility requires evaluation plus attendance; it is rechecked after commit from both workflows. Existing certificates are reused; notification happens only on creation. Certificate::issueFor() itself does not enforce eligibility.

Roster revocation checks sports memberships, preserves concluded history and retains synthetic attendance when independent manual attendance exists.

## Competitions

Scoring profiles have different units: sets, rubbers, points, chess boards, combat rounds and metrics are not interchangeable with placement awards.

Fixture generation/correction respects progress, participants, revisions and downstream results. The implemented grand final records a winner without creating another reset match. Schedule conflict checks are within one SportEvent, not all sports in the parent event.

Swiss mutations lock event then tournament, check/increment revision and audit. Published rounds contribute to standings. Points use hundredths and Sonneborn-Berger products ten-thousandths. Pairing avoids repeated opponents/byes with deterministic score/seed/color preferences and bounded search; no full FIDE-compliance claim is made. Corrections retain published later rounds. Public views omit organizer-only mutation/audit data.

Cultural finalization requires confirmed participation and explicit ordered podium IDs for up to three participants. It does not automatically infer the podium from averages. Athletics caps, participation/result status, placement awards and overall subpoints are defined in their calculators. Consult [Support](../app/Support).

[CSPC rules](../app/Support/CspcIntramuralsRules.php) document proposal page provenance. Historical source dates do not override current event deadlines.

## Reports

[OrganizationReportService](../app/Support/OrganizationReportService.php) applies normalized filters and loaded relations.

| Metric                                  | Meaning                                                               |
| --------------------------------------- | --------------------------------------------------------------------- |
| Eligible population                     | Filtered registered + waitlisted students per event                   |
| Event attendees                         | Unique students within that event, across sessions                    |
| Dashboard/attendance distinct_attendees | Sum of per-event unique counts                                        |
| Registration summary attended           | Students deduplicated across selected events                          |
| Event average                           | Eligible rating-answer mean, two decimals                             |
| Dashboard average                       | Unweighted mean of non-null event averages                            |
| Evaluation-section average              | Answer-count weighted question means, using rounded question averages |
| Percentages                             | One decimal; zero denominator returns zero                            |
| No ratings                              | null, not zero                                                        |
| No-shows                                | Eligible minus attended, clamped at zero                              |

Do not reconstruct totals from paginated visible rows. Admin reports have separate calculations.

## Catalog and storage

Codes are immutable in update requests. Aliases resolve old spellings. New academic choices require active college/program/offering; an unchanged historical choice can remain selectable. Deletion checks historical strings and event eligibility/exemption arrays; in-use entries require deactivation.

Public/private disk aliases select local/Silo. Silo public objects are delivered through Laravel from a private bucket. Proposals/generated student certificate files use protected access. DB/S3/SMTP do not form a distributed transaction.

## Stored controls without confirmed enforcement

Source references for public_registration_enabled, event_auto_approval_enabled and max_registration_days were found in settings storage/validation/presentation, not corresponding enforcement consumers. Do not assume those switches disable signup, auto-verify events or constrain deadlines. Stored timezone does not globally replace config('app.timezone'). These unchanged gaps require a separate product/security decision.
