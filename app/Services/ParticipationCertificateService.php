<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
use App\Models\Student;
use App\Notifications\CertificateIssuedNotification;
use Illuminate\Support\Facades\DB;

class ParticipationCertificateService
{
    public function issueIfEligibleAfterCommit(Event $event, int $studentId): void
    {
        DB::afterCommit(function () use ($event, $studentId): void {
            $student = Student::query()
                ->whereHas('evaluationResponses.form', fn ($query) => $query->where('event_id', $event->id))
                ->whereHas('attendances', fn ($query) => $query->where('event_id', $event->id))
                ->find($studentId);

            if ($student === null) {
                return;
            }

            $certificate = Certificate::issueFor($event, $student);

            if ($certificate->wasRecentlyCreated) {
                $certificate->setRelation('event', $event);
                $student->notify(new CertificateIssuedNotification($certificate));
            }
        });
    }
}
