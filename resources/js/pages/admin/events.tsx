import { Head } from '@inertiajs/react';
import { 
    CalendarDays, 
    Search, 
    Filter, 
    MoreHorizontal, 
    Eye, 
    XCircle, 
    Clock, 
    CheckCircle2, 
    Star,
    Users,
    Building2,
    Calendar
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from "@/components/ui/table";
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuLabel, 
    DropdownMenuSeparator, 
    DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'All Events', href: '/admin/events' },
];

const mockEvents = [
    { id: 1, title: 'Tech Innovation Summit 2026', organizer: 'CCSC', date: 'April 15, 2026', status: 'Completed', registrations: 124, department: 'CCS' },
    { id: 2, title: 'Annual Sports Festival', organizer: 'SSC', date: 'May 20, 2026', status: 'Ongoing', registrations: 450, department: 'SSC' },
    { id: 3, title: 'Career Development Workshop', organizer: 'CES', date: 'June 10, 2026', status: 'Upcoming', registrations: 85, department: 'CEA' },
    { id: 4, title: 'Health Awareness Seminar', organizer: 'CHSO', date: 'March 05, 2026', status: 'Cancelled', registrations: 0, department: 'CHS' },
    { id: 5, title: 'Cultural Night 2026', organizer: 'CASG', date: 'July 15, 2026', status: 'Upcoming', registrations: 210, department: 'CAS' },
];

export default function AllEvents() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="All Events Management" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">All Events Management</h2>
                        <p className="text-muted-foreground">Monitor and control all events across the EventHub platform.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" className="rounded-xl gap-2">
                            <Star className="h-4 w-4" /> Featured Events
                        </Button>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <CalendarDays className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Events</p>
                                <p className="text-2xl font-black">156</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-green-500/10 text-green-600">
                                <Clock className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Ongoing</p>
                                <p className="text-2xl font-black">8</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-purple-500/10 text-purple-600">
                                <CheckCircle2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Completed</p>
                                <p className="text-2xl font-black">142</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-red-500/10 text-red-600">
                                <XCircle className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Cancelled</p>
                                <p className="text-2xl font-black">6</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Global Event List Table */}
                <Card className="border-sidebar-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Calendar className="h-5 w-5 text-primary" /> Platform-wide Events
                                </CardTitle>
                                <CardDescription>Monitor event activity and participation rates.</CardDescription>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="relative w-full md:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input className="pl-9 h-10 rounded-xl" placeholder="Search events..." />
                                </div>
                                <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
                                    <Filter className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/30">
                                    <TableHead className="font-bold">Event Title</TableHead>
                                    <TableHead className="font-bold">Organizer</TableHead>
                                    <TableHead className="font-bold">Date</TableHead>
                                    <TableHead className="font-bold text-center">Registrations</TableHead>
                                    <TableHead className="font-bold">Status</TableHead>
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {mockEvents.map((event) => (
                                    <TableRow key={event.id} className="hover:bg-muted/50 transition-colors">
                                        <TableCell>
                                            <div className="flex flex-col">
                                                <span className="font-bold text-sm">{event.title}</span>
                                                <span className="text-[10px] text-muted-foreground uppercase tracking-widest">{event.department}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Building2 className="h-3.5 w-3.5 text-muted-foreground" />
                                                <span className="text-sm font-medium">{event.organizer}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {event.date}
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <div className="flex items-center justify-center gap-1.5">
                                                <Users className="h-3.5 w-3.5 text-muted-foreground" />
                                                <span className="text-sm font-bold">{event.registrations}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <Badge 
                                                variant="secondary"
                                                className={
                                                    event.status === 'Completed' ? 'bg-blue-500/10 text-blue-600 border-blue-500/20' : 
                                                    event.status === 'Ongoing' ? 'bg-green-500/10 text-green-600 border-green-500/20' : 
                                                    event.status === 'Cancelled' ? 'bg-red-500/10 text-red-600 border-red-500/20' : 
                                                    'bg-yellow-500/10 text-yellow-600 border-yellow-500/20'
                                                }
                                            >
                                                {event.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-48 rounded-xl">
                                                    <DropdownMenuLabel>Event Controls</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer">
                                                        <Eye className="h-4 w-4" /> View Details
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="gap-2 cursor-pointer">
                                                        <Star className="h-4 w-4" /> Feature Event
                                                    </DropdownMenuItem>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer text-destructive">
                                                        <XCircle className="h-4 w-4" /> Cancel Event
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t flex items-center justify-between text-xs text-muted-foreground">
                            <span>Showing 5 of 156 events</span>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" disabled className="h-8 rounded-lg">Previous</Button>
                                <Button variant="outline" size="sm" className="h-8 rounded-lg">Next</Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
