<?php

namespace App\Console\Commands;

use App\Models\Certificate;
use App\Services\StudentCertificateFile;
use Illuminate\Console\Command;
use Throwable;

class RepairDefaultCertificates extends Command
{
    protected $signature = 'certificates:repair-default {--event=* : Limit to event IDs} {--apply : Back up and replace eligible saved images}';

    protected $description = 'Preview or repair saved certificates for events currently using the default design';

    public function handle(StudentCertificateFile $files): int
    {
        $events = $this->option('event');
        if (collect($events)->contains(fn ($id): bool => ! ctype_digit((string) $id) || (int) $id < 1)) {
            $this->error('Event IDs must be positive integers.');

            return self::FAILURE;
        }
        $failed = false;
        $count = 0;
        Certificate::query()->whereNotNull('file_path')
            ->where('file_path', 'not like', '%-default-v2.png')
            ->whereHas('event', fn ($query) => $query->whereNull('certificate_template')->orWhere('certificate_template', ''))
            ->when($events, fn ($query) => $query->whereIn('event_id', $events))
            ->chunkById(100, function ($certificates) use ($files, &$failed, &$count): void {
                foreach ($certificates as $certificate) {
                    try {
                        if (! $this->option('apply')) {
                            $this->line("Would repair certificate {$certificate->id} (event {$certificate->event_id}).");
                            $count++;
                        } elseif ($files->repairDefault($certificate)) {
                            $this->line("Repaired certificate {$certificate->id}.");
                            $count++;
                        }
                    } catch (Throwable $exception) {
                        report($exception);
                        $failed = true;
                        $this->error("Certificate {$certificate->id} failed; original reference retained. ".$exception->getMessage());
                    }
                }
            });
        $this->info($count.($this->option('apply') ? ' repaired.' : ' eligible; no changes made.'));

        return $failed ? self::FAILURE : self::SUCCESS;
    }
}
