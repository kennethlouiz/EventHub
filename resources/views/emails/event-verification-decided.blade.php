<x-mail::message>
# Event verification update

**{{ $event->title }}** was {{ $action === 'verified' ? 'verified' : ($action === 'returned' ? 'returned for revision' : 'rejected') }}.

@if ($remarks)
**Remarks:** {{ $remarks }}
@endif

@if ($action === 'verified')
The event is now published and visible to students.
@else
Update the proposal and submit it again for verification.
@endif

Thanks,<br>
{{ config('app.name') }}
</x-mail::message>
