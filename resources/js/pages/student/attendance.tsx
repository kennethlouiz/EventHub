import { Head } from '@inertiajs/react';
import { QrCode, RefreshCcw, Info, Calendar, MapPin, Clock, Download, Share2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'My QR Ticket', href: '/student/attendance' },
];

export default function Attendance() {
    const [timeLeft, setTimeLeft] = useState(59);

    // Simulate a dynamic QR code that refreshes every minute
    useEffect(() => {
        if (timeLeft <= 0) {
            setTimeLeft(30);
            return;
        }
        const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
        return () => clearTimeout(timer);
    }, [timeLeft]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My QR Ticket" />
            
            <div className="flex flex-col gap-6 p-4 md:p-8 max-w-md mx-auto w-full">
                <div className="text-center space-y-1">
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">My QR Code</h1>
                    <p className="text-muted-foreground text-sm">Present this code at the entrance for verification.</p>
                </div>

                <Card className="border-sidebar-border shadow-lg overflow-hidden bg-sidebar rounded-2xl">
                    <CardHeader className="bg-primary/5 text-center border-b border-sidebar-border py-4">
                        <Badge variant="outline" className="mb-1 bg-background/50 backdrop-blur-sm px-3 py-0.5 border-primary/20 text-[10px] uppercase font-bold tracking-wider">Active Registration</Badge>
                        <CardTitle className="text-xl font-bold">Title Defense</CardTitle>
                        <CardDescription className="text-xs text-muted-foreground">
                            May 4, 2026
                        </CardDescription>
                    </CardHeader>
                    
                    <CardContent className="py-6 flex flex-col items-center">
                        {/* QR Ticket Container */}
                        <div className="relative group p-4 bg-white rounded-2xl shadow-xl border-4 border-sidebar-border/50">
                            <div className="absolute -top-3 -left-3 bg-primary text-primary-foreground p-2 rounded-full shadow-lg">
                                <QrCode className="h-4 w-4" />
                            </div>
                            
                            <div className="p-2 bg-white rounded-lg">
                                <QrCode className="h-48 w-48 text-zinc-900 opacity-90 transition-transform group-hover:scale-105 duration-500" />
                            </div>

                            {/* Ticket Notch Decorations */}
                            <div className="absolute top-1/2 -left-7 h-6 w-6 bg-sidebar border-r-2 border-sidebar-border/50 rounded-full -translate-y-1/2" />
                            <div className="absolute top-1/2 -right-7 h-6 w-6 bg-sidebar border-l-2 border-sidebar-border/50 rounded-full -translate-y-1/2" />
                        </div>

                        {/* Security Indicator */}
                        <div className="mt-6 flex items-center gap-2 bg-muted/50 px-4 py-1.5 rounded-full border border-sidebar-border text-[11px] font-medium">
                            <RefreshCcw className={`h-3 w-3 text-primary ${timeLeft < 10 ? 'animate-spin' : ''}`} />
                            <span className="text-muted-foreground">Refreshing in <span className="text-primary font-bold">{timeLeft}s</span></span>
                        </div>
                    </CardContent>

                    <CardFooter className="flex flex-col gap-3 border-t border-sidebar-border bg-muted/20 p-4">
                        <div className="grid grid-cols-2 gap-2 w-full">
                            <div className="flex items-center gap-2">
                                <Clock className="h-3.5 w-3.5 text-primary" />
                                <div>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase leading-none">Gate</p>
                                    <p className="text-xs font-semibold">10:00 AM</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <MapPin className="h-3.5 w-3.5 text-primary" />
                                <div>
                                    <p className="text-[10px] font-bold text-muted-foreground uppercase leading-none">Venue</p>
                                    <p className="text-xs font-semibold truncate max-w-[80px]">NAS Lab</p>
                                </div>
                            </div>
                        </div>
                    </CardFooter>
                </Card>

                <div className="flex items-start gap-2 p-3 rounded-xl bg-primary/5 border border-primary/10">
                    <Info className="h-3.5 w-3.5 text-primary shrink-0 mt-0.5" />
                    <p className="text-[10px] text-muted-foreground leading-normal">
                        Dynamic protection active. Screenshots may fail at entry.
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}