# Documentation register

[Documentation index](../README.md) · [Standards](documentation-standards.md) · [ICTU acceptance](ictu-turnover-checklist.md)

Implementation date: 2026-12-09. This register records a documentation-only pass over the current workspace, including pre-existing uncommitted work. Counts are a dated snapshot, not an evergreen completeness score.

## Scope and review depth

The original first-party structural inventory covered 778 files under app, bootstrap, config, database, routes, maintained resources/js and Blade views. Additional root infrastructure/configuration and test files were included in integrity review. Generated actions/routes/Wayfinder, vendor/node_modules, caches, compiled assets and backup files were excluded from documentation edits.

The pre-edit snapshot covered 927 existing source/configuration/test files. Review combined directory/declaration/comment inventory, related test discovery, and deeper contract/implementation inspection of critical and complex workflows. It is not an independent line-by-line certification of every UI wrapper, scaffold or test. Straightforward typed components, CRUD, relationships, factory definitions and schema migrations were retained where extra prose would repeat implementation.

No additional source-documentation work is intentionally deferred from the identified recommendation groups. Production validation, independent semantic sign-off and unrelated code defects remain explicitly separate.

## Implementation checklist

| Phase/priority         | Status                                    | Delivered                                                                                                     |
| ---------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| 1: inaccurate comments | Complete                                  | Guard/SSR/routes, return shapes, student exception, lifecycle/certificate/mail claims                         |
| 2: high backend        | Complete                                  | Auth/OTP/settings, workspace/duties, verification, registration/payment, QR, evaluation/certificate contracts |
| 3: high frontend       | Complete                                  | Drafts, camera/scan, refresh, inactivity, forms, account/review pages and visibility boundary                 |
| 4: medium              | Complete                                  | Reports, competition algorithms, storage, rendering, notifications, infrastructure/operations                 |
| 5: low/remaining       | Complete at the review depth stated above | Useful model/factory/seeder/request/resource/utility comments; retained self-explanatory scaffolding          |
| 6: turnover guides     | Complete                                  | Root README plus all fifteen requested guides                                                                 |
| 7: verification        | Recorded below                            | Syntax, code integrity, links, pure tests and existing diagnostic limits                                      |

## Module trace and relevant tests

| Module                      | Main maintained entry                                                                                                                                                                                    | Representative tests/evidence                                                                                                                        |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth/OTP/OAuth              | [Auth](../app/Http/Controllers/Auth), [Fortify](../app/Providers/FortifyServiceProvider.php), [LoginProtection](../app/Support/LoginProtection.php)                                                      | [Auth tests](../tests/Feature/Auth), auth pages                                                                                                      |
| Admin credentials/settings  | [SettingsController](../app/Http/Controllers/Admin/SettingsController.php), [settings page](../resources/js/pages/admin/settings.tsx)                                                                    | [Admin feature tests](../tests/Feature/Admin); actual OTP binding/timing source                                                                      |
| Workspace/authorization     | [OrganizationContext](../app/Support/OrganizationContext.php), [EventCollaboration](../app/Support/EventCollaboration.php), [policy](../app/Policies/EventPolicy.php)                                    | [OfficerDutyTest](../tests/Feature/Student/OfficerDutyTest.php), [OfficerTabAccessTest](../tests/Feature/Student/OfficerTabAccessTest.php)           |
| Verification/lifecycle      | [EventVerification](../app/Support/EventVerification.php), [Event](../app/Models/Event.php)                                                                                                              | [EventVerificationTest](../tests/Feature/Organization/EventVerificationTest.php), [EventScheduleTest](../tests/Feature/EventScheduleTest.php)        |
| Registration/answers        | [request](../app/Http/Requests/Student/StoreRegistrationRequest.php), [controller](../app/Http/Controllers/Student/RegistrationController.php), [form sync](../app/Support/SyncFormQuestions.php)        | [EventRegistrationTest](../tests/Feature/Student/EventRegistrationTest.php), [Other answers](../tests/Feature/RegistrationOtherAnswersTest.php)      |
| Payment/receipt             | [ParticipantController](../app/Http/Controllers/Organization/ParticipantController.php), [ReceiptService](../app/Services/ReceiptService.php)                                                            | [Organization tests](../tests/Feature/Organization), receipt-template Node tests                                                                     |
| Attendance                  | [QR service](../app/Services/AttendanceQrService.php), [scan](../app/Http/Controllers/Organization/AttendanceScanController.php), [panel](../resources/js/components/attendance/qr-attendance-panel.tsx) | [QR unit](../tests/Unit/AttendanceQrServiceTest.php), [scan feature](../tests/Feature/Organization/AttendanceScanTest.php)                           |
| Evaluation/certificate      | [eligibility](../app/Services/ParticipationCertificateService.php), [file](../app/Services/StudentCertificateFile.php), [renderers](../app/Services)                                                     | [EvaluationTest](../tests/Feature/Student/EvaluationTest.php), [CertificateTest](../tests/Feature/Student/CertificateTest.php)                       |
| Notifications/announcements | [notifications](../app/Notifications), [mail](../app/Mail), [announcements](../app/Http/Controllers/Organization/EventAnnouncementController.php)                                                        | [StudentEmailNotificationsTest](../tests/Feature/StudentEmailNotificationsTest.php)                                                                  |
| Reports                     | [service](../app/Support/OrganizationReportService.php), [controller](../app/Http/Controllers/Organization/ReportController.php), [types](../resources/js/types/reports.ts)                              | [ReportTest](../tests/Feature/Organization/ReportTest.php), [ReportExportTest](../tests/Feature/Organization/ReportExportTest.php)                   |
| Sports/cultural             | [scoring](../app/Support/SportScoring/SportScoringEngine.php), [fixtures](../app/Support/SportFixtureGenerator.php), [cultural](../app/Http/Controllers/Organization/CulturalScoringController.php)      | [SportScoringTest](../tests/Feature/Organization/SportScoringTest.php), [CulturalScoringTest](../tests/Feature/Organization/CulturalScoringTest.php) |
| Swiss                       | [service](../app/Support/SwissTournamentService.php), [pairing](../app/Support/SwissPairingGenerator.php), [workspace](../resources/js/components/competition/swiss-workspace.tsx)                       | [SwissTournamentTest](../tests/Feature/Organization/SwissTournamentTest.php), [SwissPairingTest](../tests/Feature/Organization/SwissPairingTest.php) |
| Realtime/drafts             | [refresh](../resources/js/lib/competition-refresh.ts), [drafts](../resources/js/lib/event-drafts.ts), [events](../app/Events)                                                                            | competition-refresh/event-drafts Node suites                                                                                                         |
| Catalog                     | [AcademicCatalog](../app/Support/AcademicCatalog.php), [client](../resources/js/lib/academic-catalog.ts)                                                                                                 | academic-catalog Node suite                                                                                                                          |
| Silo/storage                | [config](../config/filesystems.php), [copy command](../app/Console/Commands/MigrateStorageToSilo.php)                                                                                                    | [SiloStorageTest](../tests/Feature/SiloStorageTest.php), [integration](../tests/Feature/SiloStorageIntegrationTest.php)                              |
| Ops/testing                 | [Docker config](../config/docker), [stress isolation](../app/Support/StressTestIsolation.php)                                                                                                            | Static configuration tests; staging acceptance still required                                                                                        |

Test-file presence does not establish live integration coverage or a current passing PHP suite.

## Corrected inaccurate descriptions

- AGENTS role middleware, organization workspace routing, generated route locations, development command and actual SSR integration.
- ReportController index PHPDoc versus Inertia response.
- inertiaWorkspace affiliation_type shape.
- LoginController student test-domain exception; Google linking comment scope.
- Event conclusion status precedence and reschedule approval demotion.
- Certificate::issueFor caller-owned eligibility.
- Conditional SMTP isolation depending on selected connection.
- Officer Student as attendance/audit actor.
- Reschedule snapshot schedule mode/days.
- Retained CreateNewUser action not registered by current Fortify provider.
- Factory Google states do not imply enabled admin/organization OAuth.
- Athletics cap scope and distinct participation counting.

## Verification results

Final consistency checks: 16 Markdown files, 559 valid relative links, six Mermaid diagrams with balanced fences, and all new guides passing Prettier checks.

- PHP syntax: all 204 comment-edited PHP files passed php -n -l.
- PHP integrity: all 204 retained identical non-comment/non-whitespace token streams against the pre-edit snapshot.
- TypeScript integrity: all 40 edited TS/TSX files retained identical printed ASTs with comments removed; no parser diagnostics.
- Infrastructure integrity: all seven edited Docker/YAML/shell/INI/Apache/Supervisor files retained identical content outside standalone comments/blank lines.
- Existing workspace changes were used as the baseline, rather than comparing only against HEAD. No dependency/route/validation/signature/schema/UI values were changed.
- Frontend pure tests: 24 Node test modules, 164 tests, 163 passed and one failed.
- The failure is evaluation-download-menu.test.mjs: the expected EvaluationDownloadMenu usage is absent in organization/evaluations.tsx. Both the test and target page are byte-identical to the pre-edit snapshot. Left unchanged as an unrelated mismatch.
- Full TypeScript check reports two TS2339 errors for venue/event on FormDataErrors in admin/events/verification-show.tsx. A compiler host using the pre-edit snapshot reproduced the same two diagnostics.
- Prettier checks on edited TS/TSX: 19 were already unformatted; the same 19 remain, with zero newly failing files. Broad formatting was intentionally avoided.
- git diff --check passed; Git emitted existing line-ending normalization notices.
- Laravel runtime/PHP feature tests, migrations, seeders, Docker lifecycle, builds and stress tools were not executed. PHP token/AST checks and pure tests were used for this documentation-only change.
- No new verification scripts/packages were added to the repository.

## Outstanding items and acceptance

Documentation is not a security/functional certification. The following require separate confirmation or implementation:

| Item                                                                     | Owner/evidence needed                   |
| ------------------------------------------------------------------------ | --------------------------------------- |
| Formal ICTU rubric and independent maintainer walkthrough                | ICTU acceptance owner                   |
| Live domain/proxy/TLS/cookies/direct-origin policy                       | ICTU infrastructure/security            |
| SMTP/Google/Turnstile setup and live delivery/callback tests             | ICTU integration owners                 |
| Silo buckets/app permissions/private delivery and copy/cutover rehearsal | ICTU storage owner                      |
| Coordinated backups, restore evidence, retention and RPO/RTO             | ICTU operations                         |
| Capacity/concurrency/availability requirements                           | Approved staging/load evidence          |
| Session revocation, CSRF/proxy/host and OAuth decisions                  | Separate security review; unchanged     |
| Inactive stored settings switches                                        | Separate product/backend decision       |
| Existing Node/TypeScript mismatches above                                | Separate behavior/type/test maintenance |

Remaining production-specific facts are deliberately marked unverified. No unsupported security/compliance or complete-runtime-functionality claim is made.

## Source update manifest

The following dated list records comments changed during this implementation, measured against the pre-edit snapshot. It excludes pre-existing executable changes and newly created Markdown guides.

Updated source/configuration files: **251**. Contributor instructions updated separately: [AGENTS.md](../AGENTS.md). New turnover files: **16 Markdown files**, including this register.

### Root infrastructure (2)

- [Dockerfile](../Dockerfile)
- [compose.yaml](../compose.yaml)

### app/Actions (2)

- [app/Actions/Fortify/CreateNewUser.php](../app/Actions/Fortify/CreateNewUser.php)
- [app/Actions/Fortify/ResetUserPassword.php](../app/Actions/Fortify/ResetUserPassword.php)

### app/Broadcasting (1)

- [app/Broadcasting/CompetitionChannel.php](../app/Broadcasting/CompetitionChannel.php)

### app/Concerns (6)

- [app/Concerns/AuthorizesOrganizationTools.php](../app/Concerns/AuthorizesOrganizationTools.php)
- [app/Concerns/HasLastActor.php](../app/Concerns/HasLastActor.php)
- [app/Concerns/PasswordValidationRules.php](../app/Concerns/PasswordValidationRules.php)
- [app/Concerns/ProfileValidationRules.php](../app/Concerns/ProfileValidationRules.php)
- [app/Concerns/ResolvesUploadedAvatar.php](../app/Concerns/ResolvesUploadedAvatar.php)
- [app/Concerns/ValidatesFormSections.php](../app/Concerns/ValidatesFormSections.php)

### app/Console (4)

- [app/Console/Commands/MigrateStorageToSilo.php](../app/Console/Commands/MigrateStorageToSilo.php)
- [app/Console/Commands/PruneOrphanRegistrationsCommand.php](../app/Console/Commands/PruneOrphanRegistrationsCommand.php)
- [app/Console/Commands/RepairLowerQuarterfinalsCommand.php](../app/Console/Commands/RepairLowerQuarterfinalsCommand.php)
- [app/Console/Commands/VerifyDataIntegrityCommand.php](../app/Console/Commands/VerifyDataIntegrityCommand.php)

### app/Events (2)

- [app/Events/CompetitionUpdated.php](../app/Events/CompetitionUpdated.php)
- [app/Events/LiveSportScoreUpdated.php](../app/Events/LiveSportScoreUpdated.php)

### app/Http (53)

- [app/Http/Controllers/Admin/AcademicCatalogController.php](../app/Http/Controllers/Admin/AcademicCatalogController.php)
- [app/Http/Controllers/Admin/EventVerificationController.php](../app/Http/Controllers/Admin/EventVerificationController.php)
- [app/Http/Controllers/Admin/SettingsController.php](../app/Http/Controllers/Admin/SettingsController.php)
- [app/Http/Controllers/Auth/GoogleController.php](../app/Http/Controllers/Auth/GoogleController.php)
- [app/Http/Controllers/Auth/LoginController.php](../app/Http/Controllers/Auth/LoginController.php)
- [app/Http/Controllers/Auth/RegisterController.php](../app/Http/Controllers/Auth/RegisterController.php)
- [app/Http/Controllers/Organization/AttendanceScanController.php](../app/Http/Controllers/Organization/AttendanceScanController.php)
- [app/Http/Controllers/Organization/AttendanceSessionController.php](../app/Http/Controllers/Organization/AttendanceSessionController.php)
- [app/Http/Controllers/Organization/CulturalScoringController.php](../app/Http/Controllers/Organization/CulturalScoringController.php)
- [app/Http/Controllers/Organization/EventAnnouncementController.php](../app/Http/Controllers/Organization/EventAnnouncementController.php)
- [app/Http/Controllers/Organization/EventController.php](../app/Http/Controllers/Organization/EventController.php)
- [app/Http/Controllers/Organization/OfficerController.php](../app/Http/Controllers/Organization/OfficerController.php)
- [app/Http/Controllers/Organization/ParticipantController.php](../app/Http/Controllers/Organization/ParticipantController.php)
- [app/Http/Controllers/Organization/ReportController.php](../app/Http/Controllers/Organization/ReportController.php)
- [app/Http/Controllers/Organization/SwissTournamentController.php](../app/Http/Controllers/Organization/SwissTournamentController.php)
- [app/Http/Controllers/PublicStorageController.php](../app/Http/Controllers/PublicStorageController.php)
- [app/Http/Controllers/Student/AttendanceQrController.php](../app/Http/Controllers/Student/AttendanceQrController.php)
- [app/Http/Controllers/Student/EvaluationController.php](../app/Http/Controllers/Student/EvaluationController.php)
- [app/Http/Controllers/Student/RegistrationController.php](../app/Http/Controllers/Student/RegistrationController.php)
- [app/Http/Controllers/Student/SwissTournamentController.php](../app/Http/Controllers/Student/SwissTournamentController.php)
- [app/Http/Middleware/EnsureEventDuty.php](../app/Http/Middleware/EnsureEventDuty.php)
- [app/Http/Middleware/EnsureOrganizationAccess.php](../app/Http/Middleware/EnsureOrganizationAccess.php)
- [app/Http/Middleware/EnsureOrganizationApproved.php](../app/Http/Middleware/EnsureOrganizationApproved.php)
- [app/Http/Middleware/EnsureProfileComplete.php](../app/Http/Middleware/EnsureProfileComplete.php)
- [app/Http/Middleware/EnsureStressTestIsolation.php](../app/Http/Middleware/EnsureStressTestIsolation.php)
- [app/Http/Middleware/EnsureUserHasRole.php](../app/Http/Middleware/EnsureUserHasRole.php)
- [app/Http/Middleware/HandleAppearance.php](../app/Http/Middleware/HandleAppearance.php)
- [app/Http/Middleware/HandleInertiaRequests.php](../app/Http/Middleware/HandleInertiaRequests.php)
- [app/Http/Middleware/RedirectIfAuthenticated.php](../app/Http/Middleware/RedirectIfAuthenticated.php)
- [app/Http/Middleware/RejectStudentEmail.php](../app/Http/Middleware/RejectStudentEmail.php)
- [app/Http/Middleware/ResolvePasswordBroker.php](../app/Http/Middleware/ResolvePasswordBroker.php)
- [app/Http/Middleware/SetAuthGuard.php](../app/Http/Middleware/SetAuthGuard.php)
- [app/Http/Middleware/SetSecurityHeaders.php](../app/Http/Middleware/SetSecurityHeaders.php)
- [app/Http/Requests/Admin/AcademicProgramRequest.php](../app/Http/Requests/Admin/AcademicProgramRequest.php)
- [app/Http/Requests/Admin/CollegeRequest.php](../app/Http/Requests/Admin/CollegeRequest.php)
- [app/Http/Requests/Organization/DeleteEventRequest.php](../app/Http/Requests/Organization/DeleteEventRequest.php)
- [app/Http/Requests/Organization/StoreAttendanceSessionRequest.php](../app/Http/Requests/Organization/StoreAttendanceSessionRequest.php)
- [app/Http/Requests/Organization/StoreCompetitionRequest.php](../app/Http/Requests/Organization/StoreCompetitionRequest.php)
- [app/Http/Requests/Organization/StoreEventRequest.php](../app/Http/Requests/Organization/StoreEventRequest.php)
- [app/Http/Requests/Organization/StoreSportMatchRequest.php](../app/Http/Requests/Organization/StoreSportMatchRequest.php)
- [app/Http/Requests/Organization/SwissMutationRequest.php](../app/Http/Requests/Organization/SwissMutationRequest.php)
- [app/Http/Requests/Organization/UpdateAttendanceSessionRequest.php](../app/Http/Requests/Organization/UpdateAttendanceSessionRequest.php)
- [app/Http/Requests/Organization/UpdateCompetitionRequest.php](../app/Http/Requests/Organization/UpdateCompetitionRequest.php)
- [app/Http/Requests/Organization/UpdateEvaluationFormRequest.php](../app/Http/Requests/Organization/UpdateEvaluationFormRequest.php)
- [app/Http/Requests/Organization/UpdateEventCollaboratorsRequest.php](../app/Http/Requests/Organization/UpdateEventCollaboratorsRequest.php)
- [app/Http/Requests/Organization/UpdateEventRequest.php](../app/Http/Requests/Organization/UpdateEventRequest.php)
- [app/Http/Requests/Organization/UpdateRegistrationFormRequest.php](../app/Http/Requests/Organization/UpdateRegistrationFormRequest.php)
- [app/Http/Requests/Organization/UpdateSportMatchRequest.php](../app/Http/Requests/Organization/UpdateSportMatchRequest.php)
- [app/Http/Requests/Student/StoreEvaluationResponseRequest.php](../app/Http/Requests/Student/StoreEvaluationResponseRequest.php)
- [app/Http/Requests/Student/StoreRegistrationRequest.php](../app/Http/Requests/Student/StoreRegistrationRequest.php)
- [app/Http/Resources/EventResource.php](../app/Http/Resources/EventResource.php)
- [app/Http/Resources/ParticipantResource.php](../app/Http/Resources/ParticipantResource.php)
- [app/Http/Resources/ReceiptResource.php](../app/Http/Resources/ReceiptResource.php)

### app/Mail (7)

- [app/Mail/AdminEmailChangeOtpMail.php](../app/Mail/AdminEmailChangeOtpMail.php)
- [app/Mail/AdminSecurityCodeMail.php](../app/Mail/AdminSecurityCodeMail.php)
- [app/Mail/EventVerificationDecidedMail.php](../app/Mail/EventVerificationDecidedMail.php)
- [app/Mail/EventVerificationSubmittedMail.php](../app/Mail/EventVerificationSubmittedMail.php)
- [app/Mail/OrganizationRegistrationOtpMail.php](../app/Mail/OrganizationRegistrationOtpMail.php)
- [app/Mail/OrganizationStatusUpdatedMail.php](../app/Mail/OrganizationStatusUpdatedMail.php)
- [app/Mail/OrganizationUpdateRequestResolvedMail.php](../app/Mail/OrganizationUpdateRequestResolvedMail.php)

### app/Models (33)

- [app/Models/AcademicProgram.php](../app/Models/AcademicProgram.php)
- [app/Models/Admin.php](../app/Models/Admin.php)
- [app/Models/AthleticsResult.php](../app/Models/AthleticsResult.php)
- [app/Models/Attendance.php](../app/Models/Attendance.php)
- [app/Models/AttendanceSession.php](../app/Models/AttendanceSession.php)
- [app/Models/Certificate.php](../app/Models/Certificate.php)
- [app/Models/College.php](../app/Models/College.php)
- [app/Models/CompetitionTeam.php](../app/Models/CompetitionTeam.php)
- [app/Models/CulturalEntry.php](../app/Models/CulturalEntry.php)
- [app/Models/CulturalEvent.php](../app/Models/CulturalEvent.php)
- [app/Models/CulturalScore.php](../app/Models/CulturalScore.php)
- [app/Models/EvaluationForm.php](../app/Models/EvaluationForm.php)
- [app/Models/Event.php](../app/Models/Event.php)
- [app/Models/EventRegistration.php](../app/Models/EventRegistration.php)
- [app/Models/EventScheduleDay.php](../app/Models/EventScheduleDay.php)
- [app/Models/EventVerificationReview.php](../app/Models/EventVerificationReview.php)
- [app/Models/Organization.php](../app/Models/Organization.php)
- [app/Models/OrganizationOfficer.php](../app/Models/OrganizationOfficer.php)
- [app/Models/OrganizationUpdateRequest.php](../app/Models/OrganizationUpdateRequest.php)
- [app/Models/PlatformSetting.php](../app/Models/PlatformSetting.php)
- [app/Models/RegistrationAnswer.php](../app/Models/RegistrationAnswer.php)
- [app/Models/RegistrationQuestion.php](../app/Models/RegistrationQuestion.php)
- [app/Models/SportEvent.php](../app/Models/SportEvent.php)
- [app/Models/SportMatch.php](../app/Models/SportMatch.php)
- [app/Models/SportTeam.php](../app/Models/SportTeam.php)
- [app/Models/SportTeamMember.php](../app/Models/SportTeamMember.php)
- [app/Models/Student.php](../app/Models/Student.php)
- [app/Models/SwissAudit.php](../app/Models/SwissAudit.php)
- [app/Models/SwissPairing.php](../app/Models/SwissPairing.php)
- [app/Models/SwissPlayer.php](../app/Models/SwissPlayer.php)
- [app/Models/SwissRound.php](../app/Models/SwissRound.php)
- [app/Models/SwissTournament.php](../app/Models/SwissTournament.php)
- [app/Models/User.php](../app/Models/User.php)

### app/Notifications (7)

- [app/Notifications/CertificateIssuedNotification.php](../app/Notifications/CertificateIssuedNotification.php)
- [app/Notifications/EventAnnouncementNotification.php](../app/Notifications/EventAnnouncementNotification.php)
- [app/Notifications/EventRescheduledNotification.php](../app/Notifications/EventRescheduledNotification.php)
- [app/Notifications/OfficerDutyNotification.php](../app/Notifications/OfficerDutyNotification.php)
- [app/Notifications/OrganizationLoginAlert.php](../app/Notifications/OrganizationLoginAlert.php)
- [app/Notifications/PaymentUpdatedNotification.php](../app/Notifications/PaymentUpdatedNotification.php)
- [app/Notifications/StudentEventNotification.php](../app/Notifications/StudentEventNotification.php)

### app/Policies (1)

- [app/Policies/EventPolicy.php](../app/Policies/EventPolicy.php)

### app/Providers (2)

- [app/Providers/AppServiceProvider.php](../app/Providers/AppServiceProvider.php)
- [app/Providers/FortifyServiceProvider.php](../app/Providers/FortifyServiceProvider.php)

### app/Services (7)

- [app/Services/AttendanceQrService.php](../app/Services/AttendanceQrService.php)
- [app/Services/CompetitionRosterAttendanceService.php](../app/Services/CompetitionRosterAttendanceService.php)
- [app/Services/ParticipationCertificatePdf.php](../app/Services/ParticipationCertificatePdf.php)
- [app/Services/ParticipationCertificateService.php](../app/Services/ParticipationCertificateService.php)
- [app/Services/ReceiptService.php](../app/Services/ReceiptService.php)
- [app/Services/StudentCertificateFile.php](../app/Services/StudentCertificateFile.php)
- [app/Services/StudentCertificateImage.php](../app/Services/StudentCertificateImage.php)

### app/Support (42)

- [app/Support/AcademicCatalog.php](../app/Support/AcademicCatalog.php)
- [app/Support/AthleticsResultNormalizer.php](../app/Support/AthleticsResultNormalizer.php)
- [app/Support/AthleticsStandingsCalculator.php](../app/Support/AthleticsStandingsCalculator.php)
- [app/Support/BadmintonTeamTieConverter.php](../app/Support/BadmintonTeamTieConverter.php)
- [app/Support/CompetitionConfigurationRules.php](../app/Support/CompetitionConfigurationRules.php)
- [app/Support/CompetitionGamesSchedule.php](../app/Support/CompetitionGamesSchedule.php)
- [app/Support/CompetitionTeamAvatar.php](../app/Support/CompetitionTeamAvatar.php)
- [app/Support/CspcIntramuralsRules.php](../app/Support/CspcIntramuralsRules.php)
- [app/Support/DeclaredTeamRosterService.php](../app/Support/DeclaredTeamRosterService.php)
- [app/Support/DepartmentStandingsCalculator.php](../app/Support/DepartmentStandingsCalculator.php)
- [app/Support/EventCollaboration.php](../app/Support/EventCollaboration.php)
- [app/Support/EventCompetitionSections.php](../app/Support/EventCompetitionSections.php)
- [app/Support/EventPersistence.php](../app/Support/EventPersistence.php)
- [app/Support/EventSchedule.php](../app/Support/EventSchedule.php)
- [app/Support/EventVenueConflictValidator.php](../app/Support/EventVenueConflictValidator.php)
- [app/Support/EventVerification.php](../app/Support/EventVerification.php)
- [app/Support/IntramuralsParticipation.php](../app/Support/IntramuralsParticipation.php)
- [app/Support/LiveSportScore.php](../app/Support/LiveSportScore.php)
- [app/Support/LoginProtection.php](../app/Support/LoginProtection.php)
- [app/Support/OfficerDuties.php](../app/Support/OfficerDuties.php)
- [app/Support/OrganizationContext.php](../app/Support/OrganizationContext.php)
- [app/Support/OrganizationReportService.php](../app/Support/OrganizationReportService.php)
- [app/Support/PublicStoragePath.php](../app/Support/PublicStoragePath.php)
- [app/Support/RenderApplicationError.php](../app/Support/RenderApplicationError.php)
- [app/Support/SportByeResolver.php](../app/Support/SportByeResolver.php)
- [app/Support/SportFixtureDraw.php](../app/Support/SportFixtureDraw.php)
- [app/Support/SportFixtureGenerator.php](../app/Support/SportFixtureGenerator.php)
- [app/Support/SportQualificationService.php](../app/Support/SportQualificationService.php)
- [app/Support/SportRankingsCalculator.php](../app/Support/SportRankingsCalculator.php)
- [app/Support/SportScheduleAllocator.php](../app/Support/SportScheduleAllocator.php)
- [app/Support/SportScheduleConflictValidator.php](../app/Support/SportScheduleConflictValidator.php)
- [app/Support/SportScoring/SportScoringEngine.php](../app/Support/SportScoring/SportScoringEngine.php)
- [app/Support/SportStandingsCalculator.php](../app/Support/SportStandingsCalculator.php)
- [app/Support/StressTestConfiguration.php](../app/Support/StressTestConfiguration.php)
- [app/Support/StressTestIsolation.php](../app/Support/StressTestIsolation.php)
- [app/Support/StressTestReport.php](../app/Support/StressTestReport.php)
- [app/Support/StressTestScenario.php](../app/Support/StressTestScenario.php)
- [app/Support/SwissConfiguration.php](../app/Support/SwissConfiguration.php)
- [app/Support/SwissPairingGenerator.php](../app/Support/SwissPairingGenerator.php)
- [app/Support/SwissTournamentService.php](../app/Support/SwissTournamentService.php)
- [app/Support/SyncFormQuestions.php](../app/Support/SyncFormQuestions.php)
- [app/Support/TurnstileVerifier.php](../app/Support/TurnstileVerifier.php)

### app/VoltTests (8)

- [app/VoltTests/AdminManagementStressTest.php](../app/VoltTests/AdminManagementStressTest.php)
- [app/VoltTests/AttendanceQrStressTest.php](../app/VoltTests/AttendanceQrStressTest.php)
- [app/VoltTests/AttendanceReportExportStressTest.php](../app/VoltTests/AttendanceReportExportStressTest.php)
- [app/VoltTests/AttendanceScanStressTest.php](../app/VoltTests/AttendanceScanStressTest.php)
- [app/VoltTests/CertificateAccessStressTest.php](../app/VoltTests/CertificateAccessStressTest.php)
- [app/VoltTests/EventCatalogNavigationStressTest.php](../app/VoltTests/EventCatalogNavigationStressTest.php)
- [app/VoltTests/EventRegistrationSpikeTest.php](../app/VoltTests/EventRegistrationSpikeTest.php)
- [app/VoltTests/ParticipantPaymentStressTest.php](../app/VoltTests/ParticipantPaymentStressTest.php)

### bootstrap (1)

- [bootstrap/providers.php](../bootstrap/providers.php)

### config (7)

- [config/docker/apache.conf](../config/docker/apache.conf)
- [config/docker/entrypoint.sh](../config/docker/entrypoint.sh)
- [config/docker/healthcheck.sh](../config/docker/healthcheck.sh)
- [config/docker/php.ini](../config/docker/php.ini)
- [config/docker/supervisord.conf](../config/docker/supervisord.conf)
- [config/filesystems.php](../config/filesystems.php)
- [config/realtime.php](../config/realtime.php)

### database/factories (17)

- [database/factories/AcademicProgramFactory.php](../database/factories/AcademicProgramFactory.php)
- [database/factories/AdminFactory.php](../database/factories/AdminFactory.php)
- [database/factories/AthleticsResultFactory.php](../database/factories/AthleticsResultFactory.php)
- [database/factories/AttendanceFactory.php](../database/factories/AttendanceFactory.php)
- [database/factories/CertificateFactory.php](../database/factories/CertificateFactory.php)
- [database/factories/EvaluationAnswerFactory.php](../database/factories/EvaluationAnswerFactory.php)
- [database/factories/EventFactory.php](../database/factories/EventFactory.php)
- [database/factories/EventScheduleDayFactory.php](../database/factories/EventScheduleDayFactory.php)
- [database/factories/OrganizationFactory.php](../database/factories/OrganizationFactory.php)
- [database/factories/OrganizationOfficerFactory.php](../database/factories/OrganizationOfficerFactory.php)
- [database/factories/RegistrationAnswerFactory.php](../database/factories/RegistrationAnswerFactory.php)
- [database/factories/SportEventFactory.php](../database/factories/SportEventFactory.php)
- [database/factories/SportMatchFactory.php](../database/factories/SportMatchFactory.php)
- [database/factories/StudentFactory.php](../database/factories/StudentFactory.php)
- [database/factories/SwissPairingFactory.php](../database/factories/SwissPairingFactory.php)
- [database/factories/SwissPlayerFactory.php](../database/factories/SwissPlayerFactory.php)
- [database/factories/SwissTournamentFactory.php](../database/factories/SwissTournamentFactory.php)

### database/migrations (2)

- [database/migrations/2026_11_11_103346_create_form_sections_and_link_questions.php](../database/migrations/2026_11_11_103346_create_form_sections_and_link_questions.php)
- [database/migrations/2026_12_04_102041_seed_initial_academic_catalog.php](../database/migrations/2026_12_04_102041_seed_initial_academic_catalog.php)

### database/seeders (5)

- [database/seeders/AcademicProgramSeeder.php](../database/seeders/AcademicProgramSeeder.php)
- [database/seeders/CollegeSeeder.php](../database/seeders/CollegeSeeder.php)
- [database/seeders/DatabaseSeeder.php](../database/seeders/DatabaseSeeder.php)
- [database/seeders/EventSeeder.php](../database/seeders/EventSeeder.php)
- [database/seeders/StressTestSeeder.php](../database/seeders/StressTestSeeder.php)

### resources/js (40)

- [resources/js/components/attendance/qr-attendance-panel.tsx](../resources/js/components/attendance/qr-attendance-panel.tsx)
- [resources/js/components/competition/swiss-workspace.tsx](../resources/js/components/competition/swiss-workspace.tsx)
- [resources/js/components/events/form-question-builder.tsx](../resources/js/components/events/form-question-builder.tsx)
- [resources/js/components/tournament/live-score-panel.tsx](../resources/js/components/tournament/live-score-panel.tsx)
- [resources/js/components/tournament/participant-manager.tsx](../resources/js/components/tournament/participant-manager.tsx)
- [resources/js/hooks/use-academic-catalog.ts](../resources/js/hooks/use-academic-catalog.ts)
- [resources/js/hooks/use-appearance.tsx](../resources/js/hooks/use-appearance.tsx)
- [resources/js/hooks/use-competition-updates.ts](../resources/js/hooks/use-competition-updates.ts)
- [resources/js/hooks/use-event-draft.ts](../resources/js/hooks/use-event-draft.ts)
- [resources/js/hooks/use-officer-access.ts](../resources/js/hooks/use-officer-access.ts)
- [resources/js/hooks/use-two-factor-auth.ts](../resources/js/hooks/use-two-factor-auth.ts)
- [resources/js/hooks/useInactivityTimer.ts](../resources/js/hooks/useInactivityTimer.ts)
- [resources/js/layouts/organization/event-workspace-layout.tsx](../resources/js/layouts/organization/event-workspace-layout.tsx)
- [resources/js/lib/academic-catalog.ts](../resources/js/lib/academic-catalog.ts)
- [resources/js/lib/chess-scoring.ts](../resources/js/lib/chess-scoring.ts)
- [resources/js/lib/competition-refresh.ts](../resources/js/lib/competition-refresh.ts)
- [resources/js/lib/evaluation-responses.ts](../resources/js/lib/evaluation-responses.ts)
- [resources/js/lib/event-drafts.ts](../resources/js/lib/event-drafts.ts)
- [resources/js/lib/event-schedule-form.ts](../resources/js/lib/event-schedule-form.ts)
- [resources/js/lib/form-builder.ts](../resources/js/lib/form-builder.ts)
- [resources/js/lib/receipt-template-drag.ts](../resources/js/lib/receipt-template-drag.ts)
- [resources/js/lib/receipt-template.ts](../resources/js/lib/receipt-template.ts)
- [resources/js/lib/registration-answers.ts](../resources/js/lib/registration-answers.ts)
- [resources/js/lib/swiss.ts](../resources/js/lib/swiss.ts)
- [resources/js/pages/admin/academic-catalog.tsx](../resources/js/pages/admin/academic-catalog.tsx)
- [resources/js/pages/admin/events/verification-show.tsx](../resources/js/pages/admin/events/verification-show.tsx)
- [resources/js/pages/admin/settings.tsx](../resources/js/pages/admin/settings.tsx)
- [resources/js/pages/auth/login.tsx](../resources/js/pages/auth/login.tsx)
- [resources/js/pages/auth/register.tsx](../resources/js/pages/auth/register.tsx)
- [resources/js/pages/organization/events/create.tsx](../resources/js/pages/organization/events/create.tsx)
- [resources/js/pages/organization/events/cultural-scoring.tsx](../resources/js/pages/organization/events/cultural-scoring.tsx)
- [resources/js/pages/organization/events/edit.tsx](../resources/js/pages/organization/events/edit.tsx)
- [resources/js/pages/organization/events/participants.tsx](../resources/js/pages/organization/events/participants.tsx)
- [resources/js/pages/organization/events/registration-responses.tsx](../resources/js/pages/organization/events/registration-responses.tsx)
- [resources/js/pages/organization/receipt-template.tsx](../resources/js/pages/organization/receipt-template.tsx)
- [resources/js/pages/organization/reports.tsx](../resources/js/pages/organization/reports.tsx)
- [resources/js/pages/organization/reports/event.tsx](../resources/js/pages/organization/reports/event.tsx)
- [resources/js/pages/student/events/show.tsx](../resources/js/pages/student/events/show.tsx)
- [resources/js/types/auth.ts](../resources/js/types/auth.ts)
- [resources/js/types/reports.ts](../resources/js/types/reports.ts)

### routes (2)

- [routes/console.php](../routes/console.php)
- [routes/web.php](../routes/web.php)

## Follow-up: administrator login seed

A subsequent user request clarified that initial seeded data means administrator login credentials. This is a functional follow-up, separate from the documentation-only snapshot above.

Added [AdminSeeder](../database/seeders/AdminSeeder.php), [bootstrap-admin configuration](../config/bootstrap-admin.php), blank bootstrap entries in the environment templates, and [AdminSeederTest](../tests/Feature/AdminSeederTest.php).

The seeder is explicitly invoked, has no default email/password, validates usable administrator credentials, stores passwords through the hashed model cast, and preserves an existing account/password/two-factor setup. It does not create sample organizations/students/events or run automatically at container startup. The existing demo DatabaseSeeder remains unchanged.

Verification: 13 focused feature tests passed (57 assertions) against SQLite :memory:, including real admin-guard login, normalization, invalid input and repeat-run preservation. Scoped Pint and git diff --check passed. No seeding or Docker lifecycle command was executed against the running deployment. Follow the [provisioning procedure](deployment.md) and remove bootstrap secrets after use.

## Follow-up: live Organizations and Events administration

Implemented private admin overview invalidations, an admin-only no-store count endpoint, the Organizations registration badge, and automatic updates for both management pages. Pending registration and event verification counts remain separate and global.

Backend entry points: [AdminAttention](../app/Support/AdminAttention.php), [AttentionController](../app/Http/Controllers/Admin/AttentionController.php), [AdminOverviewUpdated](../app/Events/AdminOverviewUpdated.php) and [model hooks](../app/Concerns/InvalidatesAdminOverview.php). Client entry points: [provider](../resources/js/components/admin-realtime-provider.tsx) and [refresh coordinator](../resources/js/lib/admin-realtime.ts).

Dialogs defer rows while safe counts update; user navigation pauses background visits. Reverb updates have 15-second disconnected / 30-second connected polling recovery for visible tabs. Existing Docker configuration is reused; rebuilding/recreating the app is required to deploy the change. No deployed database or Docker lifecycle operation was executed during implementation.

Verification: 65 focused PHP tests passed (322 assertions) against SQLite :memory:, and 40 frontend regression tests passed, including two simulated admin clients, overlapping visits and revoked-access cleanup. Scoped Pint, ESLint for the new realtime/sidebar/layout/type modules, Prettier and git diff --check passed; all 386 relative links in the five updated guides resolve.

Client and SSR production builds passed using Vite's --configLoader runner after its default config loader encountered a Windows directory permission error. TypeScript still reports the two existing form-error property errors in admin/events/verification-show.tsx:180. Including the management pages in ESLint also reports the existing setSearch effect in admin/organizations.tsx:551; that effect is unchanged by this feature. No live browser, running Docker or deployed database validation is claimed.

Certificate rendering update: shared default PNG previews, persisted font choices, saved-image PDF output and explicit backed-up repair are covered by CertificateRenderingTest and the existing certificate feature suites. Codex validation on 2026-12-11: 41 certificate feature tests passed, followed by 22 focused rendering/email checks (overlapping the first suite); production build passed and rendered PNG/PDF samples were visually inspected. The local migration was applied and one eligible saved default copy was repaired with a private backup. Existing admin verification type errors and certificate-hub lint issues remain outside this change.
