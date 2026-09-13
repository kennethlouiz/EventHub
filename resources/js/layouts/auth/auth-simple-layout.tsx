import { Link } from '@inertiajs/react';
import { ChevronLeft } from 'lucide-react';
import { AppearanceToggle } from '@/components/appearance-toggle';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4 py-16 sm:px-6 sm:py-10 md:p-10 relative overflow-hidden">
            {/* Background Image with Overlay */}
            <div className="absolute inset-0 z-0 select-none pointer-events-none">
                <img 
                    src="/cspc-bg.jpg" 
                    alt="CSPC Background" 
                    className="w-full h-full object-cover scale-105"
                />
                <div className="absolute inset-0 bg-background/80 backdrop-blur-sm lg:backdrop-blur-md" />
            </div>

            {/* Back Button */}
            <div className="absolute top-4 left-4 sm:top-6 sm:left-6 md:top-10 md:left-10 z-10">
                <Link 
                    href={home()} 
                    className="flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors bg-background/50 backdrop-blur-xs px-3 py-1.5 rounded-full border border-border/50"
                >
                    <ChevronLeft className="size-4" />
                    Back to Home
                </Link>
            </div>

            <div className="absolute top-4 right-4 sm:top-6 sm:right-6 md:top-10 md:right-10 z-10">
                <AppearanceToggle className="bg-background/50 backdrop-blur-xs border border-border/50" />
            </div>

            <div className="w-full max-w-md relative z-10 my-auto">
                <div className="flex flex-col gap-6 sm:gap-8 bg-background/40 backdrop-blur-lg p-5 sm:p-8 rounded-2xl border border-border/50 shadow-2xl">
                    <div className="flex flex-col items-center gap-4">
                        <Link
                            href={home()}
                            className="flex flex-col items-center gap-2 font-medium"
                        >
                            <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-md overflow-hidden">
                                <img
                                    src="/logo.png"
                                    alt="CSPC Logo"
                                    className="h-full w-full object-contain"
                                />
                            </div>
                            <span className="sr-only">{title}</span>
                        </Link>

                        <div className="space-y-2 text-center">
                            <h1 className="text-xl font-medium">{title}</h1>
                            <p className="text-center text-sm text-muted-foreground">
                                {description}
                            </p>
                        </div>
                    </div>
                    {children}
                </div>
            </div>
        </div>
    );
}
