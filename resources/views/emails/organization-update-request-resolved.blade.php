<x-mail::message>
@if($status === 'approved')
# Organization Details Update Approved! 🎉

Hello **{{ $updateRequest->name }}**,

We are pleased to inform you that your request to update your organization's public details has been **approved** by an administrator and is now live on **CSPC EventHub**.

### Updated Details:
- **Organization Name:** {{ $updateRequest->name }}
@if($updateRequest->acronym)
- **Acronym:** {{ $updateRequest->acronym }}
@endif
- **Affiliation:** {{ $updateRequest->affiliationLabel() }}

<x-mail::button :url="url('/organization/profile')">
View Organization Profile
</x-mail::button>

@else
# Organization Details Update Request Declined

Hello **{{ $updateRequest->organization->name }}**,

Your request to change your organization's details has been reviewed and was **not approved** by an administrator.

### Reason / Administrator Notes:
> {{ $adminNotes ?: 'No specific reason provided.' }}

Your organization's current public profile remains unchanged. If you believe this was in error or need further clarification, please reach out to the campus administrator or contact support.

<x-mail::button :url="url('/organization/profile')">
Back to Organization Profile
</x-mail::button>
@endif

Best regards,<br>
{{ config('app.name') }} Team
</x-mail::message>
