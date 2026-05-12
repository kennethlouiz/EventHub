import { Head } from '@inertiajs/react';
import { QrCode, Scan, Info, Users, Clock, History, MoreVertical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'QR Attendance', href: '/organization/attendance' },
];

export default function Attendance() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="QR Attendance" />
            <div className="flex flex-1 flex-col gap-6 p-6 max-w-5xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="flex flex-col gap-1">
                        <h2 className="text-2xl font-bold tracking-tight">QR Attendance</h2>
                        <p className="text-muted-foreground">Scan student QR codes to record attendance for your events.</p>
                    </div>
                    <div className="flex flex-col gap-1.5 w-full md:w-64">
                        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider ml-1">Current Event</span>
                        <Select defaultValue="event-1">
                            <SelectTrigger>
                                <SelectValue placeholder="Select Event" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="event-1">Annual Sports Festival 2026</SelectItem>
                                <SelectItem value="event-2">Tech Innovation Summit</SelectItem>
                                <SelectItem value="event-3">College Foundation Day</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>

                <div className="grid gap-6 md:grid-cols-12">
                    {/* Scanner Section */}
                    <div className="md:col-span-7 flex flex-col gap-4">
                        <div className="aspect-square w-full relative bg-black rounded-2xl overflow-hidden border-4 border-muted/20 shadow-xl group">
                            {/* Scanning Overlay Mock */}
                            <div className="absolute inset-0 flex items-center justify-center">
                                <Scan className="h-64 w-64 text-primary/30 animate-pulse" />
                                <div className="absolute top-1/2 left-[10%] right-[10%] h-0.5 bg-primary/50 shadow-[0_0_15px_rgba(var(--primary),0.5)] animate-[scan_2s_ease-in-out_infinite]" />
                            </div>
                            
                            {/* Top info overlay */}
                            <div className="absolute top-4 left-4 right-4 flex justify-between items-start">
                                <Badge className="bg-green-500/20 text-green-400 border-green-500/30 backdrop-blur-md">
                                    <div className="h-1.5 w-1.5 rounded-full bg-green-500 mr-2 animate-pulse" />
                                    Scanner Active
                                </Badge>
                                <Button variant="secondary" size="icon" className="rounded-full bg-black/40 hover:bg-black/60 border-white/10 backdrop-blur-md">
                                    <MoreVertical className="h-4 w-4 text-white" />
                                </Button>
                            </div>

                            {/* Bottom instruction overlay */}
                            <div className="absolute bottom-6 left-0 right-0 flex justify-center px-6">
                                <div className="bg-black/60 backdrop-blur-md border border-white/10 px-4 py-2.5 rounded-full text-white text-sm flex items-center gap-2">
                                    <Info className="h-4 w-4 text-primary" />
                                    Align student QR code within the frame
                                </div>
                            </div>
                        </div>
                        
                        <div className="flex items-center gap-4">
                            <Button className="flex-1 py-6 text-lg" size="lg">Toggle Camera</Button>
                            {/* <Button variant="outline" className="py-6 text-lg" size="lg">Manual Entry</Button> */}
                        </div>
                    </div>

                    {/* Stats & Recent Section */}
                    <div className="md:col-span-5 flex flex-col gap-6">
                        {/* Quick Stats */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className="p-4 rounded-xl border border-sidebar-border bg-card flex flex-col gap-1">
                                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                                    <Users className="h-4 w-4" />
                                    <span className="text-xs font-medium uppercase">Attended</span>
                                </div>
                                <span className="text-2xl font-bold">124</span>
                                <span className="text-[10px] text-muted-foreground whitespace-nowrap">out of 500 registered</span>
                            </div>
                            <div className="p-4 rounded-xl border border-sidebar-border bg-card flex flex-col gap-1">
                                <div className="flex items-center gap-2 text-muted-foreground mb-1">
                                    <Clock className="h-4 w-4" />
                                    <span className="text-xs font-medium uppercase">Last Scanned</span>
                                </div>
                                <span className="text-xl font-bold">2m ago</span>
                                <span className="text-[10px] text-muted-foreground truncate">Kristine (2023-0001)</span>
                            </div>
                        </div>

                        {/* Recent History */}
                        <div className="flex-1 flex flex-col gap-4 p-5 rounded-xl border border-sidebar-border bg-card">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <History className="h-4 w-4 text-muted-foreground" />
                                    <span className="font-semibold">Recent Logs</span>
                                </div>
                                <Button variant="ghost" size="sm" className="text-xs h-8">View History</Button>
                            </div>
                            
                            <div className="flex flex-col gap-3">
                                {[
                                    { name: 'Kristine', id: '2023-0001', time: '14:23:45' },
                                    { name: 'Sunshine', id: '2022-0152', time: '14:18:56' },
                                    { name: 'Mechelle', id: '2024-0012', time: '14:15:33' },
                                ].map((log, i) => (
                                    <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-transparent hover:border-sidebar-border/50">
                                        <div className="flex flex-col">
                                            <span className="text-sm font-medium">{log.name}</span>
                                            <span className="text-[10px] text-muted-foreground">{log.id}</span>
                                        </div>
                                        <span className="text-xs font-mono text-muted-foreground bg-muted p-1 rounded capitalize">{log.time}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
            
            <style dangerouslySetInnerHTML={{ __html: `
                @keyframes scan {
                    0%, 100% { top: 25%; opacity: 0.1; }
                    50% { top: 75%; opacity: 0.8; }
                }
            `}} />
        </AppLayout>
    );
}
