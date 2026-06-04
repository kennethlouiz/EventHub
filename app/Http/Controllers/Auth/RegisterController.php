<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    /**
     * Show the registration page.
     *
     * Registration is handled exclusively through Google OAuth
     * (see {@see GoogleController}).
     */
    public function showRegistrationForm(): Response
    {
        return Inertia::render('auth/register');
    }
}
