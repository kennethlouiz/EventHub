import { Head, Link, usePage } from '@inertiajs/react';
import {
    Plus,
    Search,
    Users,
    Pencil,
    Trash2,
    Calendar,
    MapPin,
    Clock,
    Filter
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events Management', href: '/organization/events' },
];

const mockEvents = [
    {
        id: 1,
        title: 'Sportsfest 2026',
        date: 'May 15, 2026',
        time: '8:00 AM - 5:00 PM',
        location: 'CSPC Gymnasium',
        type: 'Sports',
        status: 'Upcoming',
        registered: 124,
        capacity: 500,
        image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&q=80&w=800',
    },
    {
        id: 2,
        title: 'Tech Innovation Summit',
        date: 'April 28, 2026',
        time: '10:00 AM - 3:00 PM',
        location: 'College Auditorium',
        type: 'Seminar',
        status: 'Ongoing',
        registered: 85,
        capacity: 100,
        image: 'https://images.unsplash.com/photo-1559223607-a43c990c692c?w=800&auto=format&fit=crop&q=60',
    },
    {
        id: 3,
        title: 'College Foundation Day',
        date: 'April 10, 2026',
        time: '9:00 AM - 10:00 PM',
        location: 'CSPC Gymnasium',
        type: 'Cultural',
        status: 'Completed',
        registered: 450,
        capacity: 450,
        image: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&q=80&w=800',
    },
    {
        id: 4,
        title: 'Inter-Department Debate',
        date: 'June 02, 2026',
        time: '1:00 PM - 4:00 PM',
        location: 'Conference Room A',
        type: 'Academic',
        status: 'Draft',
        registered: 0,
        capacity: 50,
        image: 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&q=80&w=800',
    },
];

export default function Events() {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Events Management" />
            <div className="flex flex-1 flex-col gap-8 p-6 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-sidebar-border pb-8">
                    <div>
                        <h2 className="text-3xl font-bold tracking-tight">Events Management</h2>
                        <p className="text-muted-foreground text-lg">Create, edit, and manage your organization's activities.</p>
                    </div>
                    <Button size="lg" className="h-12 px-6">
                        <Plus className="mr-2 h-5 w-5" />
                        Create New Event
                    </Button>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search your events..."
                            className="pl-10 h-11"
                        />
                    </div>
                    <div className="flex items-center gap-2 w-full md:w-auto">
                        <Button variant="outline" className="h-11 flex-1 md:flex-none">
                            <Filter className="mr-2 h-4 w-4" />
                            Filter
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {mockEvents.map((event) => (
                        <Card key={event.id} className="overflow-hidden flex flex-col group border-sidebar-border/70 hover:border-primary/50 transition-all duration-300">
                            <div className="relative h-48 w-full overflow-hidden">
                                <img
                                    src={event.image}
                                    className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500"
                                    alt={event.title}
                                />
                                <div className="absolute top-4 right-4">
                                    <Badge
                                        variant={event.status === 'Ongoing' ? 'default' : 'secondary'}
                                        className={event.status === 'Upcoming' ? 'bg-blue-500/90 text-white border-none' : ''}
                                    >
                                        {event.status}
                                    </Badge>
                                </div>
                                <div className="absolute top-4 left-4">
                                    <Badge variant="outline" className="bg-background/80 backdrop-blur-sm">
                                        {event.type}
                                    </Badge>
                                </div>
                            </div>

                            <CardHeader className="p-5 pb-2">
                                <CardTitle className="text-xl line-clamp-1">{event.title}</CardTitle>
                            </CardHeader>

                            <CardContent className="p-5 pt-2 flex-1 flex flex-col gap-4">
                                <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                                    <div className="flex items-center gap-2">
                                        <Calendar className="h-4 w-4 text-primary" />
                                        <span>{event.date}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <Clock className="h-4 w-4 text-primary" />
                                        <span>{event.time}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <MapPin className="h-4 w-4 text-primary" />
                                        <span>{event.location}</span>
                                    </div>
                                </div>

                                <div className="mt-auto pt-4 flex flex-col gap-2">
                                    <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-muted-foreground">
                                        <span>Registered</span>
                                        <span>{event.registered}</span>
                                    </div>
                                    <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                        <div
                                            className={`h-full ${deptColors?.className || 'bg-primary'}`}
                                            style={{ width: `${(event.registered / event.capacity) * 100}%` }}
                                        />
                                    </div>
                                </div>
                            </CardContent>

                            <CardFooter className="p-4 border-t border-sidebar-border/50 bg-muted/20 gap-2">
                                <Button variant="outline" size="sm" className="flex-1" asChild>
                                    <Link href="/organization/participants">
                                        <Users className="mr-2 h-4 w-4" />
                                        Participants
                                    </Link>
                                </Button>
                                <Button variant="ghost" size="icon" className="h-9 w-9">
                                    <Pencil className="h-4 w-4" />
                                </Button>
                                <Button variant="ghost" size="icon" className="h-9 w-9 text-destructive hover:bg-destructive/10">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </CardFooter>
                        </Card>
                    ))}

                    {/* Add Event Placeholder Card */}
                    <button className="flex flex-col items-center justify-center p-8 rounded-xl border-2 border-dashed border-sidebar-border/70 hover:border-primary/50 hover:bg-muted/5 transition-all group min-h-[400px] w-full">
                        <div className="h-14 w-14 rounded-full bg-muted flex items-center justify-center group-hover:scale-110 transition-transform bg-primary/10 text-primary">
                            <Plus className="h-8 w-8" />
                        </div>
                        <span className="mt-4 font-semibold text-lg">Create New Event</span>
                        <p className="text-muted-foreground text-sm text-center mt-2 max-w-[200px]">
                            Start a new event for your organization members.
                        </p>
                    </button>
                </div>
            </div>
        </AppLayout>
    );
}
