import { Link } from '@inertiajs/react';
import { Fragment } from 'react';
import {
    Breadcrumb,
    BreadcrumbEllipsis,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

function BreadcrumbTrail({
    breadcrumbs,
    collapseMiddle,
}: {
    breadcrumbs: BreadcrumbItemType[];
    collapseMiddle: boolean;
}) {
    const titleClassName =
        'max-w-[10rem] truncate sm:max-w-[14rem] md:max-w-none';

    if (breadcrumbs.length === 0) {
        return null;
    }

    const showCollapsed =
        collapseMiddle && breadcrumbs.length > 2;
    const first = breadcrumbs[0];
    const last = breadcrumbs[breadcrumbs.length - 1];

    return (
        <BreadcrumbList className="min-w-0 flex-nowrap overflow-hidden">
            {showCollapsed ? (
                <>
                    <BreadcrumbItem className="min-w-0">
                        <BreadcrumbLink asChild>
                            <Link
                                href={first.href}
                                className={titleClassName}
                                title={first.title}
                            >
                                {first.title}
                            </Link>
                        </BreadcrumbLink>
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                        <BreadcrumbEllipsis />
                    </BreadcrumbItem>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem className="min-w-0">
                        <BreadcrumbPage
                            className={cn(titleClassName, 'font-medium')}
                            title={last.title}
                        >
                            {last.title}
                        </BreadcrumbPage>
                    </BreadcrumbItem>
                </>
            ) : (
                breadcrumbs.map((item, index) => {
                    const isLast = index === breadcrumbs.length - 1;

                    return (
                        <Fragment key={index}>
                            <BreadcrumbItem className="min-w-0">
                                {isLast ? (
                                    <BreadcrumbPage
                                        className={cn(
                                            titleClassName,
                                            'font-medium',
                                        )}
                                        title={item.title}
                                    >
                                        {item.title}
                                    </BreadcrumbPage>
                                ) : (
                                    <BreadcrumbLink asChild>
                                        <Link
                                            href={item.href}
                                            className={titleClassName}
                                            title={item.title}
                                        >
                                            {item.title}
                                        </Link>
                                    </BreadcrumbLink>
                                )}
                            </BreadcrumbItem>
                            {!isLast && <BreadcrumbSeparator />}
                        </Fragment>
                    );
                })
            )}
        </BreadcrumbList>
    );
}

export function Breadcrumbs({
    breadcrumbs,
}: {
    breadcrumbs: BreadcrumbItemType[];
}) {
    if (breadcrumbs.length === 0) {
        return null;
    }

    return (
        <div className="min-w-0 flex-1 overflow-hidden">
            <Breadcrumb className="hidden min-w-0 sm:block">
                <BreadcrumbTrail
                    breadcrumbs={breadcrumbs}
                    collapseMiddle={false}
                />
            </Breadcrumb>
            <Breadcrumb className="min-w-0 sm:hidden">
                <BreadcrumbTrail
                    breadcrumbs={breadcrumbs}
                    collapseMiddle
                />
            </Breadcrumb>
        </div>
    );
}