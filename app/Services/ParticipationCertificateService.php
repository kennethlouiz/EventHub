<?php

namespace App\Services;

use App\Models\Certificate;
use App\Models\Event;
use App\Models\Student;
use App\Notifications\CertificateIssuedNotification;
use Illuminate\Support\Facades\DB;

/**
 * Coordinate certificate eligibility after attendance/evaluation writes commit.
 *
 * Evaluation may be allowed without attendance, but certificate issuance here
 * always requires both an evaluation response and an attendance row.
 */
class ParticipationCertificateService
{
    /**
     * Recheck eligibility after commit and notify only for a new certificate.
     *
     * Missing/ineligible students are a silent no-op. Certificate::issueFor()
     * reuses an existing event/student certificate. With no open transaction,
     * the after-commit callback can execute immediately.
     */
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
