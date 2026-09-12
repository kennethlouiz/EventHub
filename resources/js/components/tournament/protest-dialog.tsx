import React, { useState } from 'react';
import { useForm } from '@inertiajs/react';
import { ShieldAlert, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Badge } from '@/components/ui/badge';
import type { CompetitionProtest } from '@/types/models';

interface ProtestDialogProps {
    eventId: number;
    sportEventId?: number;
    culturalEventId?: number;
    sportMatchId?: number;
    gameName: string;
    existingProtests?: CompetitionProtest[];
    triggerText?: string;
    isOrganizer?: boolean;
}

export function ProtestDialog({
    eventId,
    sportEventId,
    culturalEventId,
    sportMatchId,
    gameName,
    existingProtests = [],
    triggerText = 'File Official Protest',
    isOrganizer = false,
}: ProtestDialogProps) {
    const [open, setOpen] = useState(false);
    const [selectedProtest, setSelectedProtest] = useState<CompetitionProtest | null>(null);

    const form = useForm({
        sport_event_id: sportEventId ?? null,
        cultural_event_id: culturalEventId ?? null,
        sport_match_id: sportMatchId ?? null,
        game_name: gameName,
        contested_decision: '',
        reason: '',
        fee_paid: false,
    });

    const statusForm = useForm({
        status: 'pending',
        adjudication_notes: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        form.post(`/organization/events/${eventId}/protests`, {
            onSuccess: () => {
                form.reset();
                setOpen(false);
            },
        });
    };

    const handleUpdateStatus = (protestId: number) => {
        statusForm.patch(`/organization/events/${eventId}/protests/${protestId}`, {
            onSuccess: () => {
                setSelectedProtest(null);
            },
        });
    };

    const statusBadgeVariant = (status: string) => {
        switch (status) {
            case 'upheld':
                return 'default';
            case 'dismissed':
                return 'destructive';
            case 'under_review':
                return 'secondary';
            default:
                return 'outline';
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-2 text-xs border-destructive/40 text-destructive hover:bg-destructive/10">
                    <ShieldAlert className="size-3.5" />
                    <span>{triggerText}</span>
                    {existingProtests.length > 0 && (
                        <Badge variant="destructive" className="ml-1 text-[10px] px-1.5 py-0 h-4">
                            {existingProtests.length}
                        </Badge>
                    )}
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
                <DialogHeader>
                    <div className="flex items-center gap-2">
                        <Badge variant="destructive" className="text-[10px] uppercase font-bold tracking-wider">
                            Rule 13 Official Protest
                        </Badge>
                    </div>
                    <DialogTitle className="text-lg font-bold">Adjudication Committee Protest Record</DialogTitle>
                    <DialogDescription className="text-xs leading-relaxed">
                        In all events, the decision of the referee and judges is final. In case of protest, a written contesting document must be submitted to the Adjudication Committee within <strong>six (6) hours</strong> after match conclusion along with the official <strong>Php 5,000.00</strong> protest fee.
                    </DialogDescription>
                </DialogHeader>

                {existingProtests.length > 0 && (
                    <div className="space-y-3 pt-2">
                        <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                            Logged Protests ({existingProtests.length})
                        </p>
                        <div className="space-y-2">
                            {existingProtests.map((protest) => (
                                <div key={protest.id} className="p-3 rounded-lg border bg-muted/30 text-xs space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <span className="font-semibold text-foreground">{protest.game_name}</span>
                                        <Badge variant={statusBadgeVariant(protest.status)} className="capitalize text-[10px]">
                                            {protest.status.replace('_', ' ')}
                                        </Badge>
                                    </div>
                                    <p className="text-muted-foreground"><strong>Decision Contested:</strong> {protest.contested_decision}</p>
                                    <p className="text-muted-foreground line-clamp-2"><strong>Grounds:</strong> {protest.reason}</p>
                                    <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                                        <span>Fee: Php {Number(protest.fee_amount).toLocaleString()} ({protest.fee_paid ? 'Paid' : 'Unpaid'})</span>
                                        <span>{new Date(protest.filed_at).toLocaleString()}</span>
                                    </div>

                                    {protest.adjudication_notes && (
                                        <div className="p-2 rounded bg-background border text-[11px] text-muted-foreground">
                                            <p className="font-semibold text-foreground">Adjudication Resolution:</p>
                                            <p>{protest.adjudication_notes}</p>
                                        </div>
                                    )}

                                    {isOrganizer && (
                                        <div className="pt-2 flex justify-end gap-2">
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                className="h-7 text-xs"
                                                onClick={() => {
                                                    setSelectedProtest(protest);
                                                    statusForm.setData({
                                                        status: protest.status,
                                                        adjudication_notes: protest.adjudication_notes ?? '',
                                                    });
                                                }}
                                            >
                                                Adjudicate
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {selectedProtest ? (
                    <div className="border rounded-lg p-3 bg-muted/40 space-y-3 pt-3">
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-semibold text-foreground">Resolve Protest #{selectedProtest.id}</span>
                            <Button size="sm" variant="ghost" className="h-6 text-xs" onClick={() => setSelectedProtest(null)}>Cancel</Button>
                        </div>
                        <div className="space-y-2">
                            <Label className="text-xs">Resolution Status</Label>
                            <select
                                className="w-full text-xs rounded-md border border-input bg-background p-2"
                                value={statusForm.data.status}
                                onChange={(e) => statusForm.setData('status', e.target.value)}
                            >
                                <option value="pending">Pending</option>
                                <option value="under_review">Under Review</option>
                                <option value="upheld">Upheld (Protest Granted)</option>
                                <option value="dismissed">Dismissed (Decision Stands)</option>
                            </select>
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">Adjudication Committee Resolution Notes</Label>
                            <Textarea
                                rows={3}
                                className="text-xs"
                                placeholder="Explain the findings and ruling of the Adjudication Committee..."
                                value={statusForm.data.adjudication_notes}
                                onChange={(e) => statusForm.setData('adjudication_notes', e.target.value)}
                            />
                        </div>
                        <Button
                            size="sm"
                            className="w-full h-8 text-xs"
                            disabled={statusForm.processing}
                            onClick={() => handleUpdateStatus(selectedProtest.id)}
                        >
                            Save Adjudication Ruling
                        </Button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} className="space-y-3 pt-2">
                        <p className="text-xs font-semibold uppercase text-muted-foreground tracking-wider">
                            Submit New Written Protest
                        </p>

                        <div className="space-y-1">
                            <Label htmlFor="game_name" className="text-xs">Event / Match Name</Label>
                            <Input
                                id="game_name"
                                value={form.data.game_name}
                                onChange={(e) => form.setData('game_name', e.target.value)}
                                className="text-xs h-8"
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="contested_decision" className="text-xs">Contested Decision / Call</Label>
                            <Input
                                id="contested_decision"
                                placeholder="e.g. Disputed point gap call in Round 2, illegal substitution in Set 3"
                                value={form.data.contested_decision}
                                onChange={(e) => form.setData('contested_decision', e.target.value)}
                                className="text-xs h-8"
                                required
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="reason" className="text-xs">Detailed Grounds & Supporting Evidence</Label>
                            <Textarea
                                id="reason"
                                rows={3}
                                placeholder="State clearly the specific official rule violated and the exact sequence of events..."
                                value={form.data.reason}
                                onChange={(e) => form.setData('reason', e.target.value)}
                                className="text-xs"
                                required
                            />
                        </div>

                        <div className="flex items-start gap-2.5 p-3 rounded-lg border border-amber-500/30 bg-amber-500/5">
                            <Checkbox
                                id="fee_paid"
                                checked={form.data.fee_paid}
                                onCheckedChange={(checked) => form.setData('fee_paid', Boolean(checked))}
                            />
                            <Label htmlFor="fee_paid" className="text-xs text-foreground cursor-pointer font-normal leading-tight">
                                <strong>Official Fee Verification:</strong> I certify that the required non-refundable <strong>Php 5,000.00</strong> protest fee has been deposited with the SASO / Adjudication Committee in accordance with Intramurals General Rule 13.
                            </Label>
                        </div>

                        <DialogFooter className="pt-2">
                            <Button type="submit" variant="destructive" size="sm" disabled={form.processing || !form.data.fee_paid}>
                                File Protest
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
