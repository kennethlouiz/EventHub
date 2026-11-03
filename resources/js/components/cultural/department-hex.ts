import { DEPARTMENT_HEX_COLORS } from '@/config/department-colors';
import type { DepartmentCode } from '@/config/department-colors';

export function departmentHex(code: string | null | undefined): string {
    return DEPARTMENT_HEX_COLORS[(code ?? '') as DepartmentCode] ?? '#3b82f6';
}
