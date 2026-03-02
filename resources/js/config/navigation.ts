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
    Search,
    Settings,
    UserCheck,
    UserCircle,
    Users,
} from 'lucide-react';
import type { NavItem, UserRole } from '@/types';

// ─── Admin Navigation ──────────────────────────────────────────
const adminNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/admin/dashboard', icon: LayoutGrid },
    { title: 'Organizations', href: '/admin/organizations', icon: Building2 },
    { title: 'Users Management', href: '/admin/users', icon: Users },
    { title: 'All Events', href: '/admin/events', icon: CalendarDays },
    { title: 'Reports', href: '/admin/reports', icon: BarChart3 },
    { title: 'Settings', href: '/admin/settings', icon: Settings },
];

// ─── Organizer Navigation ──────────────────────────────────────
const organizerNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/organizer/dashboard', icon: LayoutGrid },
    { title: 'My Organization', href: '/organizer/organization', icon: Building },
    { title: 'Events Management', href: '/organizer/events', icon: CalendarPlus },
    { title: 'Participants', href: '/organizer/participants', icon: UserCheck },
    { title: 'QR Attendance', href: '/organizer/attendance', icon: QrCode },
    { title: 'Evaluation Results', href: '/organizer/evaluations', icon: ClipboardCheck },
    { title: 'Reports', href: '/organizer/reports', icon: BarChart3 },
];

// ─── Student Navigation ────────────────────────────────────────
const studentNavItems: NavItem[] = [
    { title: 'Dashboard', href: '/student/dashboard', icon: LayoutGrid },
    { title: 'Browse Events', href: '/student/events', icon: Search },
    { title: 'My Events', href: '/student/my-events', icon: CalendarHeart },
    { title: 'QR Attendance', href: '/student/attendance', icon: QrCode },
    { title: 'Evaluations', href: '/student/evaluations', icon: ClipboardList },
    { title: 'Certificates', href: '/student/certificates', icon: Award },
    { title: 'Profile', href: '/settings/profile', icon: UserCircle },
];

/**
 * Get the sidebar navigation items for the given user role.
 */
export function getRoleNavItems(role: UserRole): NavItem[] {
    switch (role) {
        case 'admin':
            return adminNavItems;
        case 'organizer':
            return organizerNavItems;
        case 'student':
        default:
            return studentNavItems;
    }
}

/**
 * Get the sidebar group label for the given user role.
 */
export function getRoleLabel(role: UserRole): string {
    switch (role) {
        case 'admin':
            return 'Administration';
        case 'organizer':
            return 'Organization';
        case 'student':
        default:
            return 'Student Portal';
    }
}

/**
 * Role-specific accent color classes for active sidebar items.
 * Admin always uses CSPC navy blue. Organizer/Student use their
 * department color — see getDepartmentColors() from department-colors.ts.
 */
export const roleAccentClasses: Record<UserRole, string> = {
    admin: 'text-blue-900 dark:text-blue-300',
    organizer: 'text-blue-900 dark:text-blue-300',
    student: 'text-blue-900 dark:text-blue-300',
};

/**
 * Role-specific background accent classes for icons/badges.
 * Admin always uses CSPC navy blue. For organizer/student,
 * prefer getDepartmentColors(user.department) instead.
 */
export const roleIconBgClasses: Record<UserRole, string> = {
    admin: 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300',
    organizer: 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300',
    student: 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300',
};
