<?php

namespace App\Support;

class HelpFaqs
{
    /**
     * @return list<array{
     *     category: string,
     *     question: string,
     *     answer: string,
     *     steps?: list<string>,
     *     tip?: string
     * }>
     */
    public static function forRole(string $role): array
    {
        return match ($role) {
            'organization' => self::organization(),
            'admin' => self::admin(),
            default => self::student(),
        };
    }

    /**
     * @return list<array{
     *     category: string,
     *     question: string,
     *     answer: string,
     *     steps: list<string>,
     *     tip?: string
     * }>
     */
    private static function student(): array
    {
        return [
            [
                'category' => 'Events',
                'question' => 'How do I search and register for an event?',
                'answer' => 'Find upcoming campus activities that match your interests or academic department and secure your registration before the deadline.',
                'steps' => [
                    'Navigate to "Browse Events" from the sidebar to view all active and upcoming campus events.',
                    'Use the search bar, filter by category (Academic, Sports, Cultural, Leadership, etc.), or check department eligibility tags.',
                    'Click on any event card to open its full details, schedule, venue, registration fee, and organizer info.',
                    'Click the "Register" button on the event page.',
                    'Answer any required registration questions or survey fields requested by the event organizers.',
                    'If the event has a registration fee, review the payment guidelines and prepare your proof of payment.',
                    'Confirm your registration. The event will immediately appear under your "My Events" page.',
                ],
                'tip' => 'If an event reaches maximum capacity, you can join the waitlist. You will automatically receive a slot if an attendee cancels.',
            ],
            [
                'category' => 'Events',
                'question' => 'Why am I unable to register for certain events?',
                'answer' => 'Event registration may be restricted to specific colleges, reached full capacity, or passed its registration deadline.',
                'steps' => [
                    'Check the eligibility badge on the event card to see if it is exclusive to specific colleges or academic departments.',
                    'Verify that your department and program are correctly set under "Profile" in your account settings.',
                    'Check the event registration deadline to confirm whether the registration period is still active.',
                    'If the event is at maximum capacity, click "Join Waitlist" to secure a backup slot.',
                ],
                'tip' => 'Keep your profile department updated so you never miss department-exclusive announcements and seminars.',
            ],
            [
                'category' => 'Events',
                'question' => 'Where can I view my registered events and schedules?',
                'answer' => 'Keep track of all your upcoming registrations, attended events, and campus calendar schedules.',
                'steps' => [
                    'Navigate to "My Events" in the sidebar to view your complete personal event history.',
                    'Use the status tabs (Upcoming, Attended, Missed, or Waitlisted) to filter your activities.',
                    'Click on any event to view the full agenda, access announcements, or open your personal QR attendance badge.',
                    'Visit the "Event Calendar" in the sidebar to see your registered events mapped out visually by date and time.',
                ],
            ],
            [
                'category' => 'Attendance',
                'question' => 'How do I check in to an event using my Attendance QR code?',
                'answer' => 'Event check-in is paperless and instant using your unique student QR code generated for each registered event.',
                'steps' => [
                    'When you arrive at the venue, open EventHub on your mobile phone or browser.',
                    'Navigate to "My Events" in the sidebar and click on the ongoing event.',
                    'Click "View QR Code" to display your unique, high-contrast attendance QR badge.',
                    'Present your screen to the event organizer or student officer stationed at the entrance scanner.',
                    'Wait for the scanner to confirm your check-in. Your attendance status will immediately update to "Present".',
                ],
                'tip' => 'Increase your screen brightness when presenting your QR code for rapid, error-free scanning.',
            ],
            [
                'category' => 'Attendance',
                'question' => 'What if my phone battery dies or I cannot display my QR code?',
                'answer' => 'Event organizers can perform a manual check-in if you experience technical difficulties at the venue.',
                'steps' => [
                    'Approach the registration desk or help table at the event entrance.',
                    'Present your physical university student ID card to the officer on duty.',
                    'Provide your full name and student ID number so they can look up your registration in the attendee roster.',
                    'The officer will verify your details and manually mark you as "Present" in the session.',
                ],
            ],
            [
                'category' => 'Evaluations',
                'question' => 'How do I submit an event evaluation survey?',
                'answer' => 'Submit your feedback on event speakers, facilities, and organization to help campus leaders improve future activities.',
                'steps' => [
                    'Navigate to "Evaluations" in the sidebar once the event has started and organizers open the evaluation window.',
                    'Locate the event under the "Pending Evaluations" section.',
                    'Click "Evaluate" to open the interactive evaluation questionnaire.',
                    'Provide star ratings for speakers, facilities, and organization, answer multiple-choice questions, and write constructive feedback.',
                    'Click "Submit Evaluation". Your feedback is saved and your official certificate is instantly generated.',
                ],
                'tip' => 'You do not have to wait until the next day—evaluations can be submitted right after the event wraps up as long as organizers accept responses.',
            ],
            [
                'category' => 'Certificates',
                'question' => 'How do I claim, preview, and download my Certificate of Participation?',
                'answer' => 'Official digital certificates with your verified name and organization signatures are unlocked upon evaluation completion.',
                'steps' => [
                    'Complete and submit the event evaluation survey under the "Evaluations" page.',
                    'Navigate to "Certificates" in the sidebar.',
                    'Find the event under your issued certificates list.',
                    'Click "Preview" to inspect the certificate layout, text, and your student name.',
                    'Click "Download" to save a high-resolution copy as a PDF or image file for your academic portfolio.',
                ],
                'tip' => 'If your certificate does not appear immediately, confirm that your evaluation was submitted and that the host organization uploaded a template.',
            ],
            [
                'category' => 'Receipts',
                'question' => 'How do I view and print my payment receipts for paid events?',
                'answer' => 'Access official digital receipts for paid event registrations and ticket fees.',
                'steps' => [
                    'Open "Receipts" from the sidebar.',
                    'Browse your list of paid registrations, showing event title, transaction date, reference number, and amount.',
                    'Click on a receipt to view the detailed payment breakdown and verification status.',
                    'Click "Print Receipt" or save it as a PDF from your browser for official documentation or fee reimbursement.',
                ],
                'tip' => 'If your payment is marked as "Pending", present your payment proof to the organizing committee so they can confirm it.',
            ],
            [
                'category' => 'Sports',
                'question' => 'How do I check tournament brackets, fixtures, and game standings?',
                'answer' => 'Follow university sports and cultural competitions with live game schedules, elimination brackets, and department standings.',
                'steps' => [
                    'Navigate to "Sports and Cultural" from the sidebar.',
                    'Select the competition category (e.g., Basketball, Volleyball, Quiz Bowl, Dance Competition).',
                    'Click the "Fixtures" tab to view upcoming match dates, scheduled times, venues, and opposing teams.',
                    'Click the "Brackets" tab for elimination tournament ladders, or "Standings" for round-robin team rankings and scores.',
                ],
                'tip' => 'Tournament brackets and team standings update in real time as match officials record scores at the venue.',
            ],
            [
                'category' => 'Organizations',
                'question' => 'I was appointed as an organization officer. How do I access officer tools?',
                'answer' => 'Student officers can manage designated organization tasks directly without logging out of their student account.',
                'steps' => [
                    'Look for the "My Organization" option in your student sidebar (appears automatically once an organization assigns you).',
                    'Select the organization you are serving.',
                    'Access the tools delegated to you by the organization leaders (such as Event Management, QR Attendance scanner, or Participant rosters).',
                    'When you perform actions (e.g., scanning attendees or editing events), EventHub attributes the change to your name for transparent auditing.',
                ],
                'tip' => 'If "My Organization" does not appear, ask your organization administrator to verify that your student account is linked in their Officers roster.',
            ],
            [
                'category' => 'Account',
                'question' => 'How do I update my profile details and activate Two-Factor Authentication (2FA)?',
                'answer' => 'Ensure your department information is accurate and protect your student portal account with two-factor security.',
                'steps' => [
                    'Click your profile avatar at the bottom of the sidebar and select "Profile" or "Settings".',
                    'Update your display name, contact number, college, and department program, then click "Save".',
                    'To enable two-factor security, navigate to the "Two-Factor Authentication" tab under settings.',
                    'Click "Enable 2FA" and scan the displayed QR code using Google Authenticator, Microsoft Authenticator, or Authy.',
                    'Enter the 6-digit confirmation code from your authenticator app to confirm setup, and store your recovery codes in a safe place.',
                ],
                'tip' => 'Enabling 2FA protects your registrations, earned certificates, and officer privileges from unauthorized access.',
            ],
        ];
    }

    /**
     * @return list<array{
     *     category: string,
     *     question: string,
     *     answer: string,
     *     steps: list<string>,
     *     tip?: string
     * }>
     */
    private static function organization(): array
    {
        return [
            [
                'category' => 'Events',
                'question' => 'How do I create and publish a new campus event?',
                'answer' => 'Set up complete event details, access restrictions, banners, and schedules to announce your activity to the student body.',
                'steps' => [
                    'Navigate to "Events Management" from the sidebar and click the "Create Event" button.',
                    'Fill in basic details: Event Title, Category (Academic, Sports, Cultural, Leadership, etc.), Venue, and Capacity.',
                    'Set the Event Schedule (Start Date/Time and End Date/Time) as well as the Registration Deadline.',
                    'Configure Target Audience: select "Open to All" or restrict eligibility to specific colleges and academic departments.',
                    'Select Pricing: choose "Free" or "Paid" (for paid events, enter the fee amount and payment guidelines/instructions).',
                    'Upload a high-resolution 16:9 banner image that visually represents your event.',
                    'Click "Save as Draft" if you want to configure registration forms or certificates first, or click "Publish" to open it immediately for student discovery and registration.',
                ],
                'tip' => 'You can preview how your event looks to students at any time before publishing.',
            ],
            [
                'category' => 'Events',
                'question' => 'What does each event status mean and how does the lifecycle progress?',
                'answer' => 'EventHub guides your activity through five clear lifecycle stages.',
                'steps' => [
                    'Draft: Visible only to your organization officers. Perfect for preparing forms, announcements, and certificate templates.',
                    'Published: Open for student discovery on Browse Events. Registration is open until the deadline or capacity is reached.',
                    'Ongoing: Begins automatically when the scheduled start time arrives. Attendance sessions and evaluations can be conducted.',
                    'Completed: Set when the event concluding time passes. Registration locks, while certificates and evaluations remain active.',
                    'Cancelled: Hides the event from registration and notifies participants if the event cannot take place.',
                ],
            ],
            [
                'category' => 'Events',
                'question' => 'What can I still edit after an event concludes?',
                'answer' => 'Core event schedules lock after completion to preserve audit integrity, but evaluations and certificates remain fully configurable.',
                'steps' => [
                    'Evaluation Forms can be modified, opened, or closed at any time while the event is published, ongoing, or completed.',
                    'Certificate Templates can be updated, repositioned, or replaced even after the event ends so students get the proper certificate.',
                    'Participant rosters and payment statuses remain accessible for review and CSV export.',
                    'Core event schedules, registration limits, and tournament rosters are locked once the event has concluded.',
                ],
            ],
            [
                'category' => 'Registration',
                'question' => 'How do I customize the event registration form with custom questions?',
                'answer' => 'Collect custom participant information like t-shirt sizes, dietary requirements, or emergency contacts during registration.',
                'steps' => [
                    'Open "Events Management" and click on your event to enter its management workspace.',
                    'Click on the "Registration Form" tab in the event workspace navigation.',
                    'Click "Add Field" and specify the field type (Text Input, Dropdown Select, Multiple Choice, or Textarea).',
                    'Type the question label and placeholder, and toggle "Required" if students must answer to complete registration.',
                    'Reorder questions using the drag handle if needed, then click "Save Form".',
                ],
                'tip' => 'Custom field answers are automatically included in your exported participant CSV for easy logistics planning.',
            ],
            [
                'category' => 'Participants',
                'question' => 'How do I manage participants, waitlists, and approve fee payments?',
                'answer' => 'Oversee attendee rosters, verify registration payments, and export master attendee sheets.',
                'steps' => [
                    'Go to "Participants" in the sidebar or open the "Participants" tab inside the specific event workspace.',
                    'Filter attendees by status: Registered, Waitlisted, Attended, or Cancelled.',
                    'For paid events, verify the student\'s payment and click "Mark as Paid". This automatically issues an official receipt to the student.',
                    'If a registered student cancels, the first student on the Waitlist is automatically promoted to Registered.',
                    'Click "Export CSV" to download the complete participant roster with contact information and custom registration answers.',
                ],
            ],
            [
                'category' => 'Attendance',
                'question' => 'How do I set up and conduct QR code attendance check-in?',
                'answer' => 'Run paperless, tamper-proof attendance sessions using mobile camera scanning or handheld barcode scanners.',
                'steps' => [
                    'Navigate to "QR Attendance" from the sidebar.',
                    'Select your event and click "Create Session" (e.g. "Morning Check-In", "Plenary Session", "Afternoon Sign-Out").',
                    'Click "Open Session" when check-in begins, then click "Launch Scanner" to activate your device\'s camera.',
                    'Scan each student\'s personal EventHub QR code from their mobile screen. The system validates registration instantly.',
                    'If a student cannot display their QR code, switch to the "Manual Check-In" tab and search by student ID or name.',
                    'When check-in concludes, click "Close Session" to finalize attendance counts and generate attendance reports.',
                ],
                'tip' => 'Multiple officers can open the same attendance session on different devices simultaneously to manage long entry lines quickly.',
            ],
            [
                'category' => 'Certificates',
                'question' => 'How do I design and configure certificate templates for automated issuance?',
                'answer' => 'Upload your organization\'s custom certificate graphic and position dynamic text fields for instant automated issuing.',
                'steps' => [
                    'Open "Certificates" in the sidebar or click the "Certificate" tab inside the event workspace.',
                    'Upload a high-resolution PNG or JPG template (landscape 1920x1080 recommended) with the recipient name area left blank.',
                    'Use the visual canvas or coordinate sliders to position the Student Name placeholder in the exact designated spot.',
                    'Customize the font family, font size, text weight, and font color (HEX) to match your certificate design.',
                    'Click "Preview Certificate" to verify how short and long student names will render.',
                    'Click "Save Template". Certificates are now automatically generated and awarded to participants when they complete the evaluation.',
                ],
                'tip' => 'You can upload and update the template before, during, or after the event—students will always download the latest saved template version.',
            ],
            [
                'category' => 'Evaluations',
                'question' => 'How do I build evaluation forms and analyze student feedback?',
                'answer' => 'Gather valuable insights on event satisfaction with custom rating scales and exportable analytics.',
                'steps' => [
                    'In the event workspace, click on the "Evaluation Form" tab.',
                    'Add your questions: choose Likert Rating Scales (1 to 5 stars) for speakers/venue, multiple-choice options, or open-ended text fields.',
                    'Toggle "Accept Responses" to ON when the event commences so registered attendees can evaluate.',
                    'Navigate to the "Evaluations" page in the sidebar to review overall satisfaction scores, rating distributions, and student comments.',
                    'Toggle "Accept Responses" to OFF when you wish to close the survey, and click "Export CSV" to download the raw response data.',
                ],
                'tip' => 'Students unlock their certificate immediately upon submitting their evaluation, which dramatically boosts response rates!',
            ],
            [
                'category' => 'Sports',
                'question' => 'How do I organize sports and cultural tournaments, brackets, and fixtures?',
                'answer' => 'Manage multi-team campus competitions, generate single/double elimination brackets, and publish live scores.',
                'steps' => [
                    'Navigate to "Sports and Cultural" from the sidebar and click "Create Competition".',
                    'Link the competition to your host event (e.g. Intramurals 2026), choose the sport/activity, and select the tournament format (Single Elimination, Double Elimination, or Round Robin).',
                    'Add participating teams or departments, complete player rosters, and assign team colors.',
                    'Click "Generate Fixtures / Brackets" to automatically construct tournament matchups and schedule dates and venues.',
                    'During or after each match, click "Record Score", enter the points or scores, and mark the match as Completed to automatically advance the winner.',
                ],
                'tip' => 'Tournament brackets and team standings update publicly in real time on the student portal.',
            ],
            [
                'category' => 'Officers',
                'question' => 'How do I add student officers and assign specific role permissions?',
                'answer' => 'Delegate event management and check-in tasks to student leaders with granular permission controls.',
                'steps' => [
                    'Open "My Organization" from the sidebar and switch to the "Officers" tab.',
                    'Click "Add Officer" and search for the student by their institutional email or student ID.',
                    'Specify their organizational position (e.g. Vice President, Event Coordinator, Auditor).',
                    'Check the permission checkboxes for modules they should access (e.g., Events Management, QR Attendance, Announcements).',
                    'Click "Save Officer". The student will instantly gain officer tools inside their student portal under "My Organization".',
                ],
                'tip' => 'Officers can only access tools you specifically permit. They cannot alter organization profiles or officer rosters.',
            ],
            [
                'category' => 'Reports',
                'question' => 'How do I generate and export organization accomplishment reports?',
                'answer' => 'Generate comprehensive attendance summaries, demographic breakdowns, and evaluation analytics for university accreditation.',
                'steps' => [
                    'Open "Reports" from the sidebar.',
                    'Choose the report category: Attendance Summary, Demographic Breakdown (by college/department), or Evaluation Analytics.',
                    'Select the specific event or set a date range across the academic semester.',
                    'Review visual charts, participation percentages, and satisfaction benchmarks.',
                    'Click "Export PDF" or "Export CSV" to generate official reports for your organization\'s accomplishment report or student affairs submission.',
                ],
            ],
            [
                'category' => 'Organization',
                'question' => 'How do I update our organization profile, branding, and contact details?',
                'answer' => 'Keep your organization\'s public campus presence professional, verified, and up to date.',
                'steps' => [
                    'Navigate to "My Organization" in the sidebar and click on "Profile".',
                    'Upload your high-resolution official logo and header banner.',
                    'Update your organization name, acronym, department affiliation, and lead faculty adviser.',
                    'Write your organization\'s Mission, Vision, and description, and add your official Facebook page link and contact email.',
                    'Click "Save Profile" to publish updates immediately to all campus event pages.',
                ],
            ],
        ];
    }

    /**
     * @return list<array{
     *     category: string,
     *     question: string,
     *     answer: string,
     *     steps: list<string>,
     *     tip?: string
     * }>
     */
    private static function admin(): array
    {
        return [
            [
                'category' => 'Organizations',
                'question' => 'How do I review, approve, and manage campus organizations?',
                'answer' => 'Administer all student councils, college clubs, and university organizations from a centralized directory.',
                'steps' => [
                    'Navigate to "Organizations" in the admin sidebar.',
                    'Review all registered campus organizations and their approval status (Approved, Pending, or Suspended).',
                    'For new organization registrations, review their submitted credentials and click "Approve" to activate their portal access.',
                    'Click "Edit" on any organization to update their assigned department, organizational code, or adviser info.',
                    'If an organization is sanctioned or inactive, update their status or revoke portal access to suspend event creation.',
                ],
                'tip' => 'Approved organizations gain full access to create events, run attendance sessions, and issue official certificates.',
            ],
            [
                'category' => 'Users',
                'question' => 'How do I manage student, organization, and administrator user accounts?',
                'answer' => 'Maintain account access, search user records, and manage security across all university users.',
                'steps' => [
                    'Navigate to "Students" / "Users" in the admin sidebar.',
                    'Use the search box to find users by student ID, full name, or institutional Google email.',
                    'Filter by account type: Student, Organization, or Administrator.',
                    'Review user details, registered department affiliations, and recent platform activity.',
                    'Perform administrative interventions when necessary: trigger password resets, update user details, or deactivate accounts.',
                ],
                'tip' => 'Students and organizations sign in via institutional Google OAuth; administrators use secure administrator login.',
            ],
            [
                'category' => 'Events',
                'question' => 'How do I monitor, review, or intervene in campus-wide events?',
                'answer' => 'Oversee all university events, enforce institutional compliance, and manage event proposals.',
                'steps' => [
                    'Open "Events" from the admin sidebar to see the master listing of events across all organizations.',
                    'Filter by status: Draft, Pending Approval, Published, Ongoing, or Completed.',
                    'If Event Auto-Approval is disabled in Platform Settings, review submitted event proposals and click "Approve" or "Reject with Feedback".',
                    'Click on any event to inspect attendance metrics, participant lists, or scheduled tournament fixtures.',
                    'If an event violates university safety or scheduling policies, administrators can edit, reschedule, or cancel the event.',
                ],
            ],
            [
                'category' => 'Calendar',
                'question' => 'How do I check the university event calendar and prevent venue conflicts?',
                'answer' => 'Review the synchronized campus event calendar to ensure optimal facility utilization without overlapping bookings.',
                'steps' => [
                    'Navigate to "Event Calendar" in the admin sidebar.',
                    'Toggle between Month, Week, and Day views to inspect campus activity density.',
                    'Filter events by department or organization to spot overlapping activities.',
                    'Inspect venue allocations (e.g. University Gymnasium, Main Auditorium, Audio-Visual Rooms) to confirm no simultaneous conflicting reservations exist.',
                    'Coordinate with organization advisers if an event needs to be rescheduled to an alternate venue or date.',
                ],
            ],
            [
                'category' => 'Settings',
                'question' => 'How do I configure academic terms, registration rules, and platform settings?',
                'answer' => 'Set university-wide platform parameters, registration policies, and support channels.',
                'steps' => [
                    'Navigate to "Settings" in the admin sidebar.',
                    'Update Academic Information: set the active Academic Year (e.g. 2025-2026) and current Academic Term (1st Semester / 2nd Semester / Summer).',
                    'Configure Registration Policies: toggle Public Student Registration ON or OFF.',
                    'Configure Event Approval: toggle Event Auto-Approval ON (events publish immediately) or OFF (requires admin review).',
                    'Update Official Support Contact: enter the Support Email address and University Facebook Page URL displayed on this Help page.',
                    'Click "Save Settings" to apply changes system-wide immediately.',
                ],
                'tip' => 'Setting the correct Support Email ensures student and organization inquiries are routed directly to the appropriate university office.',
            ],
            [
                'category' => 'Reports',
                'question' => 'How do I generate institutional analytics and campus-wide compliance reports?',
                'answer' => 'Extract executive summaries of student engagement, organization performance, and activity metrics.',
                'steps' => [
                    'Navigate to "Reports" in the admin sidebar.',
                    'Select the analytics view: University Student Engagement Rate, Event Distribution by College/Department, or Organization Activity Benchmarks.',
                    'Choose the reporting period: specific semester, academic year, or custom date range.',
                    'Review visual trends, participation rates, and satisfaction metrics across departments.',
                    'Click "Export PDF" or "Export CSV" to prepare comprehensive accomplishment reports for the Office of Student Affairs and University Board.',
                ],
            ],
        ];
    }
}
