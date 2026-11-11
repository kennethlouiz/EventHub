<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Requests\Student\CompleteProfileRequest;
use App\Models\Student;
use App\Support\CourseCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProfileCompletionController extends Controller
{
    /**
     * Show the student profile completion form.
     */
    public function show(Request $request): Response
    {
        $student = $request->user('student');

        return Inertia::render('student/complete-profile', [
            'student' => [
                'name' => $student->name,
                'email' => $student->email,
                'avatar' => $student->avatar,
                'avatar_type' => $student->avatar_type,
                'student_number' => $student->student_number,
                'department' => $student->department,
                'course' => $student->course,
                'year_level' => $student->year_level,
                'section' => $student->section,
            ],
            'departments' => CompleteProfileRequest::DEPARTMENTS,
            'yearLevels' => CompleteProfileRequest::YEAR_LEVELS,
            'programsByDepartment' => CourseCatalog::byDepartment(),
        ]);
    }

    /**
     * Persist the student profile and mark it complete.
     */
    public function store(CompleteProfileRequest $request): RedirectResponse
    {
        /** @var Student $student */
        $student = $request->user('student');

        $student->update([
            ...$request->validated(),
            'profile_completed_at' => now(),
        ]);

        return redirect()->intended(route('student.dashboard'))
            ->with('toast_success', 'Welcome! Your profile is all set.');
    }
}
