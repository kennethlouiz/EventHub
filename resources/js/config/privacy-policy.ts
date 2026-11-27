type PrivacyPolicySection = {
    id: string;
    title: string;
    paragraphs: string[];
    items?: string[];
};

export const privacyPolicy = {
    version: '2026-11-27',
    updatedAt: 'November 27, 2026',
    introduction:
        'EventHub is the campus event management platform for Camarines Sur Polytechnic Colleges (CSPC) students and organizations. This notice explains the information used when you access an account or participate in campus events, how it is handled, and how to ask questions about your privacy.',
    acknowledgment:
        'Selecting “I Understand” acknowledges that you have been shown this notice. It does not waive your privacy rights or provide consent for unrelated uses of your information.',
    sections: [
        {
            id: 'information',
            title: 'Information We Collect',
            paragraphs: [
                'Depending on your role and the features you use, EventHub handles:',
            ],
            items: [
                'Account information: name, email address, profile photo, and account credentials. Student Google sign-in also supplies a Google account identifier, name, email address, and profile photo.',
                'Student profile information: student number, department, course, year level, and section.',
                'Organization information: organization name, acronym, affiliation, department, description, office location, logos, and officer memberships.',
                'Event participation: registrations and registration form answers, QR attendance records and check-in times, payment status and remarks, and receipt records.',
                'Event feedback and outputs: evaluation answers, certificates, team or competition entries, and results associated with your participation.',
                'Technical information used to operate and secure the service, such as session information, IP addresses, browser information, and request or error logs.',
                'Browser cookies and local storage used for sessions, appearance preferences, and remembering which version of this notice you acknowledged.',
            ],
        },
        {
            id: 'use',
            title: 'How We Use It',
            paragraphs: [
                'EventHub uses this information to provide campus event services:',
            ],
            items: [
                'Create and verify accounts, sign you in, manage profiles, and apply access permissions.',
                'Publish and manage events, process registrations, and record QR attendance and participation.',
                'Manage event fees and receipt records, collect evaluations, and issue eligible participants their certificates.',
                'Manage organization officers, event collaborators, competition rosters, and results.',
                'Deliver account verification messages and event notifications, prepare reports, respond to support requests, and investigate service or security issues.',
            ],
        },
        {
            id: 'protection',
            title: 'Sharing, Protection & Retention',
            paragraphs: [
                'Access within EventHub depends on account roles, organization membership, assigned duties, and event responsibilities. Authorized administrators and organizers can view relevant participation records and export reports for their work. Competition rosters and results may also be visible to other authorized EventHub users.',
                'Google handles student authentication. When enabled, Cloudflare Turnstile checks login and registration requests. Hosting and email services also process information needed to deliver the platform. These service providers have their own privacy notices.',
                'EventHub uses account authentication, access checks, hashed passwords, and session controls to help protect records. Protect your account, sign out on shared devices, and avoid sharing your attendance QR code or account credentials.',
                'Retention depends on the type of record and applicable institutional or legal requirements. Contact EventHub support to ask which retention schedule applies to your records or to request a review of information that is no longer needed. This notice does not specify a fixed deletion period.',
            ],
        },
        {
            id: 'rights',
            title: 'Your Rights',
            paragraphs: [
                'Under the Philippine Data Privacy Act of 2012 (Republic Act No. 10173), you have rights concerning your personal information, including being informed, requesting access or correction, and objecting to processing or requesting erasure or blocking where applicable. These rights are subject to the conditions and exceptions provided by law.',
                'Contact EventHub support to ask how to exercise your rights. Include enough information to identify the affected account or record, but do not send passwords or authentication codes. You may also raise a privacy concern with the National Privacy Commission.',
            ],
        },
        {
            id: 'contact',
            title: 'Contact & Policy Updates',
            paragraphs: [
                'For questions about EventHub records, this notice, or a privacy request, contact EventHub support using the address below. This is the platform support contact; it is not presented as a designated institutional Data Protection Officer.',
                'This notice is available from the landing, login, and registration pages. When a new policy version is published, EventHub asks you to acknowledge it again in this browser. Clearing browser storage or using another browser or device will also show the notice again.',
            ],
        },
    ] satisfies PrivacyPolicySection[],
};
