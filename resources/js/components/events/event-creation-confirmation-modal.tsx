import {
    ArrowLeft,
    Building2,
    Calendar,
    Check,
    CheckCircle2,
    Coins,
    FileText,
    Globe,
    Layers,
    MapPin,
    QrCode,
    Sparkles,
    Trophy,
    Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';

import { SiklabSelectionSummary } from '@/components/competition/siklab-category-selector';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { EventFormData } from '@/lib/event-form-sections';
import type { SiklabRulesCatalog } from '@/lib/siklab-rules';
import { swissTieLabels } from '@/lib/swiss';
import type { OrganizationSummary } from '@/types';

interface DeclaredTeamPreview {
    name: string;
    code?: string;
    color?: string;
    department?: string;
}

interface EventCreationConfirmationModalProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onConfirm: () => void;
    processing: boolean;
    data: EventFormData;
    departments?: Array<{
        code: string;
        label: string;
        programs?: Array<{ code: string; name: string }>;
    }>;
    organizations?: OrganizationSummary[];
    isCompetition?: boolean;
    declaredTeams?: DeclaredTeamPreview[];
    siklabRulesCatalog?: SiklabRulesCatalog;
    officialSportsTemplatesCount?: number;
    officialCulturalTemplatesCount?: number;
}

function formatDisplayDateTime(val: string | null | undefined): string {
    if (!val) return 'Not set';
    try {
        const d = new Date(val);
        if (isNaN(d.getTime())) return val;
        return d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    } catch {
        return val;
    }
}

export function EventCreationConfirmationModal({
    open,
    onOpenChange,
    onConfirm,
    processing,
    data,
    departments = [],
    organizations = [],
    isCompetition = false,
    declaredTeams = [],
    siklabRulesCatalog,
    officialSportsTemplatesCount = 0,
    officialCulturalTemplatesCount = 0,
}: EventCreationConfirmationModalProps) {
    const [bannerPreviewUrl, setBannerPreviewUrl] = useState<string | null>(null);

    useEffect(() => {
        if (data.banner_image && data.banner_image instanceof File) {
            const url = URL.createObjectURL(data.banner_image);
            setBannerPreviewUrl(url);
            return () => URL.revokeObjectURL(url);
        } else {
            setBannerPreviewUrl(null);
        }
    }, [data.banner_image]);

    // Resolve collaborating organization names
    const collaboratingOrgs = (data.collaborator_ids ?? [])
        .map((id) => organizations.find((o) => o.id === id)?.name)
        .filter(Boolean) as string[];

    // Resolve department labels
    const allowedDeptLabels = (data.allowed_departments ?? []).map((code) => {
        const found = departments.find((d) => d.code === code);
        return found ? `${found.label} (${code})` : code;
    });

    const isSports =
        data.competition_kind === 'sports' ||
        data.competition_kind === 'sports_and_cultural';
    const isCultural =
        data.competition_kind === 'cultural' ||
        data.competition_kind === 'sports_and_cultural';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto p-0 gap-0 border-border/80 shadow-2xl">
                {/* Header */}
                <DialogHeader className="p-6 pb-4 border-b border-border/60 bg-muted/20">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                            <CheckCircle2 className="h-5 w-5" />
                        </span>
                        <div>
                            <DialogTitle className="text-lg font-bold">
                                {isCompetition
                                    ? 'Review Competition Details'
                                    : 'Review Event Details'}
                            </DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                                Please double check your configured details before confirming creation.
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                {/* Body Content */}
                <div className="p-6 space-y-5 text-sm">
                    {/* Event Banner Preview (if provided) */}
                    {bannerPreviewUrl && (
                        <div className="relative overflow-hidden rounded-xl border border-border/80 bg-muted/30 aspect-[21/9] max-h-48 w-full shadow-inner">
                            <img
                                src={bannerPreviewUrl}
                                alt="Event banner preview"
                                className="h-full w-full object-cover"
                            />
                            <div className="absolute top-2 right-2">
                                <Badge className="bg-background/80 text-foreground backdrop-blur-md text-[10px]">
                                    Banner Attached
                                </Badge>
                            </div>
                        </div>
                    )}

                    {/* Title & Key Badges Card */}
                    <div className="rounded-xl border border-border/80 bg-card p-4 space-y-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className="capitalize text-xs font-medium">
                                {data.category}
                            </Badge>
                            {data.is_published ? (
                                <Badge className="bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 text-xs gap-1 font-medium">
                                    <Globe className="h-3 w-3" />
                                    Will Publish Immediately
                                </Badge>
                            ) : (
                                <Badge variant="secondary" className="text-xs font-medium">
                                    Will Save as Draft
                                </Badge>
                            )}
                            {data.restrict_departments ? (
                                <Badge className="bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20 text-xs font-medium">
                                    Exclusive Audience
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-xs text-muted-foreground font-medium">
                                    Open to All Students
                                </Badge>
                            )}
                            {data.has_fee ? (
                                <Badge className="bg-primary/10 text-primary border-primary/20 text-xs font-medium">
                                    Fee: ₱{data.fee || '0'}
                                </Badge>
                            ) : (
                                <Badge variant="outline" className="text-xs text-muted-foreground font-medium">
                                    Free Entry
                                </Badge>
                            )}
                        </div>

                        <h3 className="text-lg font-bold text-foreground tracking-tight">
                            {data.title || '(Untitled Event)'}
                        </h3>

                        {data.description ? (
                            <p className="text-xs text-muted-foreground line-clamp-2">
                                {data.description}
                            </p>
                        ) : (
                            <p className="text-xs text-muted-foreground italic">
                                No description provided.
                            </p>
                        )}
                    </div>

                    {/* Competition Specifics (if competition) */}
                    {isCompetition && (
                        <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
                            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                                <Trophy className="h-4 w-4" />
                                <span>Competition Architecture</span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">
                                        Ruleset & Guidelines:
                                    </span>
                                    <span className="font-semibold text-foreground">
                                        {data.competition_ruleset === 'cspc_intramurals_2025'
                                            ? 'SIKLAB Official Rules'
                                            : 'Custom Competition'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground block text-[11px]">
                                        Competition Suite:
                                    </span>
                                    <span className="font-semibold text-foreground capitalize">
                                        {data.competition_kind.replaceAll('_', ' ')}
                                    </span>
                                </div>
                                {data.competition_kind !== 'custom' && (
                                    <div>
                                        <span className="text-muted-foreground block text-[11px]">
                                            Overall Scoring:
                                        </span>
                                        <span className="font-semibold text-foreground">
                                            {data.overall_scoring_mode === 'medals'
                                                ? 'By Medals (Gold / Silver / Bronze)'
                                                : 'Placement-Based (Points)'}
                                        </span>
                                    </div>
                                )}
                            </div>

                            {/* Provisioned Templates Summary */}
                            {data.competition_ruleset === 'cspc_intramurals_2025' && !siklabRulesCatalog && (
                                <div className="rounded-lg border border-border/60 bg-background/60 p-2.5 text-xs">
                                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                                        <Layers className="h-3.5 w-3.5 text-primary" />
                                        <span>Selected SIKLAB Categories:</span>
                                    </div>
                                    <p className="mt-1 text-[11px] text-muted-foreground">
                                        {isSports && isCultural
                                            ? `${officialSportsTemplatesCount} Sports + ${officialCulturalTemplatesCount} Cultural categories selected to be provisioned with approved official rules & rosters.`
                                            : isSports
                                              ? `${officialSportsTemplatesCount} Sports categories selected to be provisioned.`
                                              : `${officialCulturalTemplatesCount} Cultural categories selected to be provisioned.`}
                                    </p>
                                </div>
                            )}

                            {data.competition_ruleset === 'cspc_intramurals_2025' && siklabRulesCatalog && (
                                <SiklabSelectionSummary
                                    catalog={siklabRulesCatalog}
                                    competitionKind={data.competition_kind}
                                    selection={{
                                        selected_sports: data.selected_sports ?? [],
                                        selected_culturals: data.selected_culturals ?? [],
                                    }}
                                />
                            )}

                            {/* Declared Participating Teams or Custom Categories Summary */}
                            {data.competition_kind === 'custom' ? (
                                <div className="space-y-1.5 pt-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium text-foreground">
                                            Configured Competition Categories:
                                        </span>
                                        <Badge variant="outline" className="text-[10px] font-mono">
                                            {data.culturals.length}{' '}
                                            {data.culturals.length === 1
                                                ? 'Category'
                                                : 'Categories'}
                                        </Badge>
                                    </div>
                                    <div className="flex flex-wrap gap-1.5">
                                        {data.culturals.map((cat, idx) => (
                                            <span
                                                key={idx}
                                                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground"
                                            >
                                                <span>
                                                    {cat.cultural_type.trim() ||
                                                        `Category #${idx + 1}`}
                                                </span>
                                                {cat.competition_format !== 'swiss' && cat.max_slots && (
                                                    <span className="font-mono text-[10px] text-muted-foreground">
                                                        ({cat.max_slots} slots)
                                                    </span>
                                                )}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="space-y-1.5 pt-1">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-medium text-foreground">
                                            Declared Participating Teams:
                                        </span>
                                        <Badge variant="outline" className="text-[10px] font-mono">
                                            {declaredTeams.length} {declaredTeams.length === 1 ? 'Team' : 'Teams'}
                                        </Badge>
                                    </div>

                                    {declaredTeams.length === 0 ? (
                                        <p className="text-xs text-amber-600 dark:text-amber-400 italic">
                                            No official teams declared yet. You will need to add teams later to schedule matches.
                                        </p>
                                    ) : (
                                        <div className="flex flex-wrap gap-1.5">
                                            {declaredTeams.map((team, idx) => (
                                                <span
                                                    key={`${team.name}-${idx}`}
                                                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground"
                                                >
                                                    <span
                                                        className="h-2 w-2 rounded-full shrink-0"
                                                        style={{
                                                            backgroundColor: team.color || '#3b82f6',
                                                        }}
                                                    />
                                                    <span>{team.name}</span>
                                                    {team.code && (
                                                        <span className="font-mono text-[10px] text-muted-foreground">
                                                            ({team.code})
                                                        </span>
                                                    )}
                                                </span>
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {isCompetition && data.competition_kind === 'custom' && <div className="space-y-3">
                        {data.culturals.map((category, index) => <div key={category.id ?? index} className="space-y-2 rounded-lg border p-3 text-sm">
                            <h4 className="font-semibold">{category.cultural_type || 'Category ' + (index + 1)} · {category.competition_format === 'swiss' ? 'Campus Swiss' : 'Judged'}</h4>
                            {category.competition_format === 'swiss' && category.swiss ? <>
                                <p>{category.swiss.round_count} rounds · Maximum {category.swiss.max_players || '—'} players</p>
                                <p>Win {category.swiss.win_points} / Draw {category.swiss.draw_points} / Loss {category.swiss.loss_points} / Pairing bye {category.swiss.bye_points}</p>
                                <p>Tie-breaks: {category.swiss.tie_breakers.map(key => swissTieLabels[key]).join(' → ') || 'Total points only'}</p>
                                {category.swiss.time_control && <p>Time control: {category.swiss.time_control}</p>}
                                {category.swiss.round_schedule.filter(s => s.scheduled_at || s.venue).map(s => <p key={s.number}>Round {s.number}: {s.scheduled_at ? formatDisplayDateTime(s.scheduled_at) : 'Time not set'}{s.venue ? ' · ' + s.venue : ''}</p>)}
                            </> : <p>{category.max_slots} allotted slots per judged entry · {category.rubrics?.length ?? 0} judging criteria</p>}
                            <p className="whitespace-pre-wrap text-muted-foreground">{category.rules_guidelines || 'Written rules required'}</p>
                        </div>)}
                    </div>}

                    {isCompetition && !data.competition_ruleset && data.competition_kind !== 'custom' && <div className="space-y-3">
                        <h4 className="text-sm font-semibold">Configured activities</h4>
                        {data.sports.map((sport, index) => <div key={sport.id ?? index} className="space-y-1 rounded-lg border p-3 text-sm">
                            <p className="font-semibold">{sport.sport_type} · {sport.bracket_format === 'swiss' ? 'Campus Swiss' : sport.bracket_format.replaceAll('_', ' ')}</p>
                            {sport.bracket_format === 'swiss' && sport.swiss && <>
                                <p>{sport.swiss.round_count} rounds · Maximum {sport.swiss.max_players || '—'} individual players</p>
                                <p>Win {sport.swiss.win_points} / Draw {sport.swiss.draw_points} / Loss {sport.swiss.loss_points} / Bye {sport.swiss.bye_points}</p>
                                <p>Tie-breaks: {sport.swiss.tie_breakers.map(key => swissTieLabels[key]).join(' → ') || 'Total points only'}</p>
                                {sport.swiss.time_control && <p>Time control: {sport.swiss.time_control}</p>}
                                {sport.swiss.round_schedule.filter(round => round.scheduled_at || round.venue).map(round => <p key={round.number}>Round {round.number}: {round.scheduled_at ? formatDisplayDateTime(round.scheduled_at) : 'Time not set'} · {round.venue}</p>)}
                            </>}
                            {sport.rules_guidelines && <p className="whitespace-pre-wrap text-muted-foreground">{sport.rules_guidelines}</p>}
                        </div>)}
                        {data.culturals.map((category, index) => <div key={category.id ?? index} className="space-y-1 rounded-lg border p-3 text-sm"><p className="font-semibold">{category.cultural_type}</p><p>{category.max_slots || 'Default'} student slots per entry · {category.rubrics?.length ?? 0} judging criteria</p><p className="whitespace-pre-wrap text-muted-foreground">{category.rules_guidelines}</p></div>)}
                    </div>}

                    {/* Schedule & Venue Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-1.5">
                            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                <Calendar className="h-4 w-4 text-primary" />
                                <span>Schedule</span>
                            </div>
                            <div className="space-y-1 text-xs">
                                <div>
                                    <span className="text-muted-foreground text-[11px] block">Start:</span>
                                    <span className="font-medium text-foreground">
                                        {formatDisplayDateTime(data.start_datetime)}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground text-[11px] block">End:</span>
                                    <span className="font-medium text-foreground">
                                        {formatDisplayDateTime(data.end_datetime)}
                                    </span>
                                </div>
                                {data.registration_deadline && (
                                    <div>
                                        <span className="text-muted-foreground text-[11px] block">Registration Deadline:</span>
                                        <span className="font-medium text-foreground">
                                            {formatDisplayDateTime(data.registration_deadline)}
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-1.5">
                            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                <MapPin className="h-4 w-4 text-primary" />
                                <span>Venue & Capacity</span>
                            </div>
                            <div className="space-y-1 text-xs">
                                <div>
                                    <span className="text-muted-foreground text-[11px] block">Venue:</span>
                                    <span className="font-medium text-foreground">
                                        {data.venue ? data.venue : 'TBA / Unspecified'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground text-[11px] block">Capacity Limit:</span>
                                    <span className="font-medium text-foreground">
                                        {data.max_participants
                                            ? `${data.max_participants} Participants`
                                            : 'Unlimited participants'}
                                    </span>
                                </div>
                                <div>
                                    <span className="text-muted-foreground text-[11px] block">Attendance:</span>
                                    <span className="font-medium text-foreground">
                                        {data.attendance_required
                                            ? 'Mandatory (QR Attendance Enabled)'
                                            : 'Optional Attendance'}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Audience & Exclusivity Details */}
                    {data.restrict_departments && (
                        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 space-y-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                                <Users className="h-4 w-4" />
                                <span>Restricted Department Audience</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {allowedDeptLabels.length > 0 ? (
                                    allowedDeptLabels.map((label, idx) => (
                                        <Badge
                                            key={idx}
                                            variant="secondary"
                                            className="text-xs bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/30 font-medium"
                                        >
                                            {label}
                                        </Badge>
                                    ))
                                ) : (
                                    <span className="text-xs text-muted-foreground italic">
                                        No specific departments selected yet.
                                    </span>
                                )}
                            </div>
                        </div>
                    )}

                    {/* Collaborating Organizations (if any) */}
                    {collaboratingOrgs.length > 0 && (
                        <div className="rounded-xl border border-border/80 bg-muted/20 p-3.5 space-y-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                                <Building2 className="h-4 w-4 text-primary" />
                                <span>Collaborating Organizations ({collaboratingOrgs.length})</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {collaboratingOrgs.map((name, idx) => (
                                    <Badge key={idx} variant="outline" className="text-xs">
                                        {name}
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Footer Actions */}
                <DialogFooter className="p-4 border-t border-border/60 bg-muted/20 sm:justify-between gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={processing}
                        className="gap-1.5 cursor-pointer"
                    >
                        <ArrowLeft className="h-4 w-4" /> Make Changes
                    </Button>

                    <Button
                        type="button"
                        onClick={onConfirm}
                        disabled={processing}
                        className="gap-2 cursor-pointer bg-primary text-primary-foreground font-semibold px-6 shadow-md hover:bg-primary/90"
                    >
                        <Check className="h-4 w-4 stroke-[3]" />
                        {processing
                            ? 'Creating...'
                            : isCompetition
                              ? 'Confirm & Create Competition'
                              : 'Confirm & Create Event'}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
