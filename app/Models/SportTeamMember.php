<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * Roster position linked to a student or a manually named/TBD participant.
 * lineup_role carries fixed chess board or racket singles/doubles assignments;
 * a nullable student ID allows placeholders without inventing student accounts.
 */
class SportTeamMember extends Model
{
    /**
     * @var list<string>
     */
    protected $fillable = [
        'sport_team_id',
        'student_id',
        'name',
        'lineup_role',
    ];

    public function team(): BelongsTo
    {
        return $this->belongsTo(SportTeam::class, 'sport_team_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}
