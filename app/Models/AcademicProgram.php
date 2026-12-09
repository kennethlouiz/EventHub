<?php

namespace App\Models;

use App\Support\AcademicCatalog;
use Database\Factories\AcademicProgramFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * Shared academic program with stable code, historical aliases, and selectable levels/sections.
 * Program activity and each college offering's pivot activity are separate flags.
 */
class AcademicProgram extends Model
{
    /** @use HasFactory<AcademicProgramFactory> */
    use HasFactory;

    /** @var list<string> */
    protected $fillable = ['code', 'name', 'aliases', 'is_active', 'year_levels', 'sections'];

    /** @var array<string, mixed> */
    protected $attributes = ['is_active' => true, 'aliases' => '[]', 'year_levels' => '["1st","2nd","3rd","4th"]', 'sections' => '["A","B","C","D"]'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['aliases' => 'array', 'is_active' => 'boolean', 'year_levels' => 'array', 'sections' => 'array'];
    }

    /**
     * Reject code changes, maintain the lowercase lookup key, and retain renamed labels.
     * Successful saves invalidate the AcademicCatalog snapshot for subsequent reads.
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

    /** @return BelongsToMany<College, $this> */
    public function colleges(): BelongsToMany
    {
        return $this->belongsToMany(College::class, 'academic_program_college')->withPivot('is_active')->withTimestamps();
    }
}
