import { SwissWorkspace } from '@/components/competition/swiss-workspace';
import type { SwissWorkspaceProps } from '@/components/competition/swiss-workspace';
import AppLayout from '@/layouts/app-layout';
import { sports } from '@/routes/organization';

export default function SwissTournament(props: SwissWorkspaceProps) {
    return (
        <AppLayout
            breadcrumbs={[
                { title: 'Competition', href: sports.url() },
                { title: props.category.name, href: '#' },
            ]}
        >
            <SwissWorkspace {...props} organizer />
        </AppLayout>
    );
}
