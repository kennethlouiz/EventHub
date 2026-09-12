<x-mail::message>
@if($status === 'approved')
# Congratulations, {{ $organization->name }}! 🎉

We are pleased to inform you that your organization registration application on **CSPC EventHub** has been **approved** by the Campus Administrator.

### Organization Details:
- **Organization Name:** {{ $organization->name }}
@if($organization->acronym)
- **Acronym:** {{ $organization->acronym }}
@endif
@if($organization->department)
- **Department:** {{ $organization->department }}
@endif
- **Registered Email:** {{ $organization->email }}

You can now log in to access your Organization Dashboard, host and manage campus events, track attendance, and assign student officers.

<x-mail::button :url="url('/login')">
Go to Organization Dashboard
</x-mail::button>

@else
# Application Status Update: {{ $organization->name }}

Thank you for your interest in registering on **CSPC EventHub**.

After administrative review, we regret to inform you that your organization registration application has **not been approved** at this time.

### What you can do:
If you believe this decision was made in error or if your organization is seeking official institutional accreditation, please contact the **Office of Student Affairs and Services (OSAS)** or visit the campus administration office.

<x-mail::panel>
For inquiries, please reach out to the campus support team at **support@cspc.edu.ph**.
</x-mail::panel>
@endif

Best regards,<br>
{{ config('app.name') }} Team
</x-mail::message>
