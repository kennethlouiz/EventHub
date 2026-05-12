import { Link, usePage } from '@inertiajs/react';
import { Calendar, Award, ShieldCheck, ArrowRight } from 'lucide-react';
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
            {/* <Head title="Welcome to EventHub" /> */}

            {/* Navigation */}
            <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                <div className="container mx-auto flex h-16 items-center justify-between px-4">
                    <Link href={home()} className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                        <img src="/logo.png" alt="CSPC EventHub" className="h-8 w-8 rounded object-contain" />
                        <span className="text-xl font-bold tracking-tight text-primary">EventHub</span>
                    </Link>
                    
                    <nav className="flex items-center gap-4">
                        {auth.user ? (
                            <Link href={dashboard()}>
                                <Button variant="default">Go to Dashboard</Button>
                            </Link>
                        ) : (
                            <>
                                <Link href={login()}>
                                    <Button variant="ghost">Log in</Button>
                                </Link>
                                {canRegister && (
                                    <Link href={register()}>
                                        <Button variant="default">Get Started</Button>
                                    </Link>
                                )}
                            </>
                        )}
                    </nav>
                </div>
            </header>

            <main>
                {/* Hero Section */}
                <section className="relative py-20 lg:py-32 overflow-hidden bg-slate-50 dark:bg-slate-950/20">
                    <div className="container mx-auto px-4 relative z-10 text-center">
                        <h1 className="text-4xl font-extrabold tracking-tight sm:text-6xl mb-6">
                            Manage and Discover <br />
                            <span className="text-primary text-blue-600 dark:text-blue-400">Campus Events</span> with Ease
                        </h1>
                        <p className="mx-auto max-w-2xl text-lg text-muted-foreground mb-10">
                            The Official Event Management Platform for Camarines Sur Polytechnic Colleges - Student Organizations. Join thousands of students and organizations 
                            in hosting, registering, and documenting campus activities.
                        </p>
                        <div className="flex flex-wrap justify-center gap-4">
                            {!auth.user && (
                                <Link href={register()}>
                                    <Button size="lg" className="px-8 h-12 text-base">
                                        Join EventHub <ArrowRight className="ml-2 h-4 w-4" />
                                    </Button>
                                </Link>
                            )}
                            <Link href={dashboard()}>
                                <Button size="lg" variant="outline" className="px-8 h-12 text-base">
                                    Browse Events
                                </Button>
                            </Link>
                        </div>
                    </div>
                    {/* Decorative Background Element */}
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full -z-10 opacity-10">
                        <Calendar className="w-1/2 h-full mx-auto text-blue-500" />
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
