<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Organization;
use App\Models\Student;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * List platform users (students and organizations).
     */
    public function index(Request $request): Response
    {
        $search = $request->string('search')->toString();

        $students = Student::query()
            ->when($search !== '', fn ($query) => $query->where(function ($inner) use ($search) {
                $inner->where('name', 'like', "%{$search}%")->orWhere('email', 'like', "%{$search}%");
            }))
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
            ]);

        $organizations = Organization::query()
            ->when($search !== '', fn ($query) => $query->where(function ($inner) use ($search) {
                $inner->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            }))
            ->get()
            ->map(fn (Organization $organization) => [
                'id' => $organization->id,
                'type' => 'organization',
                'name' => $organization->name,
                'email' => $organization->email,
                'role' => 'Organizer',
                'department' => $organization->department,
                'avatar' => $organization->logo,
                'status' => $organization->status,
                'acronym' => $organization->acronym,
                'description' => $organization->description,
            ]);

        $users = $students->concat($organizations)->sortBy('name')->values();

        return Inertia::render('admin/users', [
            'users' => $users,
            'stats' => [
                'total' => Student::count() + Organization::count(),
                'students' => Student::count(),
                'organizers' => Organization::count(),
            ],
            'filters' => ['search' => $search],
        ]);
    }

    /**
     * Delete a student or organization account.
     */
    public function destroy(string $type, int $id): RedirectResponse
    {
        $model = $this->resolveModel($type, $id);

        if ($model === null) {
            return back()->with('toast_error', 'User not found.');
        }

        $model->delete();

        return back()->with('toast_success', 'User account removed.');
    }

    /**
     * Resolve the model by type and ID.
     */
    private function resolveModel(string $type, int $id): Student|Organization|null
    {
        return match ($type) {
            'student' => Student::find($id),
            'organization' => Organization::find($id),
            default => null,
        };
    }
}
