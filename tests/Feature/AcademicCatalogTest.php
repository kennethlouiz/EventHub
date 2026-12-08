<?php

use App\Http\Requests\Organization\StoreEventRequest;
use App\Http\Requests\Organization\UpdateEventRequest;
use App\Models\AcademicProgram;
use App\Models\Admin;
use App\Models\College;
use App\Models\CompetitionTeam;
use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationUpdateRequest;
use App\Models\Student;
use App\Models\SwissPlayer;
use App\Support\AcademicCatalog;
use App\Support\CourseCatalog;
use App\Support\Departments;
use Database\Seeders\CollegeSeeder;
use Illuminate\Http\Request;
use Illuminate\Routing\Route;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Inertia\Testing\AssertableInertia as Assert;

test('initial catalog installs existing colleges programs and shared offerings', function () {
    expect(College::count())->toBe(7)
        ->and(AcademicProgram::count())->toBe(30)
        ->and(AcademicProgram::where('code', 'BSOA')->first()->colleges()->count())->toBe(2)
        ->and(Departments::resolveCode('College of Tourism, Hospitality and Business Managament (CTHBM)'))->toBe('CTHBM')
        ->and(CourseCatalog::resolveCode('civil engineering student'))->toBe('BSCE');
});

test('only admins can manage the academic catalog', function (string $role) {
    $user = $role === 'student' ? Student::factory()->create() : Organization::factory()->create();
    $college = College::first();
    $program = AcademicProgram::first();

    $this->actingAs($user, $role)->get(route('admin.academic-catalog'))->assertForbidden();
    $this->post(route('admin.colleges.store'), [])->assertForbidden();
    $this->patch(route('admin.colleges.update', $college), [])->assertForbidden();
    $this->post(route('admin.programs.store'), [])->assertForbidden();
    $this->patch(route('admin.programs.update', $program), [])->assertForbidden();
    $this->delete(route('admin.colleges.destroy', $college))->assertForbidden();
    $this->delete(route('admin.programs.destroy', $program))->assertForbidden();
})->with(['student', 'organization']);

test('guests cannot access the catalog editor', function () {
    $this->get(route('admin.academic-catalog'))->assertRedirect(route('login'));
    $this->post(route('admin.colleges.store'), [])->assertRedirect(route('login'));
    $this->delete(route('admin.colleges.destroy', College::first()))->assertRedirect(route('login'));
    $this->delete(route('admin.programs.destroy', AcademicProgram::first()))->assertRedirect(route('login'));
});

test('admins see shared catalog data and can add and edit colleges', function () {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->get(route('admin.academic-catalog'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page->component('admin/academic-catalog')->has('academicCatalog.colleges', 7)->has('academicCatalog.programs', 30));

    $this->post(route('admin.colleges.store'), ['code' => 'CNEW', 'name' => 'New College', 'is_active' => true])
        ->assertSessionHasNoErrors()->assertRedirect(route('admin.academic-catalog'));

    $college = College::where('code', 'CNEW')->firstOrFail();
    $this->patch(route('admin.colleges.update', $college), ['name' => 'Renamed College', 'is_active' => true])
        ->assertSessionHasNoErrors();

    expect(Departments::label('CNEW'))->toBe('Renamed College')
        ->and(Departments::resolveCode('New College'))->toBe('CNEW')
        ->and(Departments::resolveCode('New College (CNEW)'))->toBe('CNEW');

    $this->post(route('admin.colleges.store'), ['code' => 'OTHER', 'name' => 'new college', 'is_active' => true])
        ->assertSessionHasErrors('name');
    $this->patch(route('admin.colleges.update', $college), ['code' => 'CHANGED', 'name' => 'Renamed College', 'is_active' => true])
        ->assertSessionHasErrors('code');
    expect($college->fresh()->code)->toBe('CNEW');
});

test('admins maintain program offerings year levels sections and fixed codes', function () {
    $collegeIds = College::whereIn('code', ['CCS', 'BUHI'])->pluck('id')->all();
    $this->actingAs(Admin::factory()->create(), 'admin');
    $payload = ['code' => 'BSNew', 'name' => 'New Academic Program', 'is_active' => true, 'college_ids' => $collegeIds, 'year_levels' => ['1st', '6th'], 'sections' => ['X', 'Y']];

    $this->post(route('admin.programs.store'), $payload)->assertSessionHasNoErrors();
    $program = AcademicProgram::where('code', 'BSNew')->firstOrFail();
    expect($program->colleges()->count())->toBe(2)
        ->and(CourseCatalog::programCodesForDepartmentCode('CCS'))->toContain('BSNew')
        ->and(CourseCatalog::programCodesForDepartmentCode('BUHI'))->toContain('BSNew');

    $this->post(route('admin.programs.store'), [...$payload, 'code' => 'bsnew', 'name' => 'Another Program'])->assertSessionHasErrors('code');
    $this->patch(route('admin.programs.update', $program), [...$payload, 'code' => 'CHANGED'])->assertSessionHasErrors('code');

    $this->patch(route('admin.programs.update', $program), [...$payload, 'name' => 'Renamed Academic Program', 'college_ids' => [$collegeIds[0]]])
        ->assertSessionHasNoErrors();
    expect(CourseCatalog::resolveCode('New Academic Program'))->toBe('BSNew')
        ->and($program->fresh()->colleges()->count())->toBe(2)
        ->and($program->fresh()->colleges()->wherePivot('is_active', true)->count())->toBe(1);

    $this->post(route('admin.programs.store'), [...$payload, 'code' => 'OTHER', 'name' => 'new academic program'])->assertSessionHasErrors('name');
    $this->patch(route('admin.programs.update', $program), [...$payload, 'year_levels' => ['11th'], 'sections' => ['A', 'a']])
        ->assertSessionHasErrors(['year_levels.0', 'sections.1']);
});

test('new programs immediately work in profile completion and server validation', function () {
    $college = College::factory()->create(['code' => 'CNEW', 'name' => 'New College']);
    $program = AcademicProgram::factory()->create(['code' => 'BSNew', 'name' => 'New Academic Program', 'year_levels' => ['6th'], 'sections' => ['X']]);
    app(AcademicCatalog::class)->saveOfferings($program, [$college->id]);
    $student = Student::factory()->incompleteProfile()->create();

    $this->actingAs($student, 'student')->get(route('student.profile.complete'))->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('academicCatalog.colleges', fn ($items) => collect($items)->contains('code', 'CNEW')));

    $payload = ['student_number' => '2026-1000', 'department' => 'CNEW', 'course' => 'BSNew', 'year_level' => '6th', 'section' => 'X'];
    $this->post(route('student.profile.complete.store'), [...$payload, 'section' => 'A'])->assertSessionHasErrors('section');
    $this->post(route('student.profile.complete.store'), [...$payload, 'year_level' => '1st'])->assertSessionHasErrors('year_level');
    $this->post(route('student.profile.complete.store'), $payload)->assertSessionHasNoErrors()->assertRedirect(route('student.dashboard'));

    expect($student->fresh()->department)->toBe('CNEW')
        ->and($student->fresh()->course)->toBe('BSNew')
        ->and($student->fresh()->year_level)->toBe('6th');

    $event = Event::factory()->create(['allowed_departments' => ['CNEW'], 'allowed_programs' => ['BSNew'], 'fee' => 100, 'fee_exempted_departments' => ['CNEW'], 'fee_exempted_programs' => ['BSNew']]);
    expect($event->allowsStudent($student->fresh()))->toBeTrue()
        ->and($event->isStudentFeeExempt($student->fresh()))->toBeTrue()
        ->and(array_column(Departments::optionsForEvent(), 'code'))->toContain('CNEW');
});

test('inactive entries preserve saved profile choices but reject new selections', function () {
    $college = College::where('code', 'CCS')->firstOrFail();
    $program = AcademicProgram::where('code', 'BSIT')->firstOrFail();
    $student = Student::factory()->incompleteProfile()->create(['department' => 'College of Computer Studies (CCS)', 'course' => 'Bachelor of Science in Information Technology', 'year_level' => '7th', 'section' => 'Legacy Section']);
    $newStudent = Student::factory()->incompleteProfile()->create(['department' => null, 'course' => null]);

    $college->update(['name' => 'Renamed Computing College', 'is_active' => false]);
    $program->update(['name' => 'Renamed IT Program', 'is_active' => false]);

    $payload = ['student_number' => '2026-1000', 'department' => 'CCS', 'course' => 'BSIT', 'year_level' => '7th', 'section' => 'Legacy Section'];
    $this->actingAs($student, 'student')->post(route('student.profile.complete.store'), $payload)->assertSessionHasNoErrors();
    $this->actingAs($newStudent, 'student')->post(route('student.profile.complete.store'), $payload)->assertSessionHasErrors(['department', 'course']);

    expect(Departments::resolveCode('College of Computer Studies (CCS)'))->toBe('CCS')
        ->and(CourseCatalog::resolveCode('Bachelor of Science in Information Technology'))->toBe('BSIT');
});

test('deactivating an offering preserves existing eligibility and fee exemptions', function () {
    $program = AcademicProgram::where('code', 'BSIT')->firstOrFail();
    $college = College::where('code', 'CCS')->firstOrFail();
    $student = Student::factory()->create(['department' => 'College of Computer Studies (CCS)', 'course' => 'Bachelor of Science in Information Technology']);
    $organization = Organization::factory()->create(['department' => 'CCS']);
    $event = Event::factory()->create(['allowed_departments' => ['CCS'], 'allowed_programs' => ['BSIT'], 'fee' => 100, 'fee_exempted_departments' => ['CCS'], 'fee_exempted_programs' => ['BSIT']]);

    app(AcademicCatalog::class)->saveOfferings($program, [College::where('code', 'BUHI')->value('id')]);
    $college->update(['name' => 'Renamed College', 'is_active' => false]);
    $program->update(['name' => 'Renamed Program', 'is_active' => false]);

    expect($event->allowsStudent($student))->toBeTrue()
        ->and($event->isStudentFeeExempt($student))->toBeTrue()
        ->and($organization->departmentStudentsQuery()->whereKey($student->id)->exists())->toBeTrue()
        ->and(CourseCatalog::programCodesForDepartmentCode('CCS'))->toContain('BSIT')
        ->and(app(AcademicCatalog::class)->programs('CCS', true))->toBe([]);
});

test('event forms and validation allow saved inactive restrictions and reject newly selected inactive entries', function () {
    $college = College::where('code', 'CCS')->firstOrFail();
    $program = AcademicProgram::where('code', 'BSIT')->firstOrFail();
    $event = Event::factory()->create(['allowed_departments' => ['CCS'], 'allowed_programs' => ['BSIT']]);
    $college->update(['is_active' => false]);
    $program->update(['is_active' => false]);

    expect(array_column(Departments::optionsForEvent(), 'code'))->not->toContain('CCS')
        ->and(array_column(Departments::optionsForEvent($event), 'code'))->toContain('CCS');

    $this->actingAs($event->organization, 'organization');

    foreach ([new StoreEventRequest, new UpdateEventRequest] as $request) {
        $request->setContainer(app());
        $request->setRouteResolver(fn () => tap(new Route('PATCH', 'events/{event}', fn () => null), function ($route) use ($event): void {
            $route->bind(Request::create('events/'.$event->id, 'PATCH'));
            $route->setParameter('event', $event);
        }));
        $request->setUserResolver(fn () => $event->organization);
        $rules = $request->rules();
        $validator = Validator::make(['allowed_departments' => ['CCS'], 'allowed_programs' => ['BSIT']], [
            'allowed_departments.*' => $rules['allowed_departments.*'],
            'allowed_programs.*' => $rules['allowed_programs.*'],
        ]);
        expect($validator->passes())->toBeTrue();
    }

    $request = Request::create('/');
    expect(app(AcademicCatalog::class)->eventCodes($request, 'allowed_departments'))->not->toContain('CCS')
        ->and(app(AcademicCatalog::class)->eventCodes($request, 'allowed_programs', true))->not->toContain('BSIT');
});

test('catalog can reactivate records without duplicating or resetting administrator edits', function () {
    $college = College::where('code', 'CCS')->firstOrFail();
    $this->actingAs(Admin::factory()->create(), 'admin');
    $this->patch(route('admin.colleges.update', $college), ['name' => 'Updated College', 'is_active' => false])->assertSessionHasNoErrors();
    $this->patch(route('admin.colleges.update', $college), ['name' => 'Updated College', 'is_active' => true])->assertSessionHasNoErrors();

    $this->seed(CollegeSeeder::class);
    expect(College::count())->toBe(7)
        ->and($college->fresh()->name)->toBe('Updated College')
        ->and(Departments::codes(true))->toContain('CCS');
});

test('a college retired during organization email verification cannot be used for a new account', function () {
    College::where('code', 'CCS')->firstOrFail()->update(['is_active' => false]);

    $this->withSession(['pending_org_registration' => [
        'email' => 'neworganization@example.com',
        'affiliation_type' => Organization::AFFILIATION_COLLEGE,
        'department' => 'CCS',
        'expires_at' => now()->addMinutes(10)->timestamp,
        'otp' => Hash::make('123456'),
    ]])->post(route('register.organization.verify-otp'), [
        'email' => 'neworganization@example.com',
        'code' => '123456',
    ])->assertRedirect(route('register'))->assertSessionHasErrors('department');

    expect(Organization::where('email', 'neworganization@example.com')->exists())->toBeFalse();
});

test('organization completion preserves a retired college stored under a historical name', function () {
    $organization = Organization::factory()->incompleteProfile()->create(['department' => 'College of Computer Studies (CCS)']);
    College::where('code', 'CCS')->firstOrFail()->update(['name' => 'Renamed Computing College', 'is_active' => false]);

    $this->actingAs($organization, 'organization')->post(route('organization.profile.complete.store'), [
        'name' => $organization->name,
        'acronym' => 'ORG',
        'affiliation_type' => Organization::AFFILIATION_COLLEGE,
        'department' => 'College of Computer Studies (CCS)',
    ])->assertSessionHasNoErrors()->assertRedirect(route('organization.dashboard'));

    expect($organization->fresh()->department)->toBe('CCS');
});

test('admins delete unused colleges while preserving shared and unassigned programs', function () {
    $college = College::factory()->create();
    $otherCollege = College::factory()->create();
    $shared = AcademicProgram::factory()->create();
    $unassigned = AcademicProgram::factory()->create();
    $catalog = app(AcademicCatalog::class);
    $catalog->saveOfferings($shared, [$college->id, $otherCollege->id]);
    $catalog->saveOfferings($unassigned, [$college->id]);
    $catalog->snapshot();

    $this->actingAs(Admin::factory()->create(), 'admin')
        ->delete(route('admin.colleges.destroy', $college))
        ->assertSessionHasNoErrors()
        ->assertSessionHas('toast_success', 'College deleted.')
        ->assertRedirect(route('admin.academic-catalog'));

    $this->assertModelMissing($college);
    $this->assertModelExists($shared);
    $this->assertModelExists($unassigned);
    expect($shared->colleges()->pluck('colleges.id')->all())->toBe([$otherCollege->id])
        ->and($unassigned->colleges()->count())->toBe(0)
        ->and($catalog->college($college->code))->toBeNull();

    $this->get(route('admin.academic-catalog'))->assertInertia(fn (Assert $page) => $page
        ->where('academicCatalog.colleges', fn ($items) => ! collect($items)->contains('id', $college->id))
        ->where('academicCatalog.programs', fn ($items) => collect($items)->contains('id', $unassigned->id)));
});

test('admins delete an unused program from all colleges including inactive offerings', function () {
    $program = AcademicProgram::factory()->create();
    $colleges = College::factory()->count(2)->create();
    $catalog = app(AcademicCatalog::class);
    $catalog->saveOfferings($program, $colleges->modelKeys());
    $catalog->saveOfferings($program, [$colleges[0]->id]);
    $catalog->snapshot();

    $this->actingAs(Admin::factory()->create(), 'admin')
        ->delete(route('admin.programs.destroy', $program))
        ->assertSessionHasNoErrors()
        ->assertSessionHas('toast_success', 'Academic program deleted.')
        ->assertRedirect(route('admin.academic-catalog'));

    $this->assertModelMissing($program);
    foreach ($colleges as $college) {
        $this->assertModelExists($college);
        expect($college->programs()->count())->toBe(0);
    }
    expect($catalog->program($program->code))->toBeNull();
});

test('colleges referenced by saved records cannot be deleted', function (string $source, string $identity) {
    $college = College::factory()->create(['aliases' => ['Historical Faculty']]);
    $program = AcademicProgram::factory()->create();
    app(AcademicCatalog::class)->saveOfferings($program, [$college->id]);
    $value = match ($identity) {
        'code' => strtolower($college->code),
        'name' => $college->name,
        'alias' => 'Historical Faculty',
        'label' => 'Previous Faculty ('.$college->code.')',
    };

    match ($source) {
        'student' => Student::factory()->create(['department' => $value]),
        'organization' => Organization::factory()->create(['department' => $value]),
        'request' => OrganizationUpdateRequest::factory()->create(['department' => $value]),
        'request history' => OrganizationUpdateRequest::factory()->approved()->create(['old_department' => $value]),
        'team' => CompetitionTeam::create(['event_id' => Event::factory()->create()->id, 'name' => 'Team', 'department' => $value]),
        'cultural entry' => CulturalEntry::create(['cultural_event_id' => CulturalEvent::factory()->create()->id, 'contestant_name' => 'Participant', 'department' => $value]),
        'swiss player' => SwissPlayer::factory()->create(['department' => $value]),
        'allowed departments' => Event::factory()->create(['allowed_departments' => [$value]]),
        'fee exempted departments' => Event::factory()->create(['fee_exempted_departments' => [$value]]),
    };

    $this->actingAs(Admin::factory()->create(), 'admin')
        ->from(route('admin.academic-catalog'))
        ->delete(route('admin.colleges.destroy', $college))
        ->assertSessionHasErrors('deletion')
        ->assertRedirect(route('admin.academic-catalog'));

    $this->assertModelExists($college);
    expect($program->colleges()->whereKey($college->id)->exists())->toBeTrue();
})->with(['student', 'organization', 'request', 'request history', 'team', 'cultural entry', 'swiss player', 'allowed departments', 'fee exempted departments'])
    ->with(['code', 'name', 'alias', 'label']);

test('programs referenced by students or event rules cannot be deleted', function (string $source, string $identity) {
    $program = AcademicProgram::factory()->create(['aliases' => ['Historical Program']]);
    $college = College::factory()->create();
    app(AcademicCatalog::class)->saveOfferings($program, [$college->id]);
    $value = match ($identity) {
        'code' => strtolower($program->code),
        'name' => $program->name,
        'alias' => 'Historical Program',
    };

    if ($source === 'student') {
        Student::factory()->create(['course' => $value]);
    } else {
        Event::factory()->create([$source => [$value]]);
    }

    $this->actingAs(Admin::factory()->create(), 'admin')
        ->from(route('admin.academic-catalog'))
        ->delete(route('admin.programs.destroy', $program))
        ->assertSessionHasErrors('deletion');

    $this->assertModelExists($program);
    expect($program->colleges()->whereKey($college->id)->exists())->toBeTrue();
})->with(['student', 'allowed_programs', 'fee_exempted_programs'])->with(['code', 'name', 'alias']);

test('admins receive not found when deleting a missing catalog entry', function (string $route) {
    $this->actingAs(Admin::factory()->create(), 'admin')
        ->delete(route($route, 999999))->assertNotFound();
})->with(['admin.colleges.destroy', 'admin.programs.destroy']);
