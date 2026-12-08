<x-mail::message>
# Event proposal submitted

**{{ $event->title }}** was submitted for verification by {{ $event->organization?->name ?? 'an organization' }}.

Review it in the admin verification queue before the organization can publish it.

Thanks,<br>
{{ config('app.name') }}
</x-mail::message>
