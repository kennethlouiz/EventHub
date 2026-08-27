<?php

namespace App\Http\Resources;

use App\Models\Student;
use App\Support\CourseCatalog;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin Student
 */
class StudentResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $course = CourseCatalog::resolve($this->course);

        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'avatar' => $this->avatar,
            'department' => $this->department,
            'student_number' => $this->student_number,
            'course' => $this->course,
            'course_code' => $course['code'] ?? null,
            'course_name' => $course['name'] ?? null,
            'course_search' => $course['search'] ?? null,
            'year_level' => $this->year_level,
            'section' => $this->section,
        ];
    }
}
