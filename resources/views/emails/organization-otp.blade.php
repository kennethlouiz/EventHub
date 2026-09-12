<x-mail::message>
# Organization Verification Code

Hello **{{ $organizationName }}**,

Thank you for registering your organization on CSPC EventHub. To complete your registration request, please enter the one-time verification code below:

<x-mail::panel>
<div style="text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #4F46E5;">
{{ $otp }}
</div>
</x-mail::panel>

This code is valid for **{{ $expiresInMinutes }} minutes**. Do not share this code with anyone.

Once verified, your registration will be forwarded to the CSPC Campus Administrator for accreditation review and approval.

Thanks,<br>
{{ config('app.name') }} Team
</x-mail::message>
