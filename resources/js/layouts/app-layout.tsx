import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import FlashMessageListener from '@/components/flash-message-listener';
import type { AppLayoutProps } from '@/types';

export default ({ children, breadcrumbs, ...props }: AppLayoutProps) => (
    <AppLayoutTemplate breadcrumbs={breadcrumbs} {...props}>
        <FlashMessageListener />
        {children}
    </AppLayoutTemplate>
);
