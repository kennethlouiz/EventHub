<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Filesystem\FilesystemAdapter;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

/**
 * Copy legacy local uploads to configured Silo disks without deleting originals.
 *
 * Requires pre-created buckets and application S3 credentials. Equal destination
 * checksums are skipped; conflicts stop without overwriting. Earlier copies and
 * a failed newly copied object can remain after failure: there is no batch
 * rollback. Diagnose before retrying; never use this as a backup deletion step.
 */
#[Signature('storage:migrate-to-silo {--dry-run : Inspect source files without writing to Silo}')]
#[Description('Copy public and private local files to Silo and verify SHA-256 checksums without deleting originals')]
class MigrateStorageToSilo extends Command
{
    /**
     * Inspect or copy non-hidden, non-temporary source objects with SHA-256 checks.
     *
     * Dry-run counts local sources only; it does not prove destination access.
     * Expected exceptions are reported and converted to a failure exit code.
     */
    public function handle(): int
    {
        $copied = 0;
        $matched = 0;
        $inspected = 0;

        try {
            foreach (['legacy_public' => 'silo_public', 'local' => 'silo_private'] as $sourceName => $targetName) {
                $source = Storage::disk($sourceName);
                $target = Storage::disk($targetName);

                foreach ($source->allFiles() as $path) {
                    if (str_ends_with($path, '.tmp') || collect(explode('/', $path))->contains(fn (string $segment): bool => str_starts_with($segment, '.'))) {
                        continue;
                    }

                    $inspected++;
                    if ($this->option('dry-run')) {
                        continue;
                    }

                    $checksum = $this->checksum($source, $path);
                    if ($target->exists($path)) {
                        if ($this->checksum($target, $path) !== $checksum) {
                            throw new RuntimeException("Destination conflict in {$targetName}: {$path}. No existing object was overwritten.");
                        }

                        $matched++;

                        continue;
                    }

                    $stream = $source->readStream($path);
                    if (! is_resource($stream)) {
                        throw new RuntimeException("Could not read {$sourceName}: {$path}.");
                    }

                    try {
                        if (! $target->put($path, $stream)) {
                            throw new RuntimeException("Could not copy {$sourceName}: {$path}.");
                        }
                    } finally {
                        fclose($stream);
                    }

                    if ($this->checksum($target, $path) !== $checksum) {
                        throw new RuntimeException("Checksum verification failed in {$targetName}: {$path}.");
                    }

                    $copied++;
                }
            }
        } catch (Throwable $exception) {
            report($exception);
            $this->error('Migration stopped. Local originals are intact. Check connectivity, permissions, and destination conflicts before retrying.');

            return self::FAILURE;
        }

        $this->info("Inspected: {$inspected}; copied and verified: {$copied}; already matched: {$matched}.");
        if ($this->option('dry-run')) {
            $this->info('Dry run: no destination files were written.');
        }

        return self::SUCCESS;
    }

    /**
     * Hash a stream without loading the entire object into memory.
     *
     * @throws RuntimeException When the adapter cannot open a readable stream.
     */
    private function checksum(FilesystemAdapter $disk, string $path): string
    {
        $stream = $disk->readStream($path);
        if (! is_resource($stream)) {
            throw new RuntimeException("Could not verify {$path}.");
        }

        try {
            $context = hash_init('sha256');
            hash_update_stream($context, $stream);

            return hash_final($context);
        } finally {
            fclose($stream);
        }
    }
}
