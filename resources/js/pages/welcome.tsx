import { Link, usePage } from '@inertiajs/react';
import { Award, ArrowRight, Calendar, ShieldCheck } from 'lucide-react';
import { AppearanceToggle } from '@/components/appearance-toggle';
import FlashMessageListener from '@/components/flash-message-listener';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { dashboard, login, register, home } from '@/routes';

export default function Welcome({
    canRegister = true,
}: {
    canRegister?: boolean;
}) {
    const { auth } = usePage().props;

    return (
        <div className="min-h-screen bg-background">
            <FlashMessageListener />
            {/* <Head title="Welcome to EventHub" /> */}

            {/* Navigation */}
            <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur-md border-border/50 transition-all">
                <div className="flex h-16 w-full items-center justify-between px-3 sm:px-8 lg:px-20 gap-2">
                    <Link href={home()} className="flex items-center gap-2 hover:opacity-80 transition-opacity shrink-0">
                        <img src="/logo.png" alt="CSPC EventHub" className="h-8 w-8 rounded object-contain shrink-0" />
                        <span className="text-lg sm:text-xl font-bold tracking-tight text-primary">EventHub</span>
                    </Link>
                    
                    <nav className="flex items-center gap-1.5 sm:gap-3 shrink-0">
                        <AppearanceToggle className="shrink-0 size-8 sm:size-9" />
                        {auth.user ? (
                            <Link href={dashboard()}>
                                <Button variant="default" className="font-semibold rounded-full px-4 sm:px-6 h-8 sm:h-9 text-xs sm:text-sm shadow-md hover:shadow-lg transition-all duration-300">
                                    Dashboard
                                </Button>
                            </Link>
                        ) : (
                            <>
                                <Link href={login()}>
                                    <Button variant="outline" className="font-semibold border border-primary/20 bg-background/50 backdrop-blur-xs text-primary hover:border-primary hover:bg-primary/5 rounded-full px-3 sm:px-6 h-8 sm:h-9 text-xs sm:text-sm transition-all duration-300">
                                        Log in
                                    </Button>
                                </Link>
                                {canRegister && (
                                    <Link href={register()}>
                                        <Button variant="default" className="font-semibold bg-primary hover:bg-primary/90 text-primary-foreground rounded-full px-3.5 sm:px-7 h-8 sm:h-9 text-xs sm:text-sm shadow-md shadow-primary/20 hover:shadow-primary/40 hover:-translate-y-0.5 transition-all duration-300">
                                            Register
                                        </Button>
                                    </Link>
                                )}
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main>
                {/* Hero Section */}
                <section className="relative py-16 sm:py-24 lg:py-40 overflow-hidden bg-slate-50 dark:bg-slate-950/20">
                    {/* Background Image with Overlay */}
                    <div className="absolute inset-0 z-0">
                        <img 
                            src="/cspc-bg.jpg" 
                            alt="CSPC Background" 
                            className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-gradient-to-b from-background/95 via-background/80 to-background/95 md:from-background/85 md:via-background/50 md:to-background/85" />
                    </div>

                    <div className="container mx-auto px-4 relative z-10 text-center">
                        <h1 className="text-3xl sm:text-5xl lg:text-7xl font-extrabold tracking-tight mb-4 sm:mb-6 leading-tight">
                            Manage and Discover <br className="hidden sm:inline" />
                            <span className="text-primary bg-clip-text text-transparent bg-gradient-to-r from-blue-600 via-indigo-600 to-violet-600 dark:from-blue-400 dark:via-indigo-400 dark:to-violet-400">
                                Campus Events
                            </span>{' '}
                            with Ease
                        </h1>
                        <p className="mx-auto max-w-2xl text-sm sm:text-lg md:text-xl text-muted-foreground/90 font-medium mb-8 leading-relaxed">
                            The Official Event Management Platform for Camarines Sur Polytechnic Colleges - Student Organizations. Join thousands of students and organizations 
                            in hosting, registering, and documenting campus activities.
                        </p>
                        <div className="flex flex-wrap items-center justify-center gap-3">
                            {!auth.user ? (
                                <>
                                    {canRegister && (
                                        <Link href={register()}>
                                            <Button size="lg" className="rounded-full px-6 sm:px-8 h-10 sm:h-12 text-xs sm:text-base shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all hover:-translate-y-0.5 active:translate-y-0">
                                                Get Started <ArrowRight className="ml-1.5 size-4" />
                                            </Button>
                                        </Link>
                                    )}
                                    <Link href={login()}>
                                        <Button size="lg" variant="outline" className="rounded-full px-6 sm:px-8 h-10 sm:h-12 text-xs sm:text-base backdrop-blur-md bg-background/60 hover:bg-background/90 transition-all hover:-translate-y-0.5 active:translate-y-0">
                                            Log in
                                        </Button>
                                    </Link>
                                </>
                            ) : (
                                <Link href={dashboard()}>
                                    <Button size="lg" className="rounded-full px-6 sm:px-8 h-10 sm:h-12 text-xs sm:text-base shadow-lg shadow-primary/25 hover:shadow-primary/40 transition-all hover:-translate-y-0.5 active:translate-y-0">
                                        Go to Dashboard <ArrowRight className="ml-1.5 size-4" />
                                    </Button>
                                </Link>
                            )}
                        </div>
                    </div>
                </section>

                {/* Features section */}
                <section className="py-20 container mx-auto px-4">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <FeatureCard 
                            icon={<Calendar className="h-10 w-10 text-blue-500" />}
                            title="Easy Scheduling"
                            description="Organizations can easily create and manage events with automated registration and tracking."
                        />
                        <FeatureCard 
                            icon={<ShieldCheck className="h-10 w-10 text-green-500" />}
                            title="QR Attendance"
                            description="Seamless check-ins during events using QR codes. No more manual attendance sheets."
                        />
                        <FeatureCard 
                            icon={<Award className="h-10 w-10 text-orange-500" />}
                            title="E-Certificates"
                            description="Auto-generate and download digital certificates instantly after evaluation."
                        />
                    </div>
                </section>

                {/* Stats / Proof section */}
                <section className="bg-primary text-primary-foreground py-16">
                    <div className="container mx-auto px-4 flex flex-wrap justify-around text-center gap-8">
                        <div>
                            <div className="text-4xl font-bold mb-2">30+</div>
                            <div className="text-primary-foreground/80 uppercase text-sm tracking-widest">Active Orgs</div>
                        </div>
                        <div>
                            <div className="text-4xl font-bold mb-2">50+</div>
                            <div className="text-primary-foreground/80 uppercase text-sm tracking-widest">Events Monthly</div>
                        </div>
                        <div>
                            <div className="text-4xl font-bold mb-2">5,000+</div>
                            <div className="text-primary-foreground/80 uppercase text-sm tracking-widest">Students</div>
                        </div>
                    </div>
                </section>
            </main>

            <footer className="border-t py-12 bg-slate-50 dark:bg-slate-950/50">
                <div className="container mx-auto px-4 text-center">
                    <div className="flex items-center justify-center gap-2 mb-4">
                        <img src="/logo.png" alt="CSPC EventHub Logo" className="h-6 w-6 opacity-80" />
                        <span className="font-semibold text-muted-foreground">CSPC EventHub</span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                        &copy; {new Date().getFullYear()} Team Entity Explorers. All rights reserved.
                    </p>
                </div>
            </footer>
        </div>
    );
}

function FeatureCard({ icon, title, description }: { icon: React.ReactNode, title: string, description: string }) {
    return (
        <Card className="border-none shadow-md hover:shadow-xl transition-shadow bg-card/50 backdrop-blur">
            <CardContent className="pt-8">
                <div className="mb-4">{icon}</div>
                <h3 className="text-xl font-bold mb-2">{title}</h3>
                <p className="text-muted-foreground leading-relaxed">{description}</p>
            </CardContent>
        </Card>
    );
}
