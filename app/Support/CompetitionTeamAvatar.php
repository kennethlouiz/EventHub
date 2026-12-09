<?php

namespace App\Support;

use App\Models\CompetitionTeam;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use League\Flysystem\UnableToWriteFile;

/** Store team avatars on the public disk and restrict cleanup to the team's managed directory. */
class CompetitionTeamAvatar
{
    public const MAX_SIZE_KILOBYTES = 10240;

    /**
     * @return list<string>
     */
    public static function rules(): array
    {
        return ['image', 'mimes:png,jpg,jpeg,webp', 'max:'.self::MAX_SIZE_KILOBYTES];
    }

    /**
     * Store a caller-validated upload and return its disk-relative path without saving the model.
     *
     * @throws ValidationException The disk returned failure or an UnableToWriteFile was caught.
     */
    public function store(CompetitionTeam $team, UploadedFile $file, string $field = 'avatar'): string
    {
        try {
            $path = $file->store($this->directory($team), 'public');
        } catch (UnableToWriteFile $exception) {
            report($exception);
            $path = false;
        }

        if ($path === false) {
            throw ValidationException::withMessages([$field => 'The team avatar could not be stored. Please try again.']);
        }

        return $path;
    }

    /** Best-effort deletion by managed-directory prefix; external/shared paths are left untouched. */
    public function deleteManaged(CompetitionTeam $team, ?string $path): void
    {
        if ($path !== null && str_starts_with($path, $this->directory($team).'/')) {
            rescue(fn () => Storage::disk('public')->delete($path));
        }
    }

    private function directory(CompetitionTeam $team): string
    {
        return "competition-team-avatars/{$team->event_id}/{$team->id}";
    }
}
