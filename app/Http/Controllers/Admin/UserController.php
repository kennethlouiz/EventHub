<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * List platform students.
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->toString();

        $students = Student::query()
            ->when($search !== '', fn ($query) => $query->where(function ($inner) use ($search) {
                $inner->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('student_number', 'like', "%{$search}%")
                    ->orWhere('department', 'like', "%{$search}%")
                    ->orWhere('course', 'like', "%{$search}%");
            }))
            ->orderBy('name')
            ->get()
            ->map(fn (Student $student) => [
                'id' => $student->id,
                'type' => 'student',
                'name' => $student->name,
                'email' => $student->email,
                'role' => 'Student',
                'department' => $student->department,
                'avatar' => $student->avatar,
                'year_level' => $student->year_level,
                'course' => $student->course,
                'section' => $student->section,
                'student_number' => $student->student_number,
                'profile_completed_at' => $student->profile_completed_at,
            ]);

        return Inertia::render('admin/users', [
            'users' => $students,
            'stats' => [
                'total' => Student::count(),
                'students' => Student::count(),
                'complete_profiles' => Student::whereNotNull('profile_completed_at')->count(),
                'departments' => Student::whereNotNull('department')->where('department', '!=', '')->distinct()->count('department'),
            ],
            'filters' => ['search' => $search],
        ]);
    }

    /**
     * Delete a student account.
     */
    public function destroy(string $type, int $id): RedirectResponse
    {
        $student = Student::find($id);

        if ($student === null) {
            return back()->with('toast_error', 'User not found.');
        }

        $student->delete();

        return back()->with('toast_success', 'User account removed.');
    }
}
