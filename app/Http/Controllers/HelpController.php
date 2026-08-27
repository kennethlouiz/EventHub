<?php

namespace App\Http\Controllers;

use App\Models\PlatformSetting;
use App\Support\HelpFaqs;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class HelpController extends Controller
{
    /**
     * Show the role-specific help FAQ.
     */
    public function index(): Response
    {
        $role = $this->resolveRole();

        return Inertia::render('help', [
            'role' => $role,
            'faqs' => HelpFaqs::forRole($role),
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
