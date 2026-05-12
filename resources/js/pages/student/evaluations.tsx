import { Head } from '@inertiajs/react';
import { 
    Star, 
    ClipboardCheck, 
    MessageSquare, 
    History, 
    Calendar,
    // ChevronRight,
    Send,
    CheckCircle2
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
    DialogFooter
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { 
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { Textarea } from "@/components/ui/textarea";

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Student", href: "/student/dashboard" },
    { title: "Evaluations", href: "/student/evaluations" },
];

interface PendingEvaluation {
    id: string;
    title: string;
    organization: string;
    date: string;
}

interface CompletedEvaluation {
    id: string;
    title: string;
    date: string;
    rating: number;
    feedback: string;
}

const DUMMY_PENDING: PendingEvaluation[] = [
    {
        id: "1",
        title: "14th Bicol Youth Congress in Information Technology",
        organization: "Junior Philippine Computer Society",
        date: "April 20-21, 2026",
    },
    {
        id: "2",
        title: "Research Colloquium 2026",
        organization: "College of Computer Studies - Student Council",
        date: "February 12-13, 2026",
    },
];

const DUMMY_COMPLETED: CompletedEvaluation[] = [
    {
        id: "c1",
        title: "Web Dev Bootcamp",
        date: "March 15, 2026",
        rating: 5,
        feedback: "Excellent workshop! The hands-on sessions were very helpful.",
    },
    {
        id: "c2",
        title: "Leadership Workshop",
        date: "February 20, 2026",
        rating: 4,
        feedback: "Good speakers, but could have used more networking time.",
    },
];

export default function Evaluations() {
    const [selectedEvent, setSelectedEvent] = useState<PendingEvaluation | null>(null);
    const [rating, setRating] = useState(0);

    const StarRating = ({ value, onChange }: { value: number, onChange?: (v: number) => void }) => (
        <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((s) => (
                <Star 
                    key={s} 
                    className={`h-6 w-6 cursor-pointer transition-colors ${s <= value ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground"}`}
                    onClick={() => onChange?.(s)}
                />
            ))}
        </div>
    );

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Evaluations" />
            
            <div className="flex flex-1 flex-col gap-8 p-4 md:p-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col gap-2">
                    <h2 className="text-3xl font-bold tracking-tight">Evaluations</h2>
                    <p className="text-muted-foreground">
                        Provide feedback on events you`ve attended. Your input helps organizers improve!
                    </p>
                </div>

                <div className="space-y-6">
                    <div className="flex items-center gap-2">
                        <ClipboardCheck className="h-5 w-5 text-primary" />
                        <h3 className="text-xl font-semibold">Pending Evaluations</h3>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {DUMMY_PENDING.length > 0 ? (
                            DUMMY_PENDING.map((event) => (
                                <Card key={event.id} className="border-primary/20 bg-primary/5">
                                    <CardHeader className="pb-2">
                                        <CardTitle className="text-lg">{event.title}</CardTitle>
                                        <CardDescription>{event.organization} � {event.date}</CardDescription>
                                    </CardHeader>
                                    <CardFooter>
                                        <Dialog>
                                            <DialogTrigger asChild>
                                                <Button size="sm" onClick={() => setSelectedEvent(event)}>
                                                    Submit Feedback
                                                </Button>
                                            </DialogTrigger>
                                            <DialogContent className="sm:max-w-lg">
                                                <DialogHeader>
                                                    <DialogTitle>Evaluate Event</DialogTitle>
                                                    <DialogDescription>
                                                        Share your thoughts about \"{selectedEvent?.title}\"
                                                    </DialogDescription>
                                                </DialogHeader>
                                                <div className="space-y-6 py-4">
                                                    <div className="space-y-2">
                                                        <Label>Overall Experience</Label>
                                                        <StarRating value={rating} onChange={setRating} />
                                                    </div>
                                                    
                                                    <div className="grid grid-cols-2 gap-4">
                                                        <div className="space-y-2">
                                                            <Label>Speakers Quality</Label>
                                                            <Select defaultValue="excellent">
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Rating" />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="excellent">Excellent</SelectItem>
                                                                    <SelectItem value="good">Good</SelectItem>
                                                                    <SelectItem value="average">Average</SelectItem>
                                                                    <SelectItem value="poor">Poor</SelectItem>
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                        <div className="space-y-2">
                                                            <Label>Relevance</Label>
                                                            <Select defaultValue="very">
                                                                <SelectTrigger>
                                                                    <SelectValue placeholder="Relevance" />
                                                                </SelectTrigger>
                                                                <SelectContent>
                                                                    <SelectItem value="very">Very Relevant</SelectItem>
                                                                    <SelectItem value="somewhat">Somewhat</SelectItem>
                                                                    <SelectItem value="neutral">Neutral</SelectItem>
                                                                    <SelectItem value="unrelated">Unrelated</SelectItem>
                                                                </SelectContent>
                                                            </Select>
                                                        </div>
                                                    </div>

                                                    <div className="space-y-2">
                                                        <Label htmlFor="comments">Additional Comments</Label>
                                                        <Textarea 
                                                            id="comments" 
                                                            placeholder="What did you like most? What can be improved?" 
                                                            className="min-h-[100px]"
                                                        />
                                                    </div>
                                                </div>
                                                <DialogFooter>
                                                    <Button variant="outline" onClick={() => setSelectedEvent(null)}>Cancel</Button>
                                                    <Button type="submit">
                                                        <Send className="mr-2 h-4 w-4" />
                                                        Submit
                                                    </Button>
                                                </DialogFooter>
                                            </DialogContent>
                                        </Dialog>
                                    </CardFooter>
                                </Card>
                            ))
                        ) : (
                            <EmptyState message="No pending evaluations." icon={CheckCircle2} />
                        )}
                    </div>
                </div>

                <div className="space-y-6 pt-4 border-t">
                    <div className="flex items-center gap-2">
                        <History className="h-5 w-5 text-muted-foreground" />
                        <h3 className="text-xl font-semibold">Evaluation History</h3>
                    </div>

                    <div className="space-y-4">
                        {DUMMY_COMPLETED.map((evalItem) => (
                            <Card key={evalItem.id}>
                                <CardContent className="pt-6">
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                                        <div className="space-y-1">
                                            <h4 className="font-bold">{evalItem.title}</h4>
                                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                                                <Calendar className="h-4 w-4" />
                                                {evalItem.date}
                                            </div>
                                        </div>
                                        <div className="flex flex-col items-end gap-2">
                                            <StarRating value={evalItem.rating} />
                                            <Badge variant="secondary">Submitted</Badge>
                                        </div>
                                    </div>
                                    <div className="mt-4 p-3 bg-muted/30 rounded-lg italic text-sm text-muted-foreground flex gap-2">
                                        <MessageSquare className="h-4 w-4 shrink-0 mt-0.5" />
                                        \"{evalItem.feedback}\"
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}

function EmptyState({ message, icon: Icon }: { message: string, icon: any }) {
    return (
        <div className="col-span-full flex flex-col items-center justify-center py-12 text-center bg-muted/10 rounded-xl border border-dashed">
            <Icon className="h-8 w-8 text-muted-foreground mb-3 opacity-50" />
            <p className="text-muted-foreground">{message}</p>
        </div>
    );
}

