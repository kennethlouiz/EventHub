import { Head } from "@inertiajs/react";
import { 
    Calendar, 
    Clock, 
    MapPin, 
    ChevronRight, 
    CheckCircle2,
    History,
    QrCode,
    XCircle,
    Star,
    Timer
} from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    CardFooter
} from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import AppLayout from "@/layouts/app-layout";
import type { BreadcrumbItem } from "@/types";

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Student", href: "/student/dashboard" },
    { title: "My Events", href: "/student/my-events" },
];

interface Event {
    id: string;
    title: string;
    organization: string;
    date: string;
    time: string;
    location: string;
    status: "upcoming" | "attended" | "missed";
    imageUrl?: string;
    description: string;
    isEvaluated?: boolean;
}

const mockEvents: Event[] = [
    {
        id: "1",
        title: "14th Bicol Youth Congress In Information Technology",
        organization: "Junior Philippine Computer Society",
        date: "April 20-21, 2026",
        time: "08:00 AM - 05:00 PM",
        location: "CSPC Gymnasium",
        status: "upcoming",
        description: "A gathering of industry leaders and students to discuss future technology trends.",
        imageUrl: "https://images.unsplash.com/photo-1540575861501-7cf05a4b125a?w=800&auto=format&fit=crop&q=60"
    },
    {
        id: "2",
        title: "Research Colloquium 2026",
        organization: "College of Computer Studies - Student Council",
        date: "May 20, 2026",
        time: "01:00 PM - 03:00 PM",
        location: "CSPC Gymnasium",
        status: "upcoming",
        description: "Interactive session on modern leadership styles and communication skills.",
        imageUrl: "https://images.unsplash.com/photo-1593508512255-86ab42a8e620?w=800&auto=format&fit=crop&q=60"
    },
    {
        id: "3",
        title: "Career Fair Spring 2026",
        organization: "Placement Office",
        date: "April 10, 2026",
        time: "10:00 AM - 05:00 PM",
        location: "University Gymnasium",
        status: "attended",
        isEvaluated: true,
        description: "Meet recruiters from top companies across various sectors.",
        imageUrl: "https://images.unsplash.com/photo-1559223607-a43c990c692c?w=800&auto=format&fit=crop&q=60"
    },
    {
        id: "4",
        title: "AI Ethics Seminar",
        organization: "Philosophy Dept",
        date: "April 05, 2026",
        time: "02:00 PM - 04:00 PM",
        location: "Mini Theater",
        status: "attended",
        isEvaluated: false,
        description: "Exploring the ethical implications of artificial intelligence in society.",
        imageUrl: "https://images.unsplash.com/photo-1593508512255-86ab42a8e620?w=800&auto=format&fit=crop&q=60"
    },
];

export default function MyEvents() {
    const [activeTab, setActiveTab] = useState<"upcoming" | "history">("upcoming");

    const getStatusBadge = (status: Event["status"]) => {
        switch (status) {
            case "upcoming":
                return <Badge className="bg-green-500 hover:bg-green-600">Confirmed</Badge>;
            case "attended":
                return <Badge className="bg-blue-500 hover:bg-blue-600"><CheckCircle2 className="mr-1 size-3" /> Attended</Badge>;
            case "missed":
                return <Badge variant="destructive"><XCircle className="mr-1 size-3" /> Absent</Badge>;
        }
    };

    const EventCard = ({ event }: { event: Event }) => (
        <Card className="overflow-hidden transition-all hover:shadow-md border-sidebar-border h-full flex flex-col">
            <div className="relative h-40 w-full">
                <img src={event.imageUrl} alt={event.title} className="h-full w-full object-cover" />
                <div className="absolute top-2 right-2">
                    {getStatusBadge(event.status)}
                </div>
            </div>
            
            <CardHeader className="pb-2">
                <CardTitle className="line-clamp-1">{event.title}</CardTitle>
                <CardDescription className="font-medium text-primary">
                    {event.organization}
                </CardDescription>
            </CardHeader>

            <CardContent className="flex-1 space-y-2">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Calendar className="h-4 w-4" />
                    {event.date}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    {event.time}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground line-clamp-1">
                    <MapPin className="h-4 w-4" />
                    {event.location}
                </div>
            </CardContent>

            <CardFooter className="flex flex-wrap gap-2 border-t pt-4 bg-muted/30">
                {event.status === "upcoming" && (
                    <>
                        <Dialog>
                            <DialogTrigger asChild>
                                <Button variant="outline" size="sm" className="flex-1">
                                    <QrCode className="mr-2 size-4" /> Register
                                </Button>
                            </DialogTrigger>
                            <DialogContent className="sm:max-w-md">
                                <DialogHeader>
                                    <DialogTitle>Entry QR Code</DialogTitle>
                                    <DialogDescription>
                                        Present this QR code at the event entrance for verification.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="flex flex-col items-center justify-center space-y-4 py-8">
                                    <div className="bg-white p-4 rounded-xl border-4 border-dashed border-black">
                                        <QrCode className="size-48 text-black opacity-80" />
                                        <div className="mt-2 text-center font-mono text-sm font-bold text-black">
                                            REG-{event.id}-STUDENT
                                        </div>
                                    </div>
                                    <div className="text-center">
                                        <p className="font-bold text-lg">{event.title}</p>
                                        <p className="text-muted-foreground">{event.date} • {event.time}</p>
                                    </div>
                                </div>
                            </DialogContent>
                        </Dialog>
                        {/* <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                            Cancel
                        </Button> */}
                    </>
                )}

                {event.status === "attended" && (
                    <>
                        {event.isEvaluated ? (
                            <Button variant="outline" size="sm" className="flex-1">
                                View Certificate
                            </Button>
                        ) : (
                            <Button variant="default" size="sm" className="flex-1">
                                <Star className="mr-2 size-4" /> Evaluate
                            </Button>
                        )}
                    </>
                )}

                {event.status === "missed" && (
                    <p className="text-muted-foreground w-full text-center text-xs italic">
                        No actions available.
                    </p>
                )}
            </CardFooter>
        </Card>
    );

    const filteredEvents = activeTab === "upcoming" 
        ? mockEvents.filter(e => e.status === "upcoming")
        : mockEvents.filter(e => e.status !== "upcoming");

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Events" />
            
            <div className="flex flex-1 flex-col gap-6 p-4 md:p-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col gap-2">
                    <h2 className="text-3xl font-bold tracking-tight">My Events</h2>
                    <p className="text-muted-foreground">
                        Manage your registrations and view your event history.
                    </p>
                </div>

                <div className="flex gap-4 border-b pb-1">
                    <Button 
                        variant={activeTab === "upcoming" ? "default" : "ghost"} 
                        className="relative"
                        onClick={() => setActiveTab("upcoming")}
                    >
                        <Timer className="mr-2 h-4 w-4" />
                        Upcoming
                        {activeTab === "upcoming" && <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-primary" />}
                    </Button>
                    <Button 
                        variant={activeTab === "history" ? "default" : "ghost"} 
                        className="relative"
                        onClick={() => setActiveTab("history")}
                    >
                        <History className="mr-2 h-4 w-4" />
                        History
                        {activeTab === "history" && <div className="absolute -bottom-1 left-0 right-0 h-0.5 bg-primary" />}
                    </Button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredEvents.length > 0 ? (
                        filteredEvents.map(event => <EventCard key={event.id} event={event} />)
                    ) : (
                        <Card className="border-dashed col-span-full">
                            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                                <div className="mb-4 rounded-full bg-muted p-4">
                                    <Calendar className="h-8 w-8 text-muted-foreground" />
                                </div>
                                <p className="text-muted-foreground mb-4">
                                    {activeTab === "upcoming" ? "No upcoming events found." : "Your event history is empty."}
                                </p>
                                <Button variant="outline" asChild>
                                    <a href="/student/events" className="flex items-center">
                                        Browse Events
                                        <ChevronRight className="ml-1 h-4 w-4" />
                                    </a>
                                </Button>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}