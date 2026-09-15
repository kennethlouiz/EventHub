<?php

namespace App\Support;

class HelpFaqs
{
    /**
     * @return list<array{category: string, question: string, answer: string}>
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
     * @return list<array{category: string, question: string, answer: string}>
     */
    private static function student(): array
    {
        return [
            [
                'category' => 'Events',
                'question' => 'How do I find and register for events?',
                'answer' => 'Open Browse Events to search published campus activities. Open an event for details, then register if it is open to your department and the registration window is still open. Some events place you on a waitlist when they reach capacity.',
            ],
            [
                'category' => 'Events',
                'question' => 'Why can I not register for some events?',
                'answer' => 'Registration can be limited to specific colleges, closed after the deadline, or blocked once the event has ended. Update your profile department if a college-only event should be available to you.',
            ],
            [
                'category' => 'Events',
                'question' => 'Where do I see events I already joined?',
                'answer' => 'My Events lists activities you registered for, including upcoming, attended, and missed events. Use it to open attendance QR codes, evaluations, and certificates for those events.',
            ],
            [
                'category' => 'Attendance',
                'question' => 'How does attendance QR work?',
                'answer' => 'When an organization opens an attendance session, open the event from My Events and show your attendance QR. Staff scan that code to mark you present. The QR is unique to you and that event.',
            ],
            [
                'category' => 'Evaluations',
                'question' => 'When can I evaluate an event?',
                'answer' => 'Evaluations appear after the event starts if the organization is accepting responses. You can submit if you registered or were waitlisted. Attendance is not required. Pending and completed forms are on the Evaluations page.',
            ],
            [
                'category' => 'Certificates',
                'question' => 'How do I get a certificate?',
                'answer' => 'Submit the event evaluation after the event has started, while the organization is accepting responses. EventHub then issues your certificate. Preview or download it from Certificates. Certificates use the organization’s template when one is uploaded.',
            ],
            [
                'category' => 'Receipts',
                'question' => 'Where are my receipts?',
                'answer' => 'Receipts lists paid event registrations. Open a receipt to review the event, amount, and registration date, then print it if you need a copy.',
            ],
            [
                'category' => 'Sports',
                'question' => 'How do I follow sports and cultural competitions?',
                'answer' => 'Sports and Cultural shows fixtures, standings, and brackets for published competitions. Use it to check match schedules and results; organizations manage teams and scores from their side.',
            ],
            [
                'category' => 'Organizations',
                'question' => 'I am an organization officer. Where is My Organization?',
                'answer' => 'If an organization added you as an officer, My Organization appears in the student sidebar. Open it to use the tools they assigned to you, such as events or QR attendance. Changes you make show your name, for example Edited by Ana Cruz. Officer roster and organization profile stay on the organization account.',
            ],
            [
                'category' => 'Account',
                'question' => 'How do I update my profile or enable two-factor authentication?',
                'answer' => 'Open Profile in the sidebar to update your details and department. Use the settings menu for password and two-factor authentication with an authenticator app.',
            ],
        ];
    }

    /**
     * @return list<array{category: string, question: string, answer: string}>
     */
    private static function organization(): array
    {
        return [
            [
                'category' => 'Events',
                'question' => 'How do I create and publish an event?',
                'answer' => 'Go to Events Management and create an event with schedule, venue, department access, and banner. Save it as a draft while you finish setup, then publish it so students can browse and register.',
            ],
            [
                'category' => 'Events',
                'question' => 'What do event statuses mean?',
                'answer' => 'Draft is only visible to your organization. Published is open for discovery and registration. Ongoing starts at the scheduled start time. Completed is set after the end time. Cancelled hides the event from student registration.',
            ],
            [
                'category' => 'Registration',
                'question' => 'How do registration forms work?',
                'answer' => 'Open the event workspace and edit the registration form to add questions students answer when they join. You can require answers and collect extra details beyond the standard registration fields.',
            ],
            [
                'category' => 'Participants',
                'question' => 'How do I manage participants and payments?',
                'answer' => 'Participants shows everyone who registered or is waitlisted. For paid events, mark a fee as paid when you confirm payment. Use the event participants page for one activity, or the global Participants page across your events.',
            ],
            [
                'category' => 'Attendance',
                'question' => 'How does QR attendance work?',
                'answer' => 'On QR Attendance, create a session for an event, then open it when check-in starts. Scan student QR codes to record presence, then close the session when you are done. Sessions cannot be changed after the event has concluded.',
            ],
            [
                'category' => 'Evaluations',
                'question' => 'How do I set up evaluations?',
                'answer' => 'In the event workspace, open Evaluation Form while the event is published, ongoing, or completed. Add rating, multiple-choice, or text questions, then enable the form so registered students can respond after the event is completed.',
            ],
            [
                'category' => 'Evaluations',
                'question' => 'How do I view results and stop accepting responses?',
                'answer' => 'Evaluation Results shows a summary of ratings and choices plus individual responses. Download a CSV when you need a spreadsheet. Turn off Accepting responses when you want to close the form. EventHub does not auto-close evaluations by date.',
            ],
            [
                'category' => 'Certificates',
                'question' => 'How do certificate templates work?',
                'answer' => 'Upload a PNG or JPG template on the event Certificate page and adjust the name overlay. Students receive a certificate after they submit the evaluation. You can still edit the template while the event is published, ongoing, or completed.',
            ],
            [
                'category' => 'Sports',
                'question' => 'How do tournaments and fixtures work?',
                'answer' => 'Add sports or cultural competitions to an event, then manage teams, generate fixtures or playoffs, and enter scores from the tournament workspace. Standings and brackets update from the match results you record.',
            ],
            [
                'category' => 'Events',
                'question' => 'What can I still edit after an event ends?',
                'answer' => 'Most event, participant, attendance, and tournament changes are locked after the event concludes. Evaluation forms and certificate templates stay editable while the event is published, ongoing, or completed.',
            ],
            [
                'category' => 'Organization',
                'question' => 'How do I add organization officers?',
                'answer' => 'Open My Organization and search for a student to assign as an officer. Check the duties they may use from their student account, such as events or QR attendance. Their name appears on the records they change. Officers do not manage the organization profile or officer roster.',
            ],
        ];
    }

    /**
     * @return list<array{category: string, question: string, answer: string}>
     */
    private static function admin(): array
    {
        return [
            [
                'category' => 'Organizations',
                'question' => 'How do I manage organizations?',
                'answer' => 'Organizations lists every campus organization account. Update their details or remove an organization that should no longer use EventHub. Organization users manage their own events, officers, and attendance.',
            ],
            [
                'category' => 'Users',
                'question' => 'How do I manage users?',
                'answer' => 'Users Management shows students, organizations, and admins. Remove an account when access should end. Students and organizations sign in with Google; admins use the administrator login.',
            ],
            [
                'category' => 'Events',
                'question' => 'How do I review all events?',
                'answer' => 'All Events shows activities across organizations. Update or remove an event when it needs admin intervention. Day-to-day publishing, attendance, and evaluations stay with the host organization.',
            ],
            [
                'category' => 'Reports',
                'question' => 'What do reports include?',
                'answer' => 'Reports summarizes campus-wide event activity so you can review participation and organization output. Use it for oversight; organizations have their own reports for the events they host.',
            ],
            [
                'category' => 'Settings',
                'question' => 'What do platform settings control?',
                'answer' => 'Settings sets the site name, academic year, semester, public registration, event auto-approval, Facebook page, timezone, and the support email shown on this Help page. Students and organizations contact that email when they still need help.',
            ],
        ];
    }
}
