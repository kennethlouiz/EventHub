<?php

namespace App\Http\Middleware;

use App\Models\Admin;
use App\Models\PlatformSetting;
use App\Models\Student;
use App\Support\AcademicCatalog;
use App\Support\AdminAttention;
use App\Support\EventCollaboration;
use App\Support\OfficerDuties;
use App\Support\OrganizationContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Middleware;

/**
 * Supply the shared client contract for identity, workspace navigation, catalog,
 * notifications, realtime configuration, flash messages, and inactivity timers.
 */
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
     * Define shared props, resolving query-heavy values lazily when Inertia requests them.
     *
     * Admin attention is deferred; notification lists contain the latest twenty
     * records while unread_count counts all unread records. Reading flash props
     * consumes toast_* session values. Workspace metadata may clear stale selection.
     * Client duty options guide navigation and do not replace server authorization.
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
            'academicCatalog' => fn (): array => app(AcademicCatalog::class)->snapshot(),
            'privacy' => $request->routeIs('home', 'login', 'register', 'privacy-policy')
                ? fn (): array => [
                    'supportEmail' => PlatformSetting::query()->value('support_email') ?: 'support@cspc.edu.ph',
                ]
                : null,
            'realtime' => [
                ...config('realtime'),
                'authEndpoint' => '/broadcasting/auth',
            ],
            'auth' => [
                'user' => $user,
                'officer_organizations' => fn () => $this->officerOrganizations($user),
                'workspace' => fn () => app(OrganizationContext::class)->inertiaWorkspace(),
                'duty_options' => OfficerDuties::options(),
                'tab_duties' => OfficerDuties::TAB_DUTIES,
                'collaborator_duty_options' => EventCollaboration::options(),
            ],
            'studentNotifications' => fn () => $user instanceof Student
                ? [
                    'unread_count' => $user->unreadNotifications()->count(),
                    'data' => $user->notifications()->latest()->limit(20)->get()->map(fn ($notification) => [
                        'id' => $notification->id,
                        'read_at' => $notification->read_at,
                        ...$notification->data,
                        'created_at' => $notification->created_at,
                    ])->values()->all(),
                ]
                : null,
            'flash' => fn () => [
                'success' => $request->session()->pull('toast_success') ?? $request->session()->get('success'),
                'error' => $request->session()->pull('toast_error') ?? $request->session()->get('error'),
                'info' => $request->session()->pull('toast_info') ?? $request->session()->get('info'),
                'warning' => $request->session()->pull('toast_warning') ?? $request->session()->get('warning'),
            ],
            'adminAttention' => $user instanceof Admin
                ? Inertia::defer(fn (): array => app(AdminAttention::class)->counts())
                : null,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
            'inactivityTimeoutMinutes' => (float) $this->inactivityTimeoutMinutes(),
            'inactivityWarningSeconds' => (int) config('inactivity.warning_seconds', 30),
            'inactivityWarningMinutes' => (float) config('inactivity.warning_minutes', 0.5),
        ];
    }

    /**
     * Client inactivity threshold in minutes, selected in admin/organization/student order.
     * This value configures the frontend timer rather than enforcing server session expiry.
     */
    private function inactivityTimeoutMinutes(): float
    {
        if (Auth::guard('admin')->check()) {
            return (float) config('inactivity.timeout_minutes_admin', 30);
        }

        if (Auth::guard('organization')->check()) {
            return (float) config('inactivity.timeout_minutes_organization', 30);
        }

        return (float) config('inactivity.timeout_minutes', 1);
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
     * List current student officer memberships for workspace selection, sorted by name.
     * Membership display does not itself authorize a later organization request.
     *
     * @return list<array{id: int, name: string, acronym: string|null, position: string, duties: list<string>, logo: string|null}>
     */
    private function officerOrganizations(mixed $user): array
    {
        if (! $user instanceof Student) {
            return [];
        }

        return $user->officerMemberships()
            ->whereHas('organization')
            ->with('organization')
            ->get()
            ->filter(fn ($membership) => $membership->organization !== null)
            ->sortBy(fn ($membership) => $membership->organization->name)
            ->values()
            ->map(fn ($membership) => [
                'id' => $membership->organization->id,
                'name' => $membership->organization->name,
                'acronym' => $membership->organization->acronym,
                'position' => $membership->position,
                'duties' => OfficerDuties::sanitize($membership->duties),
                'logo' => $membership->organization->logo ?? $membership->organization->avatar,
            ])
            ->all();
    }
}
