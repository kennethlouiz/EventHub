# Critical workflows

[Documentation index](../README.md) · [Business rules](business-rules.md)

## Cross-layer traces

Read route groups/middleware together with controllers. Use the [codebase guide](codebase-guide.md) and [test register](documentation-register.md) for navigation.

| Workflow               | Route/controller                                     | Domain/data contract                                                      | Client                                     |
| ---------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------- | ------------------------------------------ |
| Password/2FA           | login; Auth LoginController                          | LoginProtection, Turnstile, Fortify, account models                       | auth/login and two-factor challenge        |
| Organization signup    | register + verify/resend OTP                         | RegisterController pending session, mail, Organization                    | auth/register                              |
| Admin credentials      | admin settings routes                                | current password, pendingChange/failedCode, Admin                         | admin/settings                             |
| Officer workspace      | student organization workspace route                 | membership → OrganizationContext → duty/policy checks                     | event workspace/useOfficerAccess           |
| Event verification     | organization event/sport save; admin review decision | request → EventVerification/EventPersistence → Event/review               | create/edit and verification-show          |
| Registration           | student registration endpoint                        | StoreRegistrationRequest → eligibility → registration/answers transaction | student/events/show                        |
| Payment                | participant payment endpoint                         | registration lock → ReceiptService snapshot → after-commit notification   | participants/receipt UI                    |
| QR                     | student QR + organization.attendance.scan            | signature/window → session/registration → attendance                      | qr-attendance-panel                        |
| Evaluation/certificate | student evaluation endpoint                          | response/answers → after-commit eligibility → Certificate                 | student evaluation/certificates            |
| Competition            | tournament/match/cultural/Swiss routes               | profile rules → locks/revisions → domain/calculators                      | tournament/competition components          |
| Reports                | organization reports/export routes                   | ReportFilterRequest → OrganizationReportService → resource/Blade          | reports pages                              |
| Files                  | existing uploads + storage.public                    | disk alias/key → resource URL or protected stream                         | server URLs, not direct bucket credentials |

## Verification is separate from publication

```mermaid
stateDiagram-v2
    [*] --> not_submitted
    not_submitted --> pending: submit / draft
    for_revision --> pending: resubmit / draft
    rejected --> pending: resubmit / draft
    pending --> verified: admin verifies / publish
    pending --> for_revision: return with remarks / draft
    pending --> rejected: reject with remarks / draft
    pending --> not_submitted: material edit
    verified --> not_submitted: approval-invalidating material edit
```

Active-event restrictions and concluded-event rescheduling qualify these transitions. See EventVerification and Event::reschedule.

```mermaid
flowchart LR
    Published -->|start reached| Ongoing
    Published -->|end already past| Completed
    Ongoing -->|end past| Completed
    Preserved["Draft / cancelled"] -->|lifecycle sync preserves| Preserved
```

A conditional published-to-ongoing update guards dispatch of the start notification. Delivery can fail or occur later. The scheduler ticks every minute, not at guaranteed exact event-start delivery time.

## Participation and issuance

```mermaid
sequenceDiagram
    participant S as Student
    participant L as Laravel
    participant D as Database
    participant O as Scanner
    S->>L: Registration + form answers
    L->>D: Registration and answers transaction
    L-->>S: Registration result
    S->>L: Request eligible open-session QR
    L-->>S: Signed current-window token
    O->>L: Scan for selected event
    L->>D: Check eligibility and record attendance
    L->>L: After-commit certificate recheck
    S->>L: Submit evaluation
    L->>D: Unique response + answers transaction
    L->>L: After-commit attendance/evaluation check
    L->>D: Find/create certificate
    L->>L: Notify only if newly created
```

Attendance/evaluation can arrive in either order. Both paths recheck issuance. Evaluation without attendance can be allowed while certificate eligibility still fails.

## Managed writes and realtime

```mermaid
sequenceDiagram
    participant B as Organizer
    participant L as Laravel
    participant D as Database
    participant R as Reverb
    B->>L: Mutation with revision where required
    L->>L: Workspace/duty/policy/request checks
    L->>D: Lock and verify current state
    L->>D: Persist/audit/revision
    L->>R: CompetitionUpdated after commit
    R-->>B: Private invalidation
    B->>B: Defer automatic reload while editing
    B->>L: Reload authoritative props
```

LiveSportScoreUpdated is an immediate transient-score event without that after-commit contract. Polling remains fallback. Reloads coalesce; manual refresh can discard edits. Components must clean up browser listeners, timers, media and channels.

## Storage and mail ordering

Uploads produce disk-relative keys. Resources convert public keys into delivery URLs; private files use protected endpoints. Proposal replacement writes a new object and removes its predecessor before the caller completes persistence. DB rollback cannot restore external objects.

StudentEventNotification uses synchronous database delivery and a configurable mail connection. Proposal/admin/security-code mail uses synchronous send calls. Diagnose recipient, transport, queue and attachment rendering separately from the original database mutation.
