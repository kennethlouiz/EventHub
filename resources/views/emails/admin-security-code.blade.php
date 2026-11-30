<x-mail::message>
# Confirm Your Administrator {{ $purpose }}

Hello **{{ $adminName }}**,

We received a request to change your administrator {{ strtolower($purpose) }}. Enter this code in your account settings to approve the change:

<x-mail::panel>
{{ $otp }}
</x-mail::panel>

This code expires in **10 minutes**. Do not share it. If you did not request this change, update your password and contact support.

Thanks,<br>
{{ config('app.name') }} Security Team
</x-mail::message>
