import {
    Award,
    BarChart3,
    Building,
    Building2,
    CalendarDays,
    CalendarHeart,
    CalendarPlus,
    ClipboardCheck,
    ClipboardList,
    LayoutGrid,
    QrCode,
    Receipt,
    Search,
    Settings,
    Trophy,
    UserCheck,
    UserCircle,
    GraduationCap,
} from 'lucide-react';
import { index as academicCatalogIndex } from '@/actions/App/Http/Controllers/Admin/AcademicCatalogController';
import type { NavItem, UserRole } from '@/types';

// ─── Admin Navigation ──────────────────────────────────────────
const adminNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard', icon: LayoutGrid },
    { title: 'Organizations', href: '/admin/organizations', icon: Building2 },
    { title: 'Students', href: '/admin/users', icon: GraduationCap },
    { title: 'Events', href: '/admin/events', icon: CalendarDays },
    { title: 'Reports', href: '/admin/reports', icon: BarChart3 },
    { title: 'Academic Catalog', href: academicCatalogIndex.url(), icon: GraduationCap },
    { title: 'Settings', href: '/admin/settings', icon: Settings },
];

// ─── Organization Navigation ───────────────────────────────────
const organizationNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/organization/dashboard', icon: LayoutGrid },
    {
        title: 'Events Management',
        href: '/organization/events',
        icon: CalendarPlus,
    },
    { title: 'Competition', href: '/organization/sports', icon: Trophy },
    {
        title: 'Participants',
        href: '/organization/participants',
        icon: UserCheck,
    },
    { title: 'QR Attendance', href: '/organization/attendance', icon: QrCode },
    { title: 'Certificates', href: '/organization/certificates', icon: Award },
    {
        title: 'Evaluations',
        href: '/organization/evaluations',
        icon: ClipboardCheck,
    },
    { title: 'Reports', href: '/organization/reports', icon: BarChart3 },
    { title: 'My Organization', href: '/organization/profile', icon: Building },
];

// ─── Student Navigation ────────────────────────────────────────
const studentNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/student/dashboard', icon: LayoutGrid },
    { title: 'Browse Events', href: '/student/events', icon: Search },
    { title: 'My Events', href: '/student/my-events', icon: CalendarHeart },
    { title: 'Competition', href: '/student/sports', icon: Trophy },
    { title: 'Receipts', href: '/student/receipts', icon: Receipt },
    { title: 'Evaluations', href: '/student/evaluations', icon: ClipboardList },
    { title: 'Certificates', href: '/student/certificates', icon: Award },
    { title: 'Profile', href: '/settings/profile', icon: UserCircle },
];

type NavOptions = {
    isOrganizationOfficer?: boolean;
};

/**
 * Get the sidebar navigation items for the given user role.
 */
export function getRoleNavItems(
    role: UserRole,
    options: NavOptions = {},
): NavItem[] {
    switch (role) {
        case 'admin':
            return adminNavItems;
        case 'organization':
            return organizationNavItems;
        case 'student':
        default: {
            if (!options.isOrganizationOfficer) {
                return studentNavItems;
            }

            const items = [...studentNavItems];
            const profileIndex = items.findIndex(
                (item) => item.title === 'Profile',
            );
            const myOrganization: NavItem = {
                title: 'My Organization',
                href: '/student/organizations',
                icon: Building2,
            };

            if (profileIndex === -1) {
                items.push(myOrganization);
            } else {
                items.splice(profileIndex, 0, myOrganization);
            }

            return items;
        }
    }
}

/**
 * Get the sidebar group label for the given user role.
 */
export function getRoleLabel(role: UserRole): string {
    switch (role) {
        case 'admin':
            return 'Administration';
        case 'organization':
            return 'Organization';
        case 'student':
        default:
            return 'Student Portal';
    }
}

/**
 * Role-specific accent color classes for active sidebar items.
 * Admin always uses CSPC navy blue. Organization/Student use their
 * department color — see getDepartmentColors() from department-colors.ts.
 */
export const roleAccentClasses: Record<UserRole, string> = {
    admin: 'text-blue-900 dark:text-blue-300',
    organization: 'text-blue-900 dark:text-blue-300',
    student: 'text-blue-900 dark:text-blue-300',
};

/**
 * Role-specific background accent classes for icons/badges.
 * Admin always uses CSPC navy blue. For organization/student,
 * prefer getDepartmentColors(user.department) instead.
 */
export const roleIconBgClasses: Record<UserRole, string> = {
    admin: 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300',
    organization:
        'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300',
    student:
        'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300',
};
