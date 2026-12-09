import { Link, usePage } from '@inertiajs/react';
import { HelpCircle } from 'lucide-react';
import { index as help } from '@/actions/App/Http/Controllers/HelpController';
import { useAdminAttention } from '@/components/admin-realtime-provider';
import AppLogo from '@/components/app-logo';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { getRoleLabel, getRoleNavItems } from '@/config/navigation';
import { withAdminAttention } from '@/lib/admin-realtime';
import { helpAudienceForPage } from '@/lib/help';
import type { NavItem, UserRole } from '@/types';

export function AppSidebar() {
    const { props, url } = usePage();
    const { auth } = props;
    const role = (auth.user.role as UserRole) ?? 'student';
    const isOrganizationOfficer =
        role === 'student' && (auth.officer_organizations?.length ?? 0) > 0;
    const attention = useAdminAttention() ?? props.adminAttention;
    const items = getRoleNavItems(role, { isOrganizationOfficer });
    const mainNavItems =
        role === 'admin'
            ? withAdminAttention(items, {
                  pendingEvents: attention?.pendingEvents ?? 0,
                  pendingOrganizations: attention?.pendingOrganizations ?? 0,
              })
            : items;
    const groupLabel = getRoleLabel(role);
    const helpAudience = helpAudienceForPage(
        role,
        Boolean(auth.workspace),
        url,
        props.audience,
    );
    const footerNavItems: NavItem[] = [
        {
            title: 'Help & Support',
            href: help(
                role === 'student'
                    ? { query: { audience: helpAudience } }
                    : undefined,
            ),
            isActive: url.split('?')[0] === help.url(),
            icon: HelpCircle,
        },
    ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href="/dashboard" prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} label={groupLabel} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
