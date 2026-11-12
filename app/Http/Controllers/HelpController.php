<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Support\HelpFaqs;
use App\Support\OrganizationContext;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class HelpController extends Controller
{
    /**
     * Show the role-specific help FAQ.
     */
    public function index(Request $request, OrganizationContext $context): Response
    {
        $role = $this->resolveRole();
        $workspace = $role === 'student' ? $context->inertiaWorkspace() : null;
        $availableAudiences = $workspace !== null ? ['student', 'officer'] : [$role];
        $requestedAudience = $request->query('audience');
        $audience = is_string($requestedAudience) && in_array($requestedAudience, $availableAudiences, true)
            ? $requestedAudience
            : $role;

        return Inertia::render('help', [
            'role' => $role,
            'audience' => $audience,
            'available_audiences' => $availableAudiences,
            'workspace' => $workspace,
            ...HelpFaqs::forAudience($audience, $workspace['duties'] ?? []),
            'support_email' => PlatformSetting::current()->support_email,
        ]);
    }

    /**
     * Detect the active guard, matching shared Inertia auth resolution.
     */
    private function resolveRole(): string
    {
        foreach (['admin', 'organization', 'student'] as $guard) {
            if (Auth::guard($guard)->check()) {
                return $guard;
            }
        }

        return 'student';
    }
}
