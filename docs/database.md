# Database, migrations and data integrity

[Documentation index](../README.md) · [Development setup](development-setup.md)

## Source of truth and environments

[Models](../app/Models) define application relationships/casts. [Migrations](../database/migrations) define schema and historical transformations. This guide is a source-derived relationship map, not an inspection of a live ICTU database.

Compose uses MySQL 8.4 with database-data persistence. Local examples and phpunit.xml support SQLite, with tests using :memory:. MySQL migration/concurrency behavior must also be exercised in staging; SQLite tests cannot establish it.

## Main data groups

| Group                   | Tables/relationships                                                                                                                                           |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity                | admins, organizations, students; guard-specific password-reset tables; sessions                                                                                |
| Organization governance | organization_officers links students to organizations; organization_update_requests records reviewed identity changes                                          |
| Catalog                 | colleges, academic_programs and academic_program_college many-to-many offerings                                                                                |
| Events                  | events belongs to organization; event_collaborators holds organization/duty grants; event_schedule_days; event_verification_reviews snapshots actors/proposals |
| Registration            | event_registrations links event/student; registration_questions, registration_form_sections and registration_answers                                           |
| Attendance              | attendance_sessions belongs to event; attendances links session/event/student and polymorphic recorder                                                         |
| Evaluation              | evaluation_forms, evaluation_form_sections, evaluation_questions, evaluation_responses and evaluation_answers                                                  |
| Certificates            | certificates links event/student, issue identity and private file key                                                                                          |
| Communications          | event_announcements and notifications                                                                                                                          |
| Sport                   | sport_events → sport_teams → sport_team_members; sport_matches progression; athletics_results                                                                  |
| Cultural                | cultural_events → cultural_entries → cultural_scores; cultural_entry_student links entrants                                                                    |
| Swiss                   | swiss_tournaments owns players/rounds/pairings/audits and sport/cultural owner context                                                                         |
| Competition governance  | competition_teams and competition_protests                                                                                                                     |
| Runtime                 | platform_settings, cache/cache_locks, jobs/job_batches/failed_jobs                                                                                             |

```mermaid
erDiagram
    organizations ||--o{ events : owns
    events ||--o{ event_registrations : receives
    students ||--o{ event_registrations : registers
    events ||--o{ attendance_sessions : schedules
    attendance_sessions ||--o{ attendances : records
    students ||--o{ attendances : attends
    events ||--o| evaluation_forms : defines
    evaluation_forms ||--o{ evaluation_responses : receives
    students ||--o{ evaluation_responses : submits
    events ||--o{ certificates : issues
    students ||--o{ certificates : receives
    colleges ||--o{ academic_program_college : offers
    academic_programs ||--o{ academic_program_college : shared
```

This diagram omits many columns/relationships for readability. Inspect a specific migration/model before changing a constraint.

## Integrity contracts

- Form synchronization preserves stable question/section IDs; section removal has intentional reassignment/nulling behavior.
- Registration/answer and evaluation/answer writes use transactions. Eligibility and capacity checks are not universally locked.
- Swiss uses optimistic revisions and event/tournament locks; fixture/result workflows have their own revisions and progress checks.
- Receipt snapshots preserve payment-time display values; current catalog aliases preserve historical academic strings.
- Certificate identity is reused for event/student; file rendering/storage is a separate side effect.
- Foreign keys/cascades do not cover all semantic references, particularly academic codes/names in strings and JSON arrays.

## Fresh migrations and boot behavior

A historical sport_teams filename sorts before sport_events. [entrypoint.sh](../config/docker/entrypoint.sh) runs organizations, events and sport_events prerequisite migrations before the complete set. Use [development setup](development-setup.md) for the exact sequence.

Normal Docker Supervisor startup runs migrations automatically after config caching. A one-off app command skips the entrypoint migration block, but application boot can still execute AppServiceProvider compatibility work. Do not assume arbitrary Artisan inspection has no possible DB effects.

## Historical transformations and rollback

Not every down() restores original data:

- Initial academic catalog data uses insertOrIgnore. Its down() intentionally preserves catalog rows referenced by live data.
- CollegeSeeder and AcademicProgramSeeder reuse that migration; they do not reset existing administrator edits.
- The badminton/team-tie migration converts qualifying historical categories. Its down() drops lineup_role but does not reconstruct the previous event organization.
- Form-section rollback removes grouping columns/tables while preserving questions.
- Other sport/cultural conversions, backfills and SQLite table-rebuild migrations require individual review before rollback.

Before an operational migration, establish target, backup, expected record counts, release compatibility and restore procedure. Use a forward correction where a historical reverse path cannot faithfully restore data. This documentation did not run migrations or verify a live rollback.

## Seeders and factories

[AdminSeeder](../database/seeders/AdminSeeder.php) provisions the configured administrator without demo records. Docker startup invokes it after migrations when BOOTSTRAP_ADMIN_EMAIL is supplied; it stores a hashed password and never changes an existing matching account. See [deployment instructions](deployment.md) for setup and secret removal.

[DatabaseSeeder](../database/seeders/DatabaseSeeder.php) creates demo identities/random records then invokes EventSeeder. It is not an idempotent production account provisioning procedure. Fixed demo identities can conflict on rerun.

[EventSeeder](../database/seeders/EventSeeder.php) needs existing organizations/students and generates lifecycle examples. [StressTestSeeder](../database/seeders/StressTestSeeder.php) requires explicit isolation.

Factories may create independently parented relations. Override/recycle related event/student/category models where workflow consistency matters. A factory state does not automatically establish every eligibility/approval/attendance precondition.

Never publish default fixture passwords or seed real accounts as part of diagnostics.

## Backup and restore dependencies

Back up MySQL, Silo objects, local application data where used, and the protected configuration/key through ICTU-approved systems. Restoring DB rows alone can leave dangling proposal/template/certificate keys. Preserve APP_KEY for encrypted data compatibility.

Actual retention, encryption, point-in-time recovery, backup tooling and recovery objectives are not configured by this repository and require ICTU confirmation.
