<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AcademicProgramRequest;
use App\Http\Requests\Admin\CollegeRequest;
use App\Models\AcademicProgram;
use App\Models\College;
use App\Support\AcademicCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Manage catalog choices behind administrator routes and validated requests.
 *
 * Deletion delegates historical-reference protection to AcademicCatalog rather
 * than assuming absence of FK references makes an entry safe to remove.
 */
class AcademicCatalogController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('admin/academic-catalog');
    }

    public function storeCollege(CollegeRequest $request): RedirectResponse
    {
        College::create($request->validated());

        return to_route('admin.academic-catalog')->with('toast_success', 'College added.');
    }

    public function destroyCollege(College $college, AcademicCatalog $catalog): RedirectResponse
    {
        $catalog->deleteCollege($college);

        return to_route('admin.academic-catalog')->with('toast_success', 'College deleted.');
    }

    public function destroyProgram(AcademicProgram $program, AcademicCatalog $catalog): RedirectResponse
    {
        $catalog->deleteProgram($program);

        return to_route('admin.academic-catalog')->with('toast_success', 'Academic program deleted.');
    }

    public function updateCollege(CollegeRequest $request, College $college): RedirectResponse
    {
        $college->update($request->safe()->except('code'));

        return to_route('admin.academic-catalog')->with('toast_success', 'College updated.');
    }

    public function storeProgram(AcademicProgramRequest $request, AcademicCatalog $catalog): RedirectResponse
    {
        DB::transaction(function () use ($request, $catalog): void {
            $program = AcademicProgram::create($request->safe()->except('college_ids'));
            $catalog->saveOfferings($program, $request->validated('college_ids'));
        });

        return to_route('admin.academic-catalog')->with('toast_success', 'Academic program added.');
    }

    public function updateProgram(AcademicProgramRequest $request, AcademicProgram $program, AcademicCatalog $catalog): RedirectResponse
    {
        DB::transaction(function () use ($request, $program, $catalog): void {
            $program->update($request->safe()->except(['code', 'college_ids']));
            $catalog->saveOfferings($program, $request->validated('college_ids'));
        });

        return to_route('admin.academic-catalog')->with('toast_success', 'Academic program updated.');
    }
}
