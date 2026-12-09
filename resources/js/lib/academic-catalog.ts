import type {
    AcademicCatalog,
    AcademicProgram,
    College,
} from '../types/academic-catalog';

export function resolveCollege(
    catalog: AcademicCatalog,
    value?: string | null,
): College | undefined {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return undefined;
    return catalog.colleges.find(
        (college) =>
            [
                college.code,
                college.name,
                college.name + ' (' + college.code + ')',
                ...college.aliases,
            ].some((candidate) => candidate.toLowerCase() === normalized) ||
            normalized.match(/\(([^)]+)\)$/)?.[1] ===
                college.code.toLowerCase(),
    );
}

export function resolveProgram(
    catalog: AcademicCatalog,
    value?: string | null,
): AcademicProgram | undefined {
    const normalized = value?.trim().toLowerCase();
    if (!normalized) return undefined;
    return catalog.programs.find((program) =>
        [program.code, program.name, ...program.aliases].some(
            (candidate) => candidate.toLowerCase() === normalized,
        ),
    );
}

/**
 * Offer active college/program offerings while preserving the existing historical choice.
 *
 * A deactivated saved program remains selectable only for the unchanged college;
 * the server catalog still validates submitted academic data.
 */
export function selectablePrograms(
    catalog: AcademicCatalog,
    collegeCode: string,
    currentCollege?: string | null,
    currentProgram?: string | null,
): AcademicProgram[] {
    const college = resolveCollege(catalog, collegeCode);
    if (!college) return [];
    const existingCollege = resolveCollege(catalog, currentCollege);
    const existingProgram = resolveProgram(catalog, currentProgram);
    return catalog.programs.filter(
        (program) =>
            (college.is_active &&
                program.is_active &&
                program.colleges.some(
                    (offering) =>
                        offering.id === college.id && offering.is_active,
                )) ||
            (college.id === existingCollege?.id &&
                program.id === existingProgram?.id),
    );
}

export function groupProgramsByCollege(
    catalog: AcademicCatalog,
    search: string,
    status: 'all' | 'active' | 'inactive',
    collegeId?: number,
): { college: College | null; programs: AcademicProgram[] }[] {
    const query = search.trim().toLowerCase();
    const matchesQuery = (entry: College): boolean =>
        (entry.code + ' ' + entry.name).toLowerCase().includes(query);

    const groups: { college: College | null; programs: AcademicProgram[] }[] =
        catalog.colleges
            .filter(
                (college) =>
                    collegeId === undefined || college.id === collegeId,
            )
            .map((college) => ({
                college,
                programs: catalog.programs.filter(
                    (program) =>
                        program.colleges.some(
                            (offering) => offering.id === college.id,
                        ) &&
                        (status === 'all' ||
                            program.is_active === (status === 'active')) &&
                        (matchesQuery(program) || matchesQuery(college)),
                ),
            }))
            .filter(
                ({ programs }) =>
                    programs.length > 0 || (!query && status === 'all'),
            );

    if (collegeId === undefined) {
        const unassignedPrograms = catalog.programs.filter(
            (program) =>
                !program.colleges.some((offering) =>
                    catalog.colleges.some(
                        (college) => college.id === offering.id,
                    ),
                ) &&
                (status === 'all' ||
                    program.is_active === (status === 'active')) &&
                (!query || matchesQuery(program)),
        );
        if (unassignedPrograms.length > 0) {
            groups.push({ college: null, programs: unassignedPrograms });
        }
    }

    return groups;
}

export function preserveSelection(
    options: string[],
    current?: string | null,
): string[] {
    return current ? [...new Set([...options, current])] : options;
}

export function retainSelectedPrograms(
    selectedPrograms: string[],
    departments: { code: string; programs?: { code: string }[] }[],
    remainingDepartments: string[],
): string[] {
    const allowed = new Set(
        departments
            .filter((department) =>
                remainingDepartments.includes(department.code),
            )
            .flatMap(
                (department) =>
                    department.programs?.map((program) => program.code) ?? [],
            ),
    );
    return selectedPrograms.filter((program) => allowed.has(program));
}
