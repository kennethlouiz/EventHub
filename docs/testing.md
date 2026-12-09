# Testing and validation

[Documentation index](../README.md) · [Documentation register](documentation-register.md)

## Existing tools and isolation

[phpunit.xml](../phpunit.xml) selects Unit/Feature suites and testing configuration: SQLite :memory:, array cache/mail/session, sync queues, null broadcasting and a test timezone. [Pest.php](../tests/Pest.php) applies RefreshDatabase to Feature tests.

Feature tests are primarily Pest; Unit tests use PHPUnit. Read tests/TestCase.php and relevant fixtures before changing setup. Do not point tests at operational data or reuse production keys/accounts.

Examples for an isolated development environment:

```sh
php artisan test --compact --filter=AttendanceQr
php artisan test --compact --filter=EventVerification
php artisan test --compact --testsuite=Unit
```

PHP application tests boot Laravel and may create test artifacts. They are not read-only production diagnostics. SQLite cannot establish MySQL locking/migration behavior; stage critical workflows against the intended DB/backend.

## Frontend tests

[resources/js/lib](../resources/js/lib) contains Node \*.test.mjs suites using installed TypeScript/esbuild where needed. They cover form serialization, drafts, schedules, refresh coordination, catalog aliases, receipt geometry, registration answers and other pure/client contracts.

PowerShell can pass the discovered test list explicitly:

```powershell
$eventhubTestFiles = @(rg --files resources/js/lib -g '*.test.mjs')
node --test $eventhubTestFiles
```

Do not install new dependencies for this suite. Use locked dependencies already installed for the project.

## Static checks

```sh
npm run types
npm run format:check
composer run test:lint
```

npm run lint and composer run lint are fixing commands; they modify files. For a read-only lint pass invoke the installed ESLint directly without --fix/--cache.

PHP syntax checks (php -n -l path.php) do not boot Laravel. TypeScript --noEmit --incremental false avoids generated output/cache. Formatting checks can reveal pre-existing style drift; separate it from documentation edits.

## Focused regression map

| Contract                | Existing test entry                                                                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Login/profile/2FA       | [Auth tests](../tests/Feature/Auth)                                                                                                                                                                                                |
| Officer/context         | [OfficerDutyTest](../tests/Feature/Student/OfficerDutyTest.php), [OfficerTabAccessTest](../tests/Feature/Student/OfficerTabAccessTest.php)                                                                                         |
| Approval/reschedule     | [EventVerificationTest](../tests/Feature/Organization/EventVerificationTest.php), [EventScheduleTest](../tests/Feature/EventScheduleTest.php)                                                                                      |
| Registration/Other      | [EventRegistrationTest](../tests/Feature/Student/EventRegistrationTest.php), [RegistrationOtherAnswersTest](../tests/Feature/RegistrationOtherAnswersTest.php)                                                                     |
| Attendance token/scan   | [AttendanceQrServiceTest](../tests/Unit/AttendanceQrServiceTest.php), [AttendanceScanTest](../tests/Feature/Organization/AttendanceScanTest.php)                                                                                   |
| Evaluation/certificates | [EvaluationTest](../tests/Feature/Student/EvaluationTest.php), [CertificateTest](../tests/Feature/Student/CertificateTest.php)                                                                                                     |
| Reports                 | [ReportTest](../tests/Feature/Organization/ReportTest.php), [ReportExportTest](../tests/Feature/Organization/ReportExportTest.php)                                                                                                 |
| Competitions            | [SwissTournamentTest](../tests/Feature/Organization/SwissTournamentTest.php), [SportScoringTest](../tests/Feature/Organization/SportScoringTest.php), [CulturalScoringTest](../tests/Feature/Organization/CulturalScoringTest.php) |
| Storage                 | [SiloStorageTest](../tests/Feature/SiloStorageTest.php), [SiloStorageIntegrationTest](../tests/Feature/SiloStorageIntegrationTest.php), [configuration test](../tests/Unit/SiloStorageConfigurationTest.php)                       |

Read integration test prerequisites before running: fakes/conditional configuration are not evidence a live Silo deployment was exercised.

## Isolated load tooling

[app/VoltTests](../app/VoltTests), [stress routes](../routes/stress.php), [isolation](../app/Support/StressTestIsolation.php), [configuration](../app/Support/StressTestConfiguration.php) and [tests/Fixtures/compose.stress.yaml](../tests/Fixtures/compose.stress.yaml) form a separate synthetic harness.

The guard permits the specifically named Docker MySQL stress DB/host and valid run ID, or testing SQLite memory. Target validation requires an approved loopback/tunnel endpoint and matching protocol/event/run marker. Scenario weights are traffic mix, not completeness guarantees.

[run-vps-stress.ps1](../tests/run-vps-stress.ps1) orchestrates SSH/tunnel and optional k6; [stress-vps.sh](../tests/stress-vps.sh) manages an isolated project; [run-isolated-volttest.sh](../tests/run-isolated-volttest.sh) uses its ready state. These tools can build images, create/delete disposable data and need operator authorization/environment preparation. They were not executed for documentation.

Do not redirect this harness at production or copy real participant data into fixtures. The stress Compose variant is separate from production Compose; evaluate its current build/configuration compatibility before use. A passed synthetic assertion is not a proof of ACID, capacity or production readiness.

## Admin realtime regression tests

[AdminAttentionTest](../tests/Feature/Admin/AdminAttentionTest.php) covers count predicates, access/channel restrictions, model invalidations, after-commit rollback and lifecycle transitions. Existing verification, notification and competition-broadcast suites protect related behavior.

Frontend coverage is in [admin-realtime.test.mjs](../resources/js/lib/admin-realtime.test.mjs), [provider integration tests](../resources/js/lib/admin-realtime-provider.test.mjs), [navigation tests](../resources/js/lib/admin-navigation.test.mjs) and the existing admin page-interaction suite. The provider harness simulates two independent admin clients, private subscriptions, polling/focus recovery, editing pauses and cleanup. These are deterministic component/transport tests, not evidence of a live two-browser deployment check.

## Documentation-only verification

Use a pre-edit snapshot, compare PHP non-comment tokens and TypeScript ASTs, check non-code file content outside comments, lint PHP syntax, validate TS documentation, run suitable pure tests, and resolve internal Markdown links. Record actual results and limitations in the register.

No runtime test result should be inferred merely from documented commands or test-file presence.
