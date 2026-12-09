<?php

namespace App\Models;

use App\Support\AcademicCatalog;
use Database\Factories\CollegeFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/** Academic college with a stable code and aliases preserving previously stored profile labels. */
class College extends Model
{
    /** @use HasFactory<CollegeFactory> */
    use HasFactory;

    /** @var list<string> */
    protected $fillable = ['code', 'name', 'aliases', 'is_active'];

    /** @var array<string, mixed> */
    protected $attributes = ['is_active' => true, 'aliases' => '[]'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['aliases' => 'array', 'is_active' => 'boolean'];
    }

    /**
     * Prevent code reassignment, normalize its lookup key, and append prior names as aliases.
     * Successful saves invalidate AcademicCatalog's snapshot; inactive records remain resolvable.
     */
    protected static function booted(): void
    {
        static::saving(function (self $record): void {
            if ($record->exists && $record->isDirty('code')) {
                throw new \LogicException('Academic catalog codes cannot be changed.');
            }

            $record->code_key = mb_strtolower($record->code);
            if ($record->exists && $record->isDirty('name')) {
                $record->aliases = array_values(array_unique([...$record->aliases, $record->getOriginal('name')]));
            }
        });

        static::saved(fn () => app(AcademicCatalog::class)->forget());
    }

    /** @return BelongsToMany<AcademicProgram, $this> */
    public function programs(): BelongsToMany
    {
        return $this->belongsToMany(AcademicProgram::class, 'academic_program_college')->withPivot('is_active')->withTimestamps();
    }
}
