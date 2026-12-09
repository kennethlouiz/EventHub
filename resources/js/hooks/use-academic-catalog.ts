import { usePage } from '@inertiajs/react';
import {
    getDepartmentColors,
    getDepartmentHexColor as departmentHexColor,
} from '@/config/department-colors';
import { resolveCollege, resolveProgram } from '@/lib/academic-catalog';
import type { AcademicCatalog } from '@/types/academic-catalog';

export function useAcademicCatalog(): AcademicCatalog {
    return usePage<{ academicCatalog: AcademicCatalog }>().props
        .academicCatalog;
}

/**
 * Resolve shared server catalog labels/colors while retaining unknown historical strings.
 *
 * These presentation helpers do not fetch or mutate catalog entries.
 */
export function useDepartmentCatalog() {
    const catalog = useAcademicCatalog();
    const getDepartmentLabel = (value?: string | null): string =>
        resolveCollege(catalog, value)?.name ?? value ?? 'No Department';

    return {
        getDepartmentLabel,
        getDepartmentCode: (value: string): string =>
            resolveCollege(catalog, value)?.code ?? value,
        getProgramLabel: (value?: string | null): string =>
            resolveProgram(catalog, value)?.name ?? value ?? '',
        getDepartmentHexColor: (value?: string | null): string =>
            departmentHexColor(resolveCollege(catalog, value)?.code ?? value),
        getOrganizationAffiliationLabel: (
            type?: string | null,
            department?: string | null,
        ): string =>
            type === 'institutional'
                ? 'Institutional Organization'
                : getDepartmentLabel(department),
        getAllDepartments: (
            includeInactive = false,
            current?: string | null,
        ) => {
            const existing = resolveCollege(catalog, current);
            return catalog.colleges
                .filter(
                    (college) =>
                        includeInactive ||
                        college.is_active ||
                        college.id === existing?.id,
                )
                .map((college) => ({
                    code: college.code,
                    label: college.name,
                    hex: departmentHexColor(college.code),
                    colors: getDepartmentColors(college.code),
                }));
        },
    };
}
