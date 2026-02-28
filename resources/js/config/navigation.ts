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
 */
export const roleAccentClasses: Record<UserRole, string> = {
    admin: 'text-purple-600 dark:text-purple-400',
    organizer: 'text-green-600 dark:text-green-400',
    student: 'text-blue-600 dark:text-blue-400',
};

/**
 * Role-specific background accent classes for icons/badges.
 */
export const roleIconBgClasses: Record<UserRole, string> = {
    admin: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
    organizer: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
    student: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
};
