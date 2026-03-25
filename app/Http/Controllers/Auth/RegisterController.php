<?php

namespace App\Http\Controllers\Auth;

use App\Concerns\PasswordValidationRules;
use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class RegisterController extends Controller
{
    use PasswordValidationRules;

    /**
     * Show the registration page.
     */
    public function showRegistrationForm(): Response
    {
        return Inertia::render('auth/register');
    }

    /**
     * Handle a registration request.
     */
    public function register(Request $request): RedirectResponse
    {
        $role = $request->input('role', 'student');

        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                $role === 'organization'
                    ? Rule::unique('organizations', 'email')
                    : Rule::unique('students', 'email'),
            ],
            'password' => $this->passwordRules(),
            'role' => ['required', 'string', 'in:student,organization'],
        ];

        // Add organization-specific validation
        if ($role === 'organization') {
            $rules['organization_name'] = ['required', 'string', 'max:255'];
            $rules['acronym'] = ['nullable', 'string', 'max:20'];
            $rules['department'] = ['nullable', 'string', 'max:50'];
        } else {
            $rules['department'] = ['nullable', 'string', 'max:50'];
            $rules['student_number'] = ['nullable', 'string', 'max:50'];
        }

        $validated = $request->validate($rules);

        if ($role === 'organization') {
            $user = Organization::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'organization_name' => $validated['organization_name'] ?? null,
                'acronym' => $validated['acronym'] ?? null,
                'department' => $validated['department'] ?? null,
                'status' => 'pending',
            ]);

            Auth::guard('organization')->login($user);
        } else {
            $user = Student::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => $validated['password'],
                'department' => $validated['department'] ?? null,
                'student_number' => $validated['student_number'] ?? null,
            ]);

            Auth::guard('student')->login($user);
        }

        $request->session()->regenerate();

        return redirect($role === 'organization'
            ? '/organization/dashboard'
            : '/student/dashboard'
        );
    }
}
