<?php

namespace App\Models;

use Database\Factories\CertificateFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class Certificate extends Model
{
    /** @use HasFactory<CertificateFactory> */
    use HasFactory;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'event_id',
        'student_id',
        'certificate_code',
        'issued_at',
        'file_path',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'issued_at' => 'datetime',
        ];
    }

    public function event(): BelongsTo
    {
        return $this->belongsTo(Event::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /**
     * Find or create the certificate record for an event/student pair.
     *
     * Does not enforce attendance or evaluation eligibility. Callers such as
     * ParticipationCertificateService perform those checks before issuing.
     * Existing records retain their original code and issue timestamp.
     */
    public static function issueFor(Event $event, Student $student): self
    {
        return static::query()->firstOrCreate(
            [
                'event_id' => $event->id,
                'student_id' => $student->id,
            ],
            [
                'certificate_code' => strtoupper(Str::random(12)),
                'issued_at' => now(),
            ],
        );
    }
}
