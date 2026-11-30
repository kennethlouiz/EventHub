<?php

namespace App\Support;

/**
 * @phpstan-type HelpAction array{label: string, route: string, href: string}
 * @phpstan-type HelpTopic array{id: string, category: string, question: string, answer: string, steps: list<string>, action: HelpAction|null, duty: string|null, tip: string|null}
 */
class HelpFaqs
{
    /** @return list<array<string, mixed>> */
    public static function forRole(string $role): array
    {
        return self::forAudience($role)['faqs'];
    }

    /**
     * @param  list<string>  $duties
     * @return array{title: string, description: string, faqs: list<array<string, mixed>>, workflows: list<array<string, mixed>>, quick_topics: list<array{id: string, label: string, count: int}>}
     */
    public static function forAudience(string $audience, array $duties = []): array
    {
        $topics = match ($audience) {
            'organization' => self::organization(),
            'admin' => self::admin(),
            'officer' => self::officer($duties),
            default => self::student(),
        };
        $topics[] = self::troubleshooting();
        $byId = collect($topics)->keyBy('id');
        $workflows = [];
        foreach (self::workflowDefinitions($audience) as [$id, $title, $prerequisite, $result]) {
            $topic = $byId->get($id);
            if ($topic === null) {
                continue;
            }
            $workflows[] = [
                'id' => 'workflow-'.$id,
                'number' => count($workflows) + 1,
                'category' => $topic['category'],
                'title' => $title,
                'prerequisite' => $prerequisite,
                'result' => $result,
                'topic_id' => $id,
                'action' => $topic['action'],
            ];
        }
        [$title, $description] = match ($audience) {
            'organization' => ['Organization Help & Support', 'Prepare an event, manage registration and attendance, collect feedback, and review the results.'],
            'admin' => ['Administrator Help & Support', 'Review organizations, oversee campus events and student records, and maintain your administrator account.'],
            'officer' => ['Officer Help & Support', 'Start with Overview and use the tools assigned to you. Your current duties determine the guides shown here.'],
            default => ['Student Help & Support', 'Find an event, register, check in, submit your evaluation, and download your certificate.'],
        };

        return [
            'title' => $title,
            'description' => $description,
            'faqs' => array_map(fn (array $topic): array => array_diff_key($topic, ['duty' => true]), $topics),
            'workflows' => $workflows,
            'quick_topics' => collect($topics)->groupBy('category')->map(fn ($items, string $category): array => [
                'id' => $category,
                'label' => $category,
                'count' => $items->count(),
            ])->values()->all(),
        ];
    }

    /** @return list<HelpTopic> */
    private static function student(): array
    {
        return [
            self::topic('student-account', 'Getting started', 'How do I sign in and complete my student profile?',
                'Students use their institutional Google account. Complete your profile before entering protected event pages.', [
                    'Use the student Google sign-in option and choose your institutional account.',
                    'If profile completion is requested, enter the required student number, department, course, year level, and section details.',
                    'Review your details in Profile. Department and course information affects event eligibility and fee exemptions.',
                ], 'profile.edit', 'Open Profile'),
            self::topic('student-discover', 'Events', 'How do I find an event or open a shared event link?',
                'Use Browse Events or a link shared by the organizing organization. Shared links require sign-in before the event is displayed.', [
                    'Open Browse Events and use the available search and filters.',
                    'Open an event to review its schedule, venue, organizer, eligibility, fee, deadline, and registration questions.',
                    'When signed out, sign in through the shared link and complete your profile if prompted to continue to the event.',
                ], 'student.events', 'Browse events'),
            self::topic('student-register', 'Registration', 'How do I register and answer the registration form?',
                'Registration requires an accepting event, a valid deadline, eligibility, and remaining capacity.', [
                    'Open the event and choose its registration action.',
                    'Answer required questions across the optional sections. Section headings organize one scrolling questionnaire.',
                    'Review your answers and confirm registration once. Check My Events for the registered event.',
                ], 'student.my-events', 'Open My Events'),
            self::topic('student-registration-blocked', 'Registration', 'Why can I not register for an event?',
                'Published or ongoing events may still have paused registration, an expired deadline, restricted eligibility, or full capacity.', [
                    'Read the registration status and deadline. An open switch does not override a passed deadline.',
                    'Check your department and course against the event eligibility rules.',
                    'If capacity is full, contact the organizer about availability. The current registration action does not add students to a waitlist.',
                    'Completed and cancelled events do not accept new registrations.',
                ], 'student.events', 'Check event availability'),
            self::topic('student-payment', 'Payments and receipts', 'How are payments confirmed and receipts provided?',
                'The organization confirms payments. Registering for a paid event is not proof of payment.', [
                    'Follow the organizer’s payment instructions. Registration can initially be unpaid or fee-exempt.',
                    'Ask the organization to record a confirmed payment as Paid, or an approved exemption as Waived.',
                    'After payment is recorded as paid, open Receipts to view and print the receipt.',
                    'For missing receipts, ask the organizer to check the payment record. Unpaid and waived registrations do not produce a paid receipt.',
                ], 'student.receipts', 'Open Receipts'),
            self::topic('student-attendance', 'QR Attendance', 'How do I use my event attendance QR code?',
                'Attendance uses an event and session-specific QR ticket. The event and session must have started, and the organizer must open the session before scanning.', [
                    'Open My Events and select the registered event to display its attendance QR ticket.',
                    'Present the current QR code to the officer scanning the correct open session.',
                    'Refresh an expired code or a ticket for a previous session, then present the updated ticket.',
                    'Check that the scan was accepted. The session cutoff determines Check-in or Check-in, Late.',
                ], 'student.my-events', 'Open attendance ticket', tip: 'If your device or QR code is unavailable, ask the organizer for assistance. Do not assume attendance has been recorded.'),
            self::topic('student-evaluation', 'Evaluations', 'When can I submit an evaluation?',
                'Registered students can respond once the event has started and the organizer is accepting responses. The organizer may require recorded attendance.', [
                    'Open Evaluations and find the event in the pending list.',
                    'If it is missing, confirm your registration and ask the organizer whether responses are open and attendance is required.',
                    'Answer required questions across all sections and submit the questionnaire once.',
                    'Check the completed evaluation list. An evaluation cannot be submitted a second time.',
                ], 'student.evaluations', 'Open Evaluations'),
            self::topic('student-certificate', 'Certificates', 'How do I preview and download my certificate?',
                'Your certificate is issued once your evaluation is submitted and your attendance is recorded. A saved event template is needed to download it.', [
                    'Submit your evaluation and confirm that the organizer has recorded your attendance.',
                    'Open Certificates and select the issued certificate.',
                    'Review the preview and your name, then choose Download PNG.',
                    'If rendering or download is unavailable, ask the organizer to check its saved template.',
                ], 'student.certificates', 'Open Certificates'),
            self::topic('student-competitions', 'Competition', 'Where do I view sports and cultural competitions?',
                'Follow the sports and cultural categories configured by the organizers.', [
                    'Open Competition and select a competition.',
                    'Open an available category to review its teams, fixtures, brackets, standings, or recorded results.',
                    'Check the displayed schedules. Organization officers manage entries, schedules, and scores.',
                ], 'student.sports', 'View competitions'),
            self::topic('student-officer-entry', 'My Organization', 'How do I access tools as a student officer?',
                'An organization must add your student account as an officer. Continue using your student sign-in.', [
                    'Open My Organization, select the organization, and choose Open workspace.',
                    'Every officer can browse events and open Overview. Optional duties unlock other tabs.',
                    'Open Help from an organization page for Officer guide. You can also switch guides here after selecting a workspace.',
                    'Ask the organization account to update your duties when you need access to a locked tab.',
                ], 'student.organizations', 'Open My Organization'),
            self::topic('student-security', 'Account', 'How do I manage my profile and account security?',
                'Use the available account settings to maintain your profile and supported security options.', [
                    'Open Profile from the sidebar or account menu and review its editable fields.',
                    'For Two-Factor Authentication, follow the setup and confirmation screens if available and keep recovery codes safe.',
                    'Use institutional Google sign-in for your student account. Manage changes to the Google account through Google.',
                ], 'profile.edit', 'Open account settings'),
        ];
    }

    /** @return list<HelpTopic> */
    private static function organization(): array
    {
        return [
            self::topic('organization-approval', 'Getting started', 'What must happen before our organization can use its tools?',
                'Complete organization registration and profile information, then wait for administrator approval.', [
                    'Complete the organization registration email verification and required profile details.',
                    'Review the pending-approval page while the administrator reviews the account.',
                    'After approval, open the organization dashboard and management pages.',
                ], 'organization.pending', 'Check organization status'),
            self::topic('organization-overview', 'Overview', 'How do I open the event workspace?',
                'Overview is the default event-card entry point. Organization accounts have full access; officers see locks on unassigned tabs.', [
                    'Open Events Management and choose Overview on an event card.',
                    'Use the workspace tabs for forms, responses, participants, announcements, attendance, evaluation, certificates, and editing.',
                    'Tabs depend on event configuration and status. QR Attendance requires attendance to be enabled.',
                ], 'organization.events.index', 'Open Events Management'),
            self::topic('organization-create', 'Events', 'How do I create an event?',
                'Prepare the event’s schedule, audience, capacity, and payment configuration before inviting students.', [
                    'Open the event creation form from Events Management.',
                    'Enter the required details, start and end date/time, venue, audience eligibility, and capacity where applicable.',
                    'Set a registration deadline no later than the start time, and configure any fees or exemptions.',
                    'Choose whether to publish or keep a draft, then click Create Event.',
                ], 'organization.events.index', 'Open Events Management', OfficerDuties::EVENTS),
            self::topic('organization-registration-form', 'Registration Form', 'How do I build a registration form with sections?',
                'Registration > Form collects additional answers. Sections are optional; students submit one questionnaire.', [
                    'Open the event, select Registration, then Form.',
                    'Use Add question in the bottom toolbar. It adds to the selected section and focuses the new question.',
                    'Use Add section for a required title and optional description. Click or edit a section to select it.',
                    'Configure question type, options, and Required. Use Up/Down and Move to section to organize questions.',
                    'Click Save. The limit is 50 questions across the form. Removing a section keeps its questions in the preceding section or Ungrouped questions.',
                ], 'organization.events.index', 'Open event forms', OfficerDuties::REGISTRATION_FORM),
            self::topic('organization-publish', 'Events', 'How do I publish an event, share its link, or update its deadline?',
                'Publishing makes an eligible event discoverable. Editing event details and deadlines requires Edit Event.', [
                    'Set the event to Published through Edit Event when it is ready.',
                    'Use Share Link in the event header. Recipients sign in before opening the event.',
                    'Update an allowed registration deadline through Edit Event if an extension is needed. It must not be later than the event start.',
                    'Check the saved event status and deadline. Published events can still have registration paused by someone assigned Registration Form.',
                ], 'organization.events.index', 'Open event publishing', OfficerDuties::EVENTS),
            self::topic('organization-registration-controls', 'Registration Form', 'How does the registration switch work with the deadline?',
                'The registration switch and deadline jointly control new registration. The switch does not override an expired deadline.', [
                    'Open the event header and use the registration switch to open or pause new registrations.',
                    'Pausing keeps existing registrations and leaves the deadline unchanged. Reopening before the deadline resumes registration if other rules permit it.',
                    'After the deadline, ask someone assigned Edit Event to update an allowed deadline before expecting registration to reopen.',
                    'Capacity, audience eligibility, and event lifecycle rules still apply. Without a deadline, registration remains subject to the switch and lifecycle.',
                ], 'organization.events.index', 'Open registration controls', OfficerDuties::REGISTRATION_FORM),
            self::topic('organization-responses', 'Registration Responses', 'Where do I review registration answers?',
                'Registration Responses contains questionnaire answers; Participants manages the roster and payment records.', [
                    'Open the event, select Registration, then Responses.',
                    'Use the available response views, search, and filters to review submissions.',
                    'Use this page’s export controls to export registration answers.',
                ], 'organization.events.index', 'Open registration responses', OfficerDuties::REGISTRATION_RESPONSES),
            self::topic('organization-participants', 'Participants', 'How do I review participants and confirm payments?',
                'Organizations record payment confirmation rather than processing payments through the registration questionnaire.', [
                    'Open Participants or the event’s Participants tab and choose the event where necessary.',
                    'Use the displayed search and filters to find a registration.',
                    'After confirming payment, mark the record Paid. Use Waived for an approved exemption; otherwise retain Unpaid.',
                    'A paid record makes the student receipt available. Use the available roster export controls as needed.',
                ], 'organization.participants', 'Open Participants', OfficerDuties::PARTICIPANTS),
            self::topic('organization-announcements', 'Announcements', 'How do I publish event announcements?',
                'Manage notices for the selected event through its Announcements tab.', [
                    'Open the event through Overview and select Announcements.',
                    'Create the notice using the displayed fields and save it.',
                    'Review the saved announcement and use available edit or delete actions for corrections.',
                    'Check lifecycle restrictions before changing announcements for a concluded event.',
                ], 'organization.events.index', 'Open event announcements', OfficerDuties::ANNOUNCEMENTS),
            self::topic('organization-attendance', 'QR Attendance', 'How do I open a session and scan attendance?',
                'Scanning records attendance for the current open session on an attendance-enabled event that has not concluded.', [
                    'Open QR Attendance and select the event, or use its workspace tab.',
                    'Add Morning, Noon, Afternoon, or a custom session and configure its timeframe and cutoff.',
                    'Choose a session date within the event schedule. For multi-day events, create separate sessions for each day, such as Morning on Day 1 and Morning on Day 2. Existing undated sessions use the event’s start date.',
                    'Open the intended session on its scheduled date after its start time and the event start. Sessions cannot accept scans on another date. Use the scan action and allow camera access when prompted.',
                    'Scan the student’s current event/session QR. Ask them to refresh an expired code. Scans after the cutoff are marked Check-in, Late.',
                    'Close the session when scanning is finished. Review session attendees and use the available export controls.',
                ], 'organization.attendance', 'Open QR Attendance', OfficerDuties::ATTENDANCE),
            self::topic('organization-evaluation', 'Evaluation Form', 'How do I prepare evaluations and review results?',
                'Manage evaluation forms for published, ongoing, or completed events. Students respond after the start time while responses are accepted.', [
                    'Open Evaluation, select Form, set its title and description, and use the bottom Add question and Add section controls.',
                    'Configure required rating, text, or multiple-choice questions. Use Up/Down and Move to section, then Save.',
                    'Enable Accepting responses and save when feedback should open. Enable Allow evaluations without recorded attendance to accept feedback from registered students who have not checked in.',
                    'Within the event, open Evaluation > Responses to review feedback and analysis. Turn Accept Responses off when closing feedback.',
                    'Use the selected event’s available result export controls.',
                ], 'organization.evaluations', 'Open Evaluations', OfficerDuties::EVALUATIONS),
            self::topic('organization-certificate', 'Certificate', 'How do I prepare certificates and export them?',
                'Configure templates for published, ongoing, or completed events. Students receive certificates once they submit their evaluation and have recorded attendance.', [
                    'Open Certificates and select the event, or use its Certificate workspace tab.',
                    'Upload a supported template image, then position and style the recipient text using the editor.',
                    'Preview and save the template. A missing template can prevent students from rendering their certificate.',
                    'Students preview and download PNG. Use the organization’s bulk PDF export for a combined PDF.',
                ], 'organization.certificates', 'Open Certificates', OfficerDuties::CERTIFICATES),
            self::topic('organization-competition', 'Competition', 'How do I set up sports and cultural competitions?',
                'Competition offers SIKLAB / Intramurals templates, configurable selected sports and cultural activities, and Free Form judged categories.', [
                    'Open Competition and create or open a competition.',
                    'Choose SIKLAB / Intramurals for official templates; Custom Competition activities to select Sports, Cultural, or Both; or Free Form for your own judged category names.',
                    'In Custom Competition activities, configure each selected sport and cultural contest. Choose Swiss for individual Chess, including Chess (Open), and configure its rounds, player capacity, scoring, and rules. Free Form keeps allotted entry slots and judging rubrics.',
                    'For Swiss, select confirmed event registrants in Players, arrange seeds, and review a draft in Rounds before publishing. Resolve every published game before generating the next round. Review Standings, record reasons for corrections and final tie decisions, and finalize only when every published game is resolved. Early completion and reopening require reasons.',
                    'Open a category to manage its supported teams, entries, schedule, and results.',
                    'Check lifecycle restrictions before editing a concluded competition.',
                ], 'organization.sports', 'Open competitions', OfficerDuties::SPORTS),
            self::topic('organization-tournament', 'Competition', 'How do I manage fixtures, brackets, and results?',
                'Tournament controls depend on the sport and format. Athletics and cultural categories use their own result tools.', [
                    'Open the competition and select the sport category.',
                    'Review its roster, format, qualification settings, and scheduling controls before generating fixtures.',
                    'Use the fixture or playoff actions available for that format, then review dates, times, and venues.',
                    'Record scores and match completion through the result controls. Review the updated brackets or standings.',
                    'For athletics, use its results panel rather than a match-based bracket.',
                ], 'organization.sports', 'Open tournament management', OfficerDuties::SPORTS),
            self::topic('organization-cultural', 'Competition', 'How do I manage cultural entries and scoring?',
                'Cultural categories use entries and scoring controls instead of sports match fixtures.', [
                    'Open the competition and choose the cultural category.',
                    'Review or add the eligible entries shown for that category.',
                    'Record the supported criteria or quiz scores and review the results.',
                    'Finalize only after checking the scores and any warnings shown.',
                ], 'organization.sports', 'Open cultural management', OfficerDuties::SPORTS),
            self::topic('organization-officers', 'Officers', 'How do I add officers and assign duties?',
                'Only the organization account manages officers. Assignments apply across its event tools.', [
                    'Open My Organization and find the officer management section.',
                    'Click Add Officer, search by name, email, or student number, and select the student.',
                    'Set the position and choose duty cards. Overview is always included; Select all and Clear optional duties affect optional assignments.',
                    'Save the officer. Use Edit on an existing officer to update their position or duties.',
                    'The student opens My Organization and Open workspace. Locked tabs explain restrictions, and workspace actions are attributed to the officer’s name.',
                ], 'organization.profile', 'Manage officers'),
            self::topic('organization-reports', 'Reports', 'How do I review and export organization reports?',
                'Reports summarizes the available organization and event metrics.', [
                    'Open Reports and choose the available reporting filters.',
                    'Review the summary and open an event report for its details where needed.',
                    'Use the available Export CSV or Export PDF action for the organization or event report.',
                ], 'organization.reports', 'Open Reports', OfficerDuties::REPORTS),
            self::topic('organization-profile', 'My Organization', 'Which profile changes need approval?',
                'Organization identity changes require administrator review. Description and office location update immediately; branding has its own upload controls.', [
                    'Open My Organization and review any pending update request.',
                    'Submit name, acronym, or affiliation changes for administrator review.',
                    'Save description or office location changes through the profile form.',
                    'Use the logo upload control for branding. Review request feedback before resubmitting identity changes.',
                ], 'organization.profile', 'Open My Organization'),
            self::topic('organization-lifecycle', 'Events', 'What happens when an event starts, ends, or is archived?',
                'Draft, Published, Ongoing, Completed, and Cancelled describe lifecycle status. Archiving is a separate management action.', [
                    'Prepare a draft, then publish. Scheduled published events become ongoing at the start and completed after the end.',
                    'Completed or cancelled events stop new registrations and restrict mutations. Evaluations and certificates have their own permitted lifecycle rules.',
                    'Events groups recent, cancelled, and completed events separately. Use the owner-permitted archive or restore actions to move events to or from Archived Events.',
                    'Use Reschedule for a concluded event that needs a future schedule. Follow its available date, time, and venue controls instead of assuming all fields remain editable.',
                ], 'organization.events.index', 'Review event lifecycle', OfficerDuties::EVENTS),
        ];
    }

    /** @param list<string> $duties @return list<HelpTopic> */
    private static function officer(array $duties): array
    {
        $topics = [
            self::topic('officer-workspace', 'Getting started', 'How do I enter the officer workspace?',
                'Use your student account and select an organization where you are currently an officer.', [
                    'Open My Organization, choose the organization, and click Open workspace.',
                    'Check the workspace banner for the intended organization and your position.',
                    'Open Overview on an event card. This access is included even without optional duties.',
                ], 'student.organizations', 'Open My Organization'),
            self::topic('officer-access', 'Access and duties', 'Why is a tab locked, and how do I request access?',
                'Each tab needs its assigned duty. Overview is always available; organization profile and officer management remain organization-account tools.', [
                    'Select a locked tab to read Access restricted and the required duty.',
                    'Use Back to Overview to continue, or View my duties to check your assignments.',
                    'Ask the organization account to update your duties. Membership and permissions are checked again on each request.',
                    'Workspace actions are recorded under your name. Do not use someone else’s account to work around restrictions.',
                ], 'student.organizations', 'View my organizations'),
        ];
        foreach (self::organization() as $topic) {
            if ($topic['id'] === 'organization-overview' || ($topic['duty'] !== null && in_array($topic['duty'], $duties, true))) {
                $topics[] = $topic;
            }
        }

        return $topics;
    }

    /** @return list<HelpTopic> */
    private static function admin(): array
    {
        return [
            self::topic('admin-organizations', 'Organizations', 'How do I approve, reject, or suspend an organization?',
                'Organizations manages organization account approval and suspension, separately from event publishing.', [
                    'Open Organizations and search or filter for the account.',
                    'Review its submitted identity and affiliation before approving or rejecting it.',
                    'Use the suspension action when appropriate and review its confirmation. Check the resulting account status.',
                ], 'admin.organizations', 'Open Organizations'),
            self::topic('admin-profile-requests', 'Organizations', 'How do I review organization profile-change requests?',
                'Organization identity changes are submitted for review instead of immediately replacing the approved identity.', [
                    'Open Organizations and locate pending update requests.',
                    'Compare the requested name, acronym, and affiliation with the current identity.',
                    'Approve or reject with the available feedback, then confirm the request status.',
                ], 'admin.organizations', 'Review profile requests'),
            self::topic('admin-students', 'Students', 'What can I do on the Students page?',
                'Students lists student accounts and profile completion. It is not an administrator-account management screen.', [
                    'Open Students and search by the available account or academic details.',
                    'Review the student number, department, course, year level, section, and profile completion.',
                    'Use deletion only when account removal is intended and confirm the displayed warning.',
                ], 'admin.users', 'Open Students'),
            self::topic('admin-events', 'Events', 'How do I inspect and moderate campus events?',
                'Events provides campus event lists, details, and the implemented status and featured-state moderation actions.', [
                    'Open Events and use the available search and status filters.',
                    'Open an event to inspect its details and available activity information.',
                    'Use the available status or featured controls where appropriate and check the saved result.',
                    'Use deletion only when intended and confirm the warning. The current flow has no separate event-proposal approval queue.',
                ], 'admin.events', 'Open Events'),
            self::topic('admin-calendar', 'Events', 'Where do I review the campus event calendar?',
                'The calendar provides a schedule view of campus events through its available navigation and filters.', [
                    'Open the event calendar using the link below.',
                    'Inspect the displayed schedules, events, and venues using the available controls.',
                    'Coordinate corrections with organizers. Viewing the calendar does not reserve a venue.',
                ], 'admin.calendar', 'Open event calendar'),
            self::topic('admin-reports', 'Reports', 'How do I review campus-wide reports?',
                'Reports provides institutional summaries, the available filters, and PDF export.', [
                    'Open Reports and select the available reporting scope.',
                    'Review the displayed event, organization, student, registration, attendance, and evaluation metrics.',
                    'Use Export PDF for the selected report scope.',
                ], 'admin.reports', 'Open Reports'),
            self::topic('admin-settings', 'Account and settings', 'How do I update my administrator email or password?',
                'Administrator Settings requires your current password and email verification codes for credential changes.', [
                    'Open Settings and review the current Administrator Email.',
                    'For an email change, confirm your password, then enter the separate codes sent to your current and new email addresses.',
                    'For a password change, enter your current and new passwords, request a code at your current email, and submit it. Sign in again afterward.',
                    'Never share passwords or verification codes with support.',
                ], 'admin.settings', 'Open Settings'),
        ];
    }

    /** @return HelpTopic */
    private static function troubleshooting(): array
    {
        return self::topic('common-errors', 'Troubleshooting', 'What should I do when an error page appears?',
            'Use its recovery action. An error does not mean your requested action completed.', [
                '403 Access restricted: check your account and workspace, read the required duty, and request access from the organization account where appropriate.',
                '404 Page not found: return to the event list or dashboard and open the item again.',
                '419 Session expired: reload the safe page or sign in again. Review the form before resubmitting; failed submissions are not automatically replayed.',
                '429 Too many requests: wait before trying again.',
                '500 or 503: retry later. Contact support if the problem continues, with the page, error code, and action attempted. Do not include passwords, verification codes, or sensitive payment details.',
            ]);
    }

    /** @return list<array{string, string, string, string}> */
    private static function workflowDefinitions(string $audience): array
    {
        $organization = [
            ['organization-create', 'Create the event', 'The organization is approved; officers need Edit Event.', 'A draft or published event has the correct schedule and audience.'],
            ['organization-registration-form', 'Prepare registration questions', 'The event is editable; officers need Registration Form.', 'Questions and optional sections are explicitly saved.'],
            ['organization-publish', 'Publish and share the event', 'The event is ready; officers need Edit Event.', 'Students can sign in through the shared event link.'],
            ['organization-registration-controls', 'Open registration when ready', 'Officers need Registration Form; the deadline and lifecycle must permit registration.', 'Eligible students can register while capacity remains and all registration rules permit it.'],
            ['organization-participants', 'Review registrations and payments', 'Students have registered; officers need Participants and payments.', 'The roster and paid, waived, or unpaid records reflect confirmed information.'],
            ['organization-attendance', 'Run attendance sessions', 'Attendance is enabled and the event has not concluded; officers need QR Attendance.', 'Accepted scans are recorded for the correct session.'],
            ['organization-evaluation', 'Open feedback and review responses', 'Use a published, ongoing, or completed event; officers need Evaluation Form and results.', 'Registered students can respond after the event starts and responses open. Attendance is required by default.'],
            ['organization-certificate', 'Prepare and review certificates', 'Use a published, ongoing, or completed event; officers need Certificate.', 'A saved template renders certificates for students who submitted an evaluation and have recorded attendance.'],
            ['organization-reports', 'Review and export results', 'Data has been recorded; officers need Reports and analytics.', 'The selected report can be reviewed and exported.'],
        ];

        return match ($audience) {
            'organization' => $organization,
            'officer' => [
                ['officer-workspace', 'Enter the correct workspace', 'Your student account is listed as an officer.', 'The banner identifies the organization and your position.'],
                ['organization-overview', 'Start with Overview', 'A current officer membership is sufficient; no optional duty is required.', 'Browse accessible events and choose an assigned tab.'],
                ...$organization,
            ],
            'admin' => [
                ['admin-organizations', 'Review organization accounts', 'Sign in with an administrator account.', 'Approval or suspension matches the reviewed account.'],
                ['admin-profile-requests', 'Review identity changes', 'An organization has submitted a profile-change request.', 'The request has a reviewed outcome and any available feedback.'],
                ['admin-students', 'Inspect student records', 'Open Students and use its search controls.', 'The student and profile-completion details are located.'],
                ['admin-events', 'Review campus events', 'Use the Events list and available moderation controls.', 'The event is reviewed and any permitted moderation saved.'],
                ['admin-reports', 'Review institutional results', 'Select the available reporting scope.', 'Metrics are reviewed and a PDF report can be exported.'],
                ['admin-settings', 'Maintain account security', 'Have your credentials and the new email inbox when changing email.', 'Email verification or password changes are completed through Settings.'],
            ],
            default => [
                ['student-account', 'Sign in and complete your profile', 'Use your institutional Google account.', 'Your profile is complete and academic details are correct.'],
                ['student-discover', 'Choose an event', 'Use Browse Events or sign in through a shared link.', 'You have reviewed the schedule, eligibility, fee, and deadline.'],
                ['student-register', 'Answer the form and register', 'Registration is open, the deadline permits it, you are eligible, and capacity remains.', 'The event appears in My Events after one successful submission.'],
                ['student-payment', 'Confirm payment if a fee applies', 'Follow the organizer’s instructions; exemptions may apply.', 'After the organization records Paid, the receipt appears in Receipts.'],
                ['student-attendance', 'Present the current attendance QR', 'Be registered for an attendance-enabled event with an open session.', 'The officer confirms an accepted scan for that session.'],
                ['student-evaluation', 'Submit the evaluation', 'Be registered and wait for the event to start and responses to open. The organizer may require attendance.', 'Submit once. Your certificate is issued once your attendance is also recorded.'],
                ['student-certificate', 'Preview and download the certificate', 'An issued certificate and a usable saved template are required.', 'Preview the certificate and download PNG.'],
            ],
        };
    }

    /**
     * @param  list<string>  $steps
     * @return HelpTopic
     */
    private static function topic(string $id, string $category, string $question, string $answer, array $steps, ?string $routeName = null, ?string $actionLabel = null, ?string $duty = null, ?string $tip = null): array
    {
        return [
            'id' => $id,
            'category' => $category,
            'question' => $question,
            'answer' => $answer,
            'steps' => $steps,
            'tip' => $tip,
            'action' => $routeName !== null ? ['route' => $routeName, 'href' => route($routeName), 'label' => $actionLabel ?? 'Open page'] : null,
            'duty' => $duty,
        ];
    }
}
