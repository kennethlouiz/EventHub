<?php

namespace App\Http\Middleware;

use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $this->resolveAuthenticatedUser();

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
                'officer_organizations' => fn () => $this->officerOrganizations($user),
            ],
            'flash' => fn () => [
                'success' => $request->session()->pull('toast_success') ?? $request->session()->get('success'),
                'error' => $request->session()->pull('toast_error') ?? $request->session()->get('error'),
                'info' => $request->session()->pull('toast_info') ?? $request->session()->get('info'),
                'warning' => $request->session()->pull('toast_warning') ?? $request->session()->get('warning'),
            ],
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'inactivityTimeoutMinutes' => config('inactivity.timeout_minutes'),
        ];
    }

    /**
     * Resolve the authenticated user across all guards.
     * Returns the first authenticated user found (admin > organization > student).
     */
    private function resolveAuthenticatedUser(): mixed
    {
        foreach (['admin', 'organization', 'student'] as $guard) {
            if (Auth::guard($guard)->check()) {
                return Auth::guard($guard)->user();
            }
        }

        return null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function officerOrganizations(mixed $user): array
    {
        if (! $user instanceof Student) {
            return [];
        }

        return $user->organizationsAsOfficer()
            ->orderBy('name')
            ->get()
            ->map(fn ($organization) => [
                'id' => $organization->id,
                'name' => $organization->name,
                'acronym' => $organization->acronym,
                'position' => $organization->pivot->position,
                'logo' => $organization->logo ?? $organization->avatar,
            ])
            ->values()
            ->all();
    }
}
