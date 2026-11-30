/**
 * Department color configuration for CSPC EventHub.
 *
 * Each department has its own accent color used in dashboard cards,
 * icons, and other role-specific UI elements. The colors apply to
 * both organizers and students based on their assigned department.
 */

export type DepartmentCode =
    | 'CEA'
    | 'CHS'
    | 'CCS'
    | 'CTHBM'
    | 'CTDE'
    | 'CAS'
    | 'BUHI';

export interface DepartmentColorSet {
    /** Light mode icon background class */
    iconBg: string;
    /** Light mode icon text/foreground class */
    iconText: string;
    /** Dark mode icon background class */
    darkIconBg: string;
    /** Dark mode icon text/foreground class */
    darkIconText: string;
    /** Combined className string for convenience */
    className: string;
}

export interface DepartmentInfo {
    code: DepartmentCode | 'default';
    label: string;
    colors: DepartmentColorSet;
    hex: string;
}

const makeDeptColors = (
    iconBg: string,
    iconText: string,
    darkIconBg: string,
    darkIconText: string,
): DepartmentColorSet => ({
    iconBg,
    iconText,
    darkIconBg,
    darkIconText,
    className: `${iconBg} ${iconText} ${darkIconBg} ${darkIconText}`,
});

/**
 * Official hex accent color for each department.
 */
export const DEPARTMENT_HEX_COLORS: Record<DepartmentCode, string> = {
    CEA: '#64748b',   // Slate Gray
    CHS: '#a855f7',   // Violet / Purple
    CCS: '#eab308',   // Yellow / Gold
    CTHBM: '#16a34a', // Emerald Green
    CTDE: '#2563eb',  // Royal Blue
    CAS: '#dc2626',   // Crimson Red
    BUHI: '#db2777',  // Pink
};

/**
 * Full department registry with labels and colors.
 */
export const departments: Record<string, DepartmentInfo> = {
    CEA: {
        code: 'CEA',
        label: 'College of Engineering and Architecture',
        hex: DEPARTMENT_HEX_COLORS.CEA,
        colors: makeDeptColors(
            'bg-gray-100',
            'text-gray-600',
            'dark:bg-gray-800/40',
            'dark:text-gray-300',
        ),
    },
    CHS: {
        code: 'CHS',
        label: 'College of Health Sciences',
        hex: DEPARTMENT_HEX_COLORS.CHS,
        colors: makeDeptColors(
            'bg-violet-100',
            'text-violet-600',
            'dark:bg-violet-900/30',
            'dark:text-violet-400',
        ),
    },
    CCS: {
        code: 'CCS',
        label: 'College of Computer Studies',
        hex: DEPARTMENT_HEX_COLORS.CCS,
        colors: makeDeptColors(
            'bg-yellow-100',
            'text-yellow-600',
            'dark:bg-yellow-900/30',
            'dark:text-yellow-400',
        ),
    },
    CTHBM: {
        code: 'CTHBM',
        label: 'College of Tourism, Hospitality and Business Management',
        hex: DEPARTMENT_HEX_COLORS.CTHBM,
        colors: makeDeptColors(
            'bg-green-100',
            'text-green-600',
            'dark:bg-green-900/30',
            'dark:text-green-400',
        ),
    },
    CTDE: {
        code: 'CTDE',
        label: 'College of Technological and Developmental Education',
        hex: DEPARTMENT_HEX_COLORS.CTDE,
        colors: makeDeptColors(
            'bg-blue-100',
            'text-blue-600',
            'dark:bg-blue-900/30',
            'dark:text-blue-400',
        ),
    },
    CAS: {
        code: 'CAS',
        label: 'College of Arts and Sciences',
        hex: DEPARTMENT_HEX_COLORS.CAS,
        colors: makeDeptColors(
            'bg-red-100',
            'text-red-600',
            'dark:bg-red-900/30',
            'dark:text-red-400',
        ),
    },
    BUHI: {
        code: 'BUHI',
        label: 'Buhi Campus',
        hex: DEPARTMENT_HEX_COLORS.BUHI,
        colors: makeDeptColors(
            'bg-pink-100',
            'text-pink-600',
            'dark:bg-pink-900/30',
            'dark:text-pink-400',
        ),
    },
};

/**
 * Default color set — CSPC navy blue brand color.
 * Used when department is null or not recognized.
 */
export const defaultDepartmentColors: DepartmentColorSet = makeDeptColors(
    'bg-blue-950/10',
    'text-blue-900',
    'dark:bg-blue-400/20',
    'dark:text-blue-300',
);

/**
 * Get the color classes for a given department code.
 * Returns CSPC navy blue when department is null or unrecognized.
 */
export function getDepartmentColors(deptCode: string | null | undefined): DepartmentColorSet {
    if (!deptCode) return defaultDepartmentColors;
    const upper = deptCode.toUpperCase();
    return departments[upper]?.colors ?? defaultDepartmentColors;
}

/**
 * Get the official hex color for a given department code.
 */
export function getDepartmentHexColor(deptCode: string | null | undefined): string {
    if (!deptCode) return '#3b82f6';

    const normalized = deptCode.trim().toUpperCase();
    const code = normalized.match(/\(([A-Z]+)\)$/)?.[1] ?? normalized;

    if (code in DEPARTMENT_HEX_COLORS) {
        return DEPARTMENT_HEX_COLORS[code as DepartmentCode];
    }

    return Object.values(departments).find((department) => department.label.toUpperCase() === normalized)?.hex ?? '#3b82f6';
}

/**
 * Get the display label for a department code.
 */
export function getDepartmentLabel(deptCode: string | null | undefined): string {
    if (!deptCode) return 'No Department';
    const upper = deptCode.toUpperCase();
    return departments[upper]?.label ?? deptCode;
}

export function getOrganizationAffiliationLabel(
    affiliationType?: string | null,
    department?: string | null,
): string {
    if (affiliationType === 'institutional') {
        return 'Institutional Organization';
    }

    return getDepartmentLabel(department);
}

/**
 * Get all department codes for use in dropdowns, etc.
 */
export function getAllDepartments(): DepartmentInfo[] {
    return Object.values(departments);
}
