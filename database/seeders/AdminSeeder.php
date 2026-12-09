<?php

namespace Database\Seeders;

use App\Models\Admin;
use App\Rules\InstitutionalEmail;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;

/**
 * Provision the configured administrator without demo data or default credentials.
 *
 * Run explicitly after migrations. Existing matching accounts retain their name,
 * password and two-factor state, including after bootstrap secrets are removed.
 */
class AdminSeeder extends Seeder
{
    /**
     * Validate operator-supplied credentials and create a verified admin identity.
     *
     * The model's hashed cast stores the password securely. This seeder never
     * prints credentials and is not a password-reset or account-recovery tool.
     *
     * @throws ValidationException When required inputs cannot produce usable credentials.
     */
    public function run(): void
    {
        $email = Str::lower(trim((string) config('bootstrap-admin.email')));

        Validator::make(['email' => $email], [
            'email' => ['required', 'string', 'email', 'max:255'],
        ])->validate();

        if (InstitutionalEmail::isStudentEmail($email)) {
            throw ValidationException::withMessages([
                'email' => 'Use an administrator email outside the student Google-only domain.',
            ]);
        }

        if (Admin::query()->where('email', $email)->exists()) {
            $this->command?->info('Administrator already exists. Credentials were not changed.');

            return;
        }

        $credentials = Validator::make([
            'name' => config('bootstrap-admin.name'),
            'password' => config('bootstrap-admin.password'),
        ], [
            'name' => ['required', 'string', 'max:255'],
            'password' => [
                'required',
                'string',
                'max:128',
                Password::min(12)->mixedCase()->letters()->numbers()->symbols(),
            ],
        ])->validate();

        Admin::query()->firstOrCreate(
            ['email' => $email],
            [
                'name' => $credentials['name'],
                'password' => $credentials['password'],
                'email_verified_at' => now(),
            ],
        );

        $this->command?->info('Administrator account provisioned. Credentials were not printed.');
    }
}
