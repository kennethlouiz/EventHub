<x-mail::message>
# Verify Your New Administrator Email

Hello **{{ $adminName }}**,

We received a request to update the primary administrator email address for your **CSPC EventHub** account to this address.

To complete and verify this email change, please enter the one-time verification code below:

<x-mail::panel>
<div style="text-align: center; font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #1E3A8A;">
{{ $otp }}
</div>
</x-mail::panel>

This code is valid for **{{ $expiresInMinutes }} minutes**. Do not share this code with anyone.

If you did not initiate this request, please sign in to your administrator dashboard and update your password immediately to secure your account.

Thanks,<br>
{{ config('app.name') }} Security Team
</x-mail::message>
