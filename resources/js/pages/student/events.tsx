import { Head, router, usePage } from '@inertiajs/react';
import { Search, Calendar, MapPin, Clock, Users, Filter, CheckCircle2 } from 'lucide-react';
import { useMemo, useState, useEffect } from 'react';

import { store as registerEvent } from '@/actions/App/Http/Controllers/Student/RegistrationController';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/app-layout';
import { formatEventDate, formatEventDateRange, formatEventTimeRange } from '@/lib/event-datetime';
import { getAllowedDepartmentCodes, getAllowedDepartmentLabels, getRegistrationBlockedReason, isDepartmentEligible, isEventCompleted, isRegistrationClosed } from '@/lib/event-registration';
import type { BreadcrumbItem, EventResource, RegistrationQuestionResource } from '@/types';

interface EventsProps {
    events: { data: EventResource[] };
}

type ModalView = 'details' | 'confirm-register';

type AnswerMap = Record<string, string>;
type AnswerErrors = Record<string, string>;

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Student', href: '/student/dashboard' },
    { title: 'Browse Events', href: '/student/events' },
];

const FALLBACK_IMAGE =
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&q=80&w=800';

function organizationName(event: EventResource): string {
    return event.organization?.name || 'CSPC Organization';
}

function eventQuestions(event: EventResource): RegistrationQuestionResource[] {
    return event.registration_questions ?? [];
}

function StudentInfoCard() {
    const { auth } = usePage().props;

    const yearSection = [auth.user.year_level, auth.user.section].filter(Boolean).join(' - ') || 'Not set';

    return (
        <div className="rounded-lg border border-sidebar-border bg-muted/30 p-4 space-y-4">
            <h4 className="font-semibold text-sm">Your Information</h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Name</p>
                    <p className="font-semibold">{auth.user.name}</p>
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Email</p>
                    <p className="font-semibold">{auth.user.email}</p>
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Student Number</p>
                    <p className="font-semibold">{auth.user.student_number || 'Not set'}</p>
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Department</p>
                    <p className="font-semibold">{auth.user.department || 'Not set'}</p>
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Course</p>
                    <p className="font-semibold">{auth.user.course || 'Not set'}</p>
                </div>
                <div className="space-y-1">
                    <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest">Year & Section</p>
                    <p className="font-semibold">{yearSection}</p>
                </div>
            </div>
        </div>
    );
}

function EventSummaryCard({ event }: { event: EventResource }) {
    return (
        <div className="rounded-xl border border-sidebar-border bg-muted/30 p-4 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <h4 className="font-semibold text-base leading-snug">{event.title}</h4>
                <Badge className="capitalize shrink-0">{event.category_label ?? event.category}</Badge>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-4 w-4 shrink-0 text-primary" />
                    <span>{formatEventDateRange(event.start_datetime, event.end_datetime)}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground">
                    <Clock className="h-4 w-4 shrink-0 text-primary" />
                    <span>{formatEventTimeRange(event.start_datetime, event.end_datetime)}</span>
                </div>
                <div className="flex items-center gap-2 text-muted-foreground sm:col-span-2">
                    <MapPin className="h-4 w-4 shrink-0 text-primary" />
                    <span>{event.venue ?? 'Venue TBA'}</span>
                </div>
                {event.fee != null && event.fee > 0 && (
                    <div className="flex items-center gap-2 text-muted-foreground sm:col-span-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-foreground">Fee</span>
                        <span className="font-semibold text-foreground">₱{event.fee.toFixed(2)}</span>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function Events({ events }: EventsProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState('all');
    const [selectedEvent, setSelectedEvent] = useState<EventResource | null>(null);
    const [modalView, setModalView] = useState<ModalView>('details');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [answers, setAnswers] = useState<AnswerMap>({});
    const [answerErrors, setAnswerErrors] = useState<AnswerErrors>({});

    const categories = useMemo(() => {
        const unique = new Set<string>();
        events.data.forEach((event) => unique.add(event.category));
        return ['all', ...Array.from(unique)];
    }, [events.data]);

    const filteredEvents = useMemo(() => {
        return events.data.filter((event) => {
            const query = searchQuery.toLowerCase();
            const matchesSearch =
                event.title.toLowerCase().includes(query) ||
                organizationName(event).toLowerCase().includes(query);
            const matchesCategory = selectedCategory === 'all' || event.category === selectedCategory;
            return matchesSearch && matchesCategory;
        });
    }, [events.data, searchQuery, selectedCategory]);

    const closeModal = () => {
        setSelectedEvent(null);
        setModalView('details');
        setIsSubmitting(false);
        setAnswers({});
        setAnswerErrors({});
    };

    const openEventDetails = (event: EventResource) => {
        setSelectedEvent(event);
        setModalView('details');
        setAnswers({});
        setAnswerErrors({});
    };

    const handleDialogOpenChange = (open: boolean) => {
        if (!open) {
            closeModal();
        }
    };

    const setAnswer = (questionId: number, value: string) => {
        setAnswers((current) => ({ ...current, [String(questionId)]: value }));
        setAnswerErrors((current) => {
            const next = { ...current };
            delete next[`answers.${questionId}`];

            return next;
        });
    };

    const validateAnswersClientSide = (event: EventResource): boolean => {
        const errors: AnswerErrors = {};

        for (const question of eventQuestions(event)) {
            const value = (answers[String(question.id)] ?? '').trim();

            if (question.is_required && value === '') {
                errors[`answers.${question.id}`] = 'This question is required.';
            }
        }

        setAnswerErrors(errors);

        return Object.keys(errors).length === 0;
    };

    const handleRegister = (event: EventResource) => {
        if (!validateAnswersClientSide(event)) {
            return;
        }

        setIsSubmitting(true);

        const payloadAnswers: AnswerMap = {};
        for (const question of eventQuestions(event)) {
            const value = (answers[String(question.id)] ?? '').trim();
            if (value !== '') {
                payloadAnswers[String(question.id)] = value;
            }
        }

        router.post(
            registerEvent.url(event.id),
            { answers: payloadAnswers },
            {
                preserveScroll: true,
                onSuccess: () => closeModal(),
                onError: (errors) => {
                    const next: AnswerErrors = {};
                    for (const [key, message] of Object.entries(errors)) {
                        if (key.startsWith('answers.')) {
                            next[key] = String(message);
                        }
                    }
                    setAnswerErrors(next);
                },
                onFinish: () => setIsSubmitting(false),
            },
        );
    };

    useEffect(() => {
        const interval = setInterval(() => {
            router.reload({ 
                only: ['events'],
                preserveScroll: true,
                preserveState: true,
            });
        }, 3000);

        return () => clearInterval(interval);
    }, []);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Browse Events" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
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
                            {categories.map((category) => (
                                <Badge
                                    key={category}
                                    variant={selectedCategory === category ? 'default' : 'outline'}
                                    className="cursor-pointer whitespace-nowrap px-4 py-1 capitalize"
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
                                        src={event.banner_image || FALLBACK_IMAGE}
                                        alt={event.title}
                                        className="object-cover w-full h-full"
                                    />
                                    <Badge className="absolute top-2 right-2 shadow-sm capitalize">{event.category_label ?? event.category}</Badge>
                                    {isEventCompleted(event) && (
                                        <Badge className="absolute bottom-2 right-2 bg-slate-600/95 text-white border-none shadow-sm">
                                            Completed
                                        </Badge>
                                    )}
                                    {getAllowedDepartmentCodes(event).length > 0 && (
                                        <div className="absolute bottom-2 left-2 flex max-w-[calc(100%-5.5rem)] flex-wrap gap-1">
                                            {getAllowedDepartmentCodes(event).map((code) => (
                                                <Badge
                                                    key={code}
                                                    className="bg-background/90 px-1.5 py-0 text-[10px] font-semibold tracking-wide text-foreground border border-sidebar-border shadow-sm"
                                                >
                                                    {code}
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                    {event.is_registered && (
                                        <Badge className="absolute top-2 left-2 bg-green-500/90 text-white border-none shadow-sm">
                                            <CheckCircle2 className="mr-1 size-3" /> Registered
                                        </Badge>
                                    )}
                                </div>
                                <CardHeader className="flex-1">
                                    <CardTitle className="line-clamp-2">{event.title}</CardTitle>
                                    <CardDescription className="font-medium text-primary">
                                        {organizationName(event)}
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3 font-medium">
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <Calendar className="h-4 w-4" />
                                        <span>{formatEventDateRange(event.start_datetime, event.end_datetime)}</span>
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <Clock className="h-4 w-4" />
                                        <span>{formatEventTimeRange(event.start_datetime, event.end_datetime)}</span>
                                    </div>
                                    <div className="flex items-center text-sm text-muted-foreground gap-2">
                                        <MapPin className="h-4 w-4" />
                                        <span>{event.venue ?? 'Venue TBA'}</span>
                                    </div>
                                </CardContent>
                                <CardFooter className="pt-0 pb-6 pr-6 pl-6">
                                    <Button className="w-full" variant="secondary" onClick={() => openEventDetails(event)}>
                                        View Details
                                    </Button>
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
                        <Button variant="outline" onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}>
                            Clear all filters
                        </Button>
                    </div>
                )}
            </div>

            <Dialog open={selectedEvent !== null} onOpenChange={handleDialogOpenChange}>
                <DialogContent className="sm:max-w-[600px] p-0 overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[90vh]">
                    {selectedEvent && modalView === 'details' && (
                        <>
                            {/* Wrap content in a scrollable div */}
                            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                <DialogHeader className="text-left">
                                    <div className="aspect-video w-full rounded-lg overflow-hidden mb-4 bg-muted">
                                        <img
                                            src={selectedEvent.banner_image || FALLBACK_IMAGE}
                                            alt={selectedEvent.title}
                                            className="w-full h-full object-cover transition-all hover:scale-105"
                                        />
                                    </div>
                                    <Badge className="w-fit mb-2 capitalize">{selectedEvent.category_label ?? selectedEvent.category}</Badge>
                                    {isEventCompleted(selectedEvent) && (
                                        <Badge className="w-fit mb-2 bg-slate-600 text-white border-none">
                                            Completed
                                        </Badge>
                                    )}
                                    {getAllowedDepartmentLabels(selectedEvent).length > 0 && (
                                        <div className="mb-2 flex flex-wrap gap-1.5">
                                            {getAllowedDepartmentLabels(selectedEvent).map((label) => (
                                                <Badge key={label} variant="outline" className="max-w-full whitespace-normal text-left font-normal">
                                                    {label}
                                                </Badge>
                                            ))}
                                        </div>
                                    )}
                                    <DialogTitle className="text-2xl sm:text-3xl leading-tight font-bold">
                                        {selectedEvent.title}
                                    </DialogTitle>
                                    <DialogDescription className="text-base font-medium text-primary">
                                        Hosted by {organizationName(selectedEvent)}
                                    </DialogDescription>
                                </DialogHeader>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-muted/30 p-4 rounded-xl border border-sidebar-border">
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="p-2 rounded-md bg-background border border-sidebar-border">
                                            <Calendar className="h-4 w-4 text-primary" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Date</span>
                                            <span className="font-medium">{formatEventDateRange(selectedEvent.start_datetime, selectedEvent.end_datetime)}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="p-2 rounded-md bg-background border border-sidebar-border">
                                            <Clock className="h-4 w-4 text-primary" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Time</span>
                                            <span className="font-medium">{formatEventTimeRange(selectedEvent.start_datetime, selectedEvent.end_datetime)}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="p-2 rounded-md bg-background border border-sidebar-border">
                                            <MapPin className="h-4 w-4 text-primary" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Location</span>
                                            <span className="font-medium underline decoration-primary/30 underline-offset-4">{selectedEvent.venue ?? 'Venue TBA'}</span>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 text-sm">
                                        <div className="p-2 rounded-md bg-background border border-sidebar-border">
                                            <Users className="h-4 w-4 text-primary" />
                                        </div>
                                        <div className="flex flex-col">
                                            <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Attendance</span>
                                            <span className="font-medium">
                                                {selectedEvent.registrations_count ?? 0}
                                                {selectedEvent.max_participants ? ` / ${selectedEvent.max_participants}` : ''} Registered
                                            </span>
                                        </div>
                                    </div>
                                    {selectedEvent.registration_deadline && (
                                        <div className="flex items-center gap-3 text-sm sm:col-span-2">
                                            <div className="p-2 rounded-md bg-background border border-sidebar-border">
                                                <Clock className="h-4 w-4 text-primary" />
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-xs text-muted-foreground uppercase font-bold tracking-wider">Registration Deadline</span>
                                                <span className="font-medium">{formatEventDate(selectedEvent.registration_deadline)}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                <div className="space-y-3">
                                    <h4 className="font-bold text-lg border-b pb-2 border-sidebar-border">About this event</h4>
                                    <p className="text-muted-foreground leading-relaxed whitespace-pre-wrap">
                                        {selectedEvent.description || 'No description provided.'}
                                    </p>
                                </div>
                            </div>

                            {/* Fixed footer with shadow for separation */}
                            <DialogFooter className="p-6 border-t bg-background/80 backdrop-blur-sm sm:flex-row gap-3">
                                <Button variant="outline" className="flex-1 order-2 sm:order-1 h-11" onClick={closeModal}>
                                    Close
                                </Button>
                                {!selectedEvent.is_registered && (
                                    isEventCompleted(selectedEvent) ? (
                                        <Button
                                            className="flex-1 order-1 sm:order-2 h-11 font-bold"
                                            disabled
                                        >
                                            Event Completed
                                        </Button>
                                    ) : isRegistrationClosed(selectedEvent) ? (
                                        <Button
                                            className="flex-1 order-1 sm:order-2 h-11 font-bold"
                                            disabled
                                        >
                                            Event Registration Ended
                                        </Button>
                                    ) : !isDepartmentEligible(selectedEvent) ? (
                                        <div className="flex-1 order-1 sm:order-2 space-y-2">
                                            <Button className="w-full h-11 font-bold" disabled>
                                                Registration Not Available
                                            </Button>
                                            <p className="text-xs text-muted-foreground text-center">
                                                {getRegistrationBlockedReason(selectedEvent)}
                                            </p>
                                        </div>
                                    ) : (
                                        <Button
                                            className="flex-1 order-1 sm:order-2 h-11 shadow-sm shadow-primary/20 font-bold"
                                            onClick={() => setModalView('confirm-register')}
                                        >
                                            Register for Event
                                        </Button>
                                    )
                                )}
                            </DialogFooter>
                        </>
                    )}

                    {selectedEvent && modalView === 'confirm-register' && (
                        <>
                            <div className="flex-1 overflow-y-auto p-6 space-y-6">
                                <DialogHeader className="text-left">
                                    <DialogTitle className="text-2xl">Confirm Registration</DialogTitle>
                                    <DialogDescription>
                                        Review your information before registering for this event.
                                    </DialogDescription>
                                </DialogHeader>

                                <EventSummaryCard event={selectedEvent} />

                                <div className="space-y-3">
                                    <h4 className="font-semibold text-sm">Confirm your details</h4>
                                    <StudentInfoCard />
                                </div>

                                {eventQuestions(selectedEvent).length > 0 && (
                                    <div className="space-y-4">
                                        <h4 className="font-semibold text-sm">Registration questions</h4>
                                        {eventQuestions(selectedEvent).map((question) => (
                                            <div key={question.id} className="space-y-2">
                                                <Label htmlFor={`answer-${question.id}`}>
                                                    {question.question_text}
                                                    {question.is_required ? (
                                                        <span className="text-destructive"> *</span>
                                                    ) : (
                                                        <span className="text-muted-foreground"> (optional)</span>
                                                    )}
                                                </Label>
                                                {question.type === 'multiple_choice' ? (
                                                    <Select
                                                        value={answers[String(question.id)] ?? ''}
                                                        onValueChange={(value) => setAnswer(question.id, value)}
                                                    >
                                                        <SelectTrigger id={`answer-${question.id}`} className="w-full">
                                                            <SelectValue placeholder="Select an option" />
                                                        </SelectTrigger>
                                                        <SelectContent>
                                                            {question.options.map((option) => (
                                                                <SelectItem key={option} value={option}>
                                                                    {option}
                                                                </SelectItem>
                                                            ))}
                                                        </SelectContent>
                                                    </Select>
                                                ) : (
                                                    <Textarea
                                                        id={`answer-${question.id}`}
                                                        value={answers[String(question.id)] ?? ''}
                                                        onChange={(e) => setAnswer(question.id, e.target.value)}
                                                        rows={3}
                                                        placeholder="Your answer"
                                                    />
                                                )}
                                                <InputError message={answerErrors[`answers.${question.id}`]} />
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <DialogFooter className="p-6 border-t bg-background/80 backdrop-blur-sm grid grid-cols-2 gap-3 w-full sm:justify-stretch">
                                <Button
                                    variant="outline"
                                    className="h-11"
                                    onClick={() => setModalView('details')}
                                    disabled={isSubmitting}
                                >
                                    Back
                                </Button>
                                <Button
                                    className="h-11 shadow-sm shadow-primary/20 font-bold"
                                    onClick={() => handleRegister(selectedEvent)}
                                    disabled={isSubmitting}
                                >
                                    {isSubmitting ? 'Registering...' : 'Confirm Registration'}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
