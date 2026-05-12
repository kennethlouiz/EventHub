import { Head, usePage } from '@inertiajs/react';
import { 
    ClipboardCheck, 
    Star, 
    TrendingUp, 
    Users, 
    Filter, 
    Download, 
    MessageSquare,
    ChevronDown,
    Search,
    ThumbsUp,
    Award,
    ArrowLeft,
    Calendar,
    ChevronRight,
    BarChart3
} from 'lucide-react';
import { useState } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from '@/components/ui/input';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { cn } from "@/lib/utils";
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Evaluation Results', href: '/organization/evaluations' },
];

const mockEvents = [
    { 
        id: 1, 
        title: 'Tech Innovation Summit 2026', 
        date: 'April 15, 2026', 
        totalEvaluations: 124, 
        avgRating: 4.9,
        status: 'Completed',
        image: '' 
    },
    { 
        id: 2, 
        title: 'Sportsfest 2026', 
        date: 'March 20, 2026', 
        totalEvaluations: 85, 
        avgRating: 4.5,
        status: 'Completed',
        image: '' 
    },
    { 
        id: 3, 
        title: 'Career Development Workshop', 
        date: 'February 10, 2026', 
        totalEvaluations: 42, 
        avgRating: 4.7,
        status: 'Completed',
        image: '' 
    },
];

const mockEvaluations = [
    { id: 1, name: 'John', rating: 5, comment: 'The event was well-organized and the speakers were very engaging. Looking forward to more!', time: '2 hours ago', eventId: 1 },
    { id: 2, name: 'Robert', rating: 4, comment: 'Great content, but the venue was a bit crowded. Overall a good experience.', time: '5 hours ago', eventId: 2 },
    { id: 3, name: 'Rose', rating: 5, comment: 'Excellent workshop! I learned a lot of practical skills that I can apply immediately.', time: '1 day ago', eventId: 1 },
];

const categories = [
    { name: 'Content Quality', rating: 4.8, count: 124 },
    { name: 'Organization', rating: 4.6, count: 124 },
    { name: 'Speaker Engagement', rating: 4.9, count: 124 },
    { name: 'Venue & Logistics', rating: 4.2, count: 124 },
];

export default function Evaluations() {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const [selectedEventId, setSelectedEventId] = useState<number | null>(null);

    const selectedEvent = mockEvents.find(e => e.id === selectedEventId);
    const filteredEvaluations = mockEvaluations.filter(e => e.eventId === selectedEventId);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Evaluation Results" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {!selectedEventId ? (
                    <>
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <h2 className="text-2xl font-bold tracking-tight">Evaluation Results</h2>
                                <p className="text-muted-foreground">Select an event to view detailed participant feedback.</p>
                            </div>
                            <div className="relative w-64 hidden md:block">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input className="pl-9 h-10 rounded-xl" placeholder="Search events..." />
                            </div>
                        </div>

                        {/* Event Cards Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {mockEvents.map((event) => (
                                <Card 
                                    key={event.id} 
                                    className="border-sidebar-border shadow-sm hover:shadow-md transition-all cursor-pointer group overflow-hidden flex flex-col"
                                    onClick={() => setSelectedEventId(event.id)}
                                >
                                    <div className={cn("h-32 w-full relative overflow-hidden", deptColors.iconBg)}>
                                        <div className="absolute inset-0 bg-grid-white/5" />
                                        <div className="absolute inset-0 flex items-center justify-center">
                                            <BarChart3 className={cn("h-12 w-12 opacity-20", deptColors.iconText)} />
                                        </div>
                                        <div className="absolute top-3 right-3">
                                            <Badge className="bg-background/80 backdrop-blur-sm text-foreground border-none">
                                                {event.status}
                                            </Badge>
                                        </div>
                                    </div>
                                    <CardContent className="p-6 flex-1 flex flex-col">
                                        <div className="flex-1 space-y-2">
                                            <h3 className="font-bold text-lg group-hover:text-primary transition-colors">{event.title}</h3>
                                            <div className="flex items-center gap-4 text-xs text-muted-foreground">
                                                <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" /> {event.date}</span>
                                                <span className="flex items-center gap-1"><MessageSquare className="h-3.5 w-3.5" /> {event.totalEvaluations}</span>
                                            </div>
                                        </div>
                                        <div className="pt-4 mt-4 border-t flex items-center justify-between">
                                            <div className="flex items-center gap-1">
                                                <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
                                                <span className="font-bold text-sm">{event.avgRating}</span>
                                                <span className="text-xs text-muted-foreground">/ 5.0</span>
                                            </div>
                                            <Button variant="ghost" size="sm" className="h-8 gap-1 rounded-lg text-xs font-bold">
                                                View Results <ChevronRight className="h-3 w-3" />
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    </>
                ) : (
                    <>
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    className="rounded-full h-10 w-10 hover:bg-muted"
                                    onClick={() => setSelectedEventId(null)}
                                >
                                    <ArrowLeft className="h-5 w-5" />
                                </Button>
                                <div>
                                    <h2 className="text-2xl font-bold tracking-tight">{selectedEvent?.title}</h2>
                                    <p className="text-muted-foreground">Detailed evaluation breakdown and feedback.</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" className="rounded-xl gap-2">
                                    <Download className="h-4 w-4" /> Export Results
                                </Button>
                                <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                                    <Filter className="h-4 w-4" /> Filter Feedback
                                </Button>
                            </div>
                        </div>

                        {/* Summary Stats (NPS Removed) */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className={`p-3 rounded-2xl ${deptColors.iconBg}`}>
                                        <Star className={`h-6 w-6 ${deptColors.iconText}`} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Avg. Rating</p>
                                        <p className="text-2xl font-black">{selectedEvent?.avgRating}/5.0</p>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className="p-3 rounded-2xl bg-green-500/10">
                                        <MessageSquare className="h-6 w-6 text-green-500" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Feedback</p>
                                        <p className="text-2xl font-black">{selectedEvent?.totalEvaluations}</p>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className="p-3 rounded-2xl bg-blue-500/10">
                                        <Users className="h-6 w-6 text-blue-500" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Response Rate</p>
                                        <p className="text-2xl font-black">82%</p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                            {/* Left Column: Category Breakdown */}
                            <div className="space-y-6">
                                <Card className="border-sidebar-border shadow-sm">
                                    <CardHeader className="border-b py-4">
                                        <CardTitle className="text-sm flex items-center gap-2">
                                            <Award className="h-4 w-4 text-primary" /> Category Ratings
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        {categories.map((cat, i) => (
                                            <div key={i} className="space-y-2">
                                                <div className="flex items-center justify-between text-sm">
                                                    <span className="font-medium">{cat.name}</span>
                                                    <span className="font-bold">{cat.rating}</span>
                                                </div>
                                                <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                                    <div 
                                                        className={`h-full ${deptColors.iconBg.replace('/10', '')} ${deptColors.iconText.replace('text-', 'bg-')}`} 
                                                        style={{ width: `${(cat.rating / 5) * 100}%` }} 
                                                    />
                                                </div>
                                                <p className="text-[10px] text-muted-foreground italic text-right">{cat.count} responses</p>
                                            </div>
                                        ))}
                                    </CardContent>
                                </Card>

                                <Card className="border-sidebar-border shadow-sm bg-primary/5 border-primary/10">
                                    <CardContent className="p-6 space-y-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-primary rounded-lg">
                                                <ThumbsUp className="h-4 w-4 text-primary-foreground" />
                                            </div>
                                            <h4 className="font-bold">Recommendation</h4>
                                        </div>
                                        <p className="text-xs text-muted-foreground leading-relaxed">
                                            Based on feedback, participants highly valued the speaker engagement. Consider allocating more time for Q&A in future sessions.
                                        </p>
                                    </CardContent>
                                </Card>
                            </div>

                            {/* Right Column: Recent Feedback */}
                            <div className="lg:col-span-2 space-y-6">
                                <Card className="border-sidebar-border shadow-sm">
                                    <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                                        <div>
                                            <CardTitle className="text-md flex items-center gap-2">
                                                <MessageSquare className="h-5 w-5 text-primary" /> Participant Feedback
                                            </CardTitle>
                                            <CardDescription>Qualitative responses for this event.</CardDescription>
                                        </div>
                                        <div className="relative w-48 hidden md:block">
                                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                                            <Input className="pl-8 h-8 text-xs rounded-lg" placeholder="Search comments..." />
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <div className="divide-y divide-sidebar-border/50">
                                            {filteredEvaluations.length > 0 ? filteredEvaluations.map((evalItem) => (
                                                <div key={evalItem.id} className="p-6 space-y-3 hover:bg-muted/30 transition-colors">
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <Avatar className="h-8 w-8">
                                                                <AvatarFallback className="text-[10px] font-bold bg-primary/10 text-primary">
                                                                    {evalItem.name.substring(0, 1)}
                                                                </AvatarFallback>
                                                            </Avatar>
                                                            <div>
                                                                <p className="text-sm font-bold leading-none">{evalItem.name}</p>
                                                                <p className="text-[10px] text-muted-foreground mt-1">{evalItem.time}</p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-0.5">
                                                            {[...Array(5)].map((_, i) => (
                                                                <Star 
                                                                    key={i} 
                                                                    className={`h-3 w-3 ${i < evalItem.rating ? 'text-yellow-500 fill-yellow-500' : 'text-muted-foreground/30'}`} 
                                                                />
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <p className="text-sm text-muted-foreground leading-relaxed">
                                                        "{evalItem.comment}"
                                                    </p>
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="outline" className="text-[10px] h-5">Verified Participant</Badge>
                                                        <Button variant="ghost" size="sm" className="h-5 text-[10px] px-2 hover:bg-primary/10 hover:text-primary">
                                                            Reply to Feedback
                                                        </Button>
                                                    </div>
                                                </div>
                                            )) : (
                                                <div className="p-12 text-center space-y-2">
                                                    <MessageSquare className="h-8 w-8 text-muted-foreground/30 mx-auto" />
                                                    <p className="text-sm text-muted-foreground font-medium">No feedback comments for this event yet.</p>
                                                </div>
                                            )}
                                        </div>
                                        {filteredEvaluations.length > 0 && (
                                            <div className="p-4 border-t text-center">
                                                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-primary">
                                                    View all feedback responses
                                                </Button>
                                            </div>
                                        )}
                                    </CardContent>
                                </Card>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </AppLayout>
    );
}
