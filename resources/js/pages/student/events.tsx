import { Head } from '@inertiajs/react';
import AppLayout from '@/layouts/app-layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Search, Calendar, MapPin, Clock, Users, Filter } from 'lucide-react';
import { useState, useMemo } from 'react';
import type { BreadcrumbItem } from '@/types';

interface Event {
    id: number;
    title: string;
    organization: string;
    date: string;
    time: string;
    location: string;
    category: 'Academic' | 'Sports' | 'Culture' | 'Workshop' | 'Social';
    description: string;
    image: string;
    capacity: number;
    registered: number;
}

const DUMMY_EVENTS: Event[] = [
    {
        id: 1,
        title: 'Tech Innovation Summit 2026',
        organization: 'College of Computer Studies - Student Council',
        date: 'May 15, 2026',
        time: '10:00 AM - 4:00 PM',
        location: 'College Auditorium',
        category: 'Academic',
        description: 'Join us for a day of inspiring talks from industry leaders in AI, Cybersecurity, and Software Engineering. Network with professionals and fellow students to explore the future of technology.',
        image: 'https://images.unsplash.com/photo-1559223607-a43c990c692c?w=800&auto=format&fit=crop&q=60',
        capacity: 200,
        registered: 145,
    },
    {
        id: 2,
        title: 'Sportsfest 2026',
        organization: 'College of Arts and Sciences',
        date: 'May 18, 2026',
        time: '5:30 PM - 8:30 PM',
        location: 'CSPC Gymnasium',
        category: 'Sports',
        description: 'Witness the ultimate showdown between the top two teams in the campus basketball league. Energy, passion, and high-level athleticism on display!',
        image: 'https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&q=80&w=800',
        capacity: 500,
        registered: 320,
    },
    {
        id: 3,
        title: 'CSPC National Arts Month: 2026',
        organization: 'CSPC Center for Rinconada Culture and The Arts',
        date: 'May 20, 2026',
        time: '12:00 PM - 6:00 PM',
        location: 'Central Plaza',
        category: 'Culture',
        description: 'Experience the world in one place! Cultural performances, traditional attire, and most importantly, delicious food from over 20 different countries.',
        image: 'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&q=80&w=800',
        capacity: 1000,
        registered: 650,
    },
    {
        id: 4,
        title: 'Photography Masterclass',
        organization: 'Visual Arts Club',
        date: 'May 22, 2026',
        time: '2:00 PM - 5:00 PM',
        location: 'Art Studio B',
        category: 'Workshop',
        description: 'Learn the fundamentals of composition, lighting, and post-processing from professional photographers. Bring your own camera (DSLR or Smartphone welcome).',
        image: 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?auto=format&fit=crop&q=80&w=800',
        capacity: 30,
        registered: 28,
    },
    {
        id: 5,
        title: 'Spring Music Under the Stars',
        organization: 'Music Conservatory',
        date: 'May 25, 2026',
        time: '7:00 PM - 10:00 PM',
        location: 'South Lawn Amphitheater',
        category: 'Social',
        description: 'An evening of classical and contemporary music performed by our talented students and guest artists. Perfect for a relaxing night out with friends.',
        image: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&q=80&w=800',
        capacity: 300,
        registered: 180,
    },
    {
        id: 6,
        title: 'Career Fair: Marketing & Media',
        organization: 'Career Services',
        date: 'May 28, 2026',
        time: '11:00 AM - 3:00 PM',
        location: 'Student Union Ballroom',
        category: 'Academic',
        description: 'Meet recruiters from top marketing agencies and media houses. Bring your resume and dress to impress. Open to all students and recent alumni.',
        image: 'https://images.unsplash.com/photo-1559136555-9303baea8ebd?auto=format&fit=crop&q=80&w=800',
        capacity: 400,
        registered: 210,
    },
];

const CATEGORIES = ['All', 'Academic', 'Sports', 'Culture', 'Workshop', 'Social'];

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Browse Events', href: '/student/events' },
];

export default function Events() {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('All');
    const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);

    const filteredEvents = useMemo(() => {
        return DUMMY_EVENTS.filter((event) => {
            const matchesSearch =
                event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                event.organization.toLowerCase().includes(searchQuery.toLowerCase());
            const matchesCategory = selectedCategory === 'All' || event.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [searchQuery, selectedCategory]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Browse Events" />

            <div className="flex flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto">
                <div className="flex flex-col gap-4 border-b border-sidebar-border pb-8">
                    <h1 className="text-3xl font-bold tracking-tight">Browse Campus Events</h1>
                    <p className="text-muted-foreground text-lg">
                        Find and register for exciting activities happening around campus.
                    </p>
                </div>

                <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search events or organizations..."
                            className="pl-10"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>

                    <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-2 md:pb-0">
                        <Filter className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex gap-2">
                            {CATEGORIES.map((category) => (
                                <Badge
                                    key={category}
                                    variant={selectedCategory === category ? 'default' : 'outline'}
                                    className="cursor-pointer whitespace-nowrap px-4 py-1"
                                    onClick={() => setSelectedCategory(category)}
                                >
                                    {category}
                                </Badge>
                            ))}
                        </div>
                    </div>
                </div>

                {filteredEvents.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {filteredEvents.map((event) => (
                            <Card key={event.id} className="overflow-hidden flex flex-col hover:shadow-lg transition-shadow border-sidebar-border h-full">
                                <div className="relative aspect-video">
                                    <img
                                        src={event.image}
                                        alt={event.title}
                                        className="object-cover w-full h-full"
                                    />
                                    <Badge className="absolute top-2 right-2 shadow-sm">
                                        {event.category}
                                    </Badge>
                                </div>
                                <CardHeader className="flex-1">
                                    <CardTitle className="line-clamp-2">{event.title}</CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {event.organization}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 font-medium">
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <Calendar className="h-4 w-4" />
                                        <span>{event.date}</span>
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <Clock className="h-4 w-4" />
                                        <span>{event.time}</span>
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <MapPin className="h-4 w-4" />
                                        <span>{event.location}</span>
                                    </div>
                                </CardContent>
                                <CardFooter className="pt-0 pb-6 pr-6 pl-6">
                                    <Dialog>
                                        <DialogTrigger asChild>
                                            <Button className="w-full" variant="secondary" onClick={() => setSelectedEvent(event)}>
                                                View Details
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-[600px] overflow-hidden">
                                            <DialogHeader>
                                                <div className="aspect-video w-full rounded-lg overflow-hidden mb-4">
                                                    <img
                                                        src={selectedEvent?.image}
                                                        alt={selectedEvent?.title}
                                                        className="w-full h-full object-cover"
                                                    />
                                                </div>
                                                <Badge className="w-fit mb-2">{selectedEvent?.category}</Badge>
                                                <DialogTitle className="text-2xl">{selectedEvent?.title}</DialogTitle>
                                                <DialogDescription className="text-base font-medium text-primary">
                                                    Hosted by {selectedEvent?.organization}
                                                </DialogDescription>
                                            </DialogHeader>
                                            
                                            <div className="space-y-4 py-4">
                                                <div className="grid grid-cols-2 gap-4">
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Calendar className="h-4 w-4 text-muted-foreground" />
                                                        <span>{selectedEvent?.date}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Clock className="h-4 w-4 text-muted-foreground" />
                                                        <span>{selectedEvent?.time}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <MapPin className="h-4 w-4 text-muted-foreground" />
                                                        <span>{selectedEvent?.location}</span>
                                                    </div>
                                                    <div className="flex items-center gap-2 text-sm">
                                                        <Users className="h-4 w-4 text-muted-foreground" />
                                                        <span>{selectedEvent?.registered} / {selectedEvent?.capacity} Registered</span>
                                                    </div>
                                                </div>

                                                <div className="h-px bg-sidebar-border my-2" />

                                                <div>
                                                    <h4 className="font-semibold mb-2">About this event</h4>
                                                    <p className="text-muted-foreground leading-relaxed">
                                                        {selectedEvent?.description}
                                                    </p>
                                                </div>

                                                <div className="bg-sidebar rounded-lg p-4 space-y-2">
                                                    <div className="flex justify-between items-center text-sm">
                                                        <span className="text-muted-foreground">Availability</span>
                                                        <span className="font-medium">
                                                            {selectedEvent ? selectedEvent.capacity - selectedEvent.registered : 0} spots left
                                                        </span>
                                                    </div>
                                                    <div className="w-full bg-sidebar-border rounded-full h-2">
                                                        <div 
                                                            className="bg-primary h-2 rounded-full transition-all duration-500" 
                                                            style={{ width: `${selectedEvent ? (selectedEvent.registered / selectedEvent.capacity) * 100 : 0}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            </div>

                                            <DialogFooter className="flex-col sm:flex-row gap-2">
                                                <Button variant="outline" className="sm:flex-1" onClick={() => setSelectedEvent(null)}>
                                                    Close
                                                </Button>
                                                <Button className="sm:flex-1">Register for Event</Button>
                                            </DialogFooter>
                                        </DialogContent>
                                    </Dialog>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center gap-4">
                        <div className="bg-sidebar p-4 rounded-full">
                            <Search className="h-10 w-10 text-muted-foreground" />
                        </div>
                        <h3 className="text-xl font-semibold">No events found</h3>
                        <p className="text-muted-foreground max-w-xs">
                            We couldn't find any events matching your search or filters. Try checking other categories.
                        </p>
                        <Button variant="outline" onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }}>
                            Clear all filters
                        </Button>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
