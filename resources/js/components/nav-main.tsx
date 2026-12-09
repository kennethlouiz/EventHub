import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuBadge,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import type { NavItem } from '@/types';

export function NavMain({
    items = [],
    label = 'Platform',
}: {
    items: NavItem[];
    label?: string;
}) {
    const { isCurrentUrl } = useCurrentUrl();

    return (
        <SidebarGroup className="px-2 py-0">
            <SidebarGroupLabel>{label}</SidebarGroupLabel>
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                            asChild
                            isActive={isCurrentUrl(item.href)}
                            tooltip={{
                                children:
                                    item.badge &&
                                    item.badge > 0 &&
                                    item.badgeLabel
                                        ? item.title + ': ' + item.badgeLabel
                                        : item.title,
                            }}
                        >
                            <Link href={item.href} prefetch>
                                {item.icon && <item.icon />}
                                <span>{item.title}</span>
                                {item.badge != null &&
                                    item.badge > 0 &&
                                    item.badgeLabel && (
                                        <span className="sr-only">
                                            {': ' + item.badgeLabel}
                                        </span>
                                    )}
                            </Link>
                        </SidebarMenuButton>
                        {item.badge != null && item.badge > 0 && (
                            <>
                                <SidebarMenuBadge
                                    aria-hidden
                                    className="bg-amber-500 font-semibold text-white group-data-[collapsible=icon]:hidden"
                                >
                                    {item.badge}
                                </SidebarMenuBadge>
                                <span
                                    aria-hidden
                                    className="absolute top-1.5 right-1 hidden size-2 rounded-full bg-amber-500 group-data-[collapsible=icon]:block"
                                />
                            </>
                        )}
                        {item.badgeLabel && (
                            <span className="sr-only" aria-live="polite">
                                {item.badgeLabel}
                            </span>
                        )}
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
