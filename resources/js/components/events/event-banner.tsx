import { Calendar } from 'lucide-react';

import { getDepartmentColors } from '@/config/department-colors';
import { cn } from '@/lib/utils';

interface EventBannerProps {
    src?: string | null;
    alt: string;
    department?: string | null;
    className?: string;
    iconClassName?: string;
    imgClassName?: string;
}

export function EventBanner({
    src,
    alt,
    department,
    className,
    iconClassName = 'h-12 w-12',
    imgClassName,
}: EventBannerProps) {
    const deptColors = getDepartmentColors(department);

    return (
        <div className={cn('overflow-hidden bg-muted', className)}>
            {src ? (
                <img
                    src={src}
                    alt={alt}
                    className={cn(
                        'h-full w-full object-cover transition-transform duration-500 group-hover:scale-105',
                        imgClassName,
                    )}
                />
            ) : (
                <div
                    className={cn(
                        'flex h-full w-full items-center justify-center opacity-90',
                        deptColors.className,
                    )}
                >
                    <Calendar className={cn('text-white/80', iconClassName)} />
                </div>
            )}
        </div>
    );
}
