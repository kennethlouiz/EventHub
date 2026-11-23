import {
    Award,
    CheckCircle2,
    Crown,
    GitBranch,
    Medal,
    RotateCcw,
    Scale,
    Search,
    Shield,
    Sparkles,
    Swords,
    Trophy,
    Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

export interface PointTierGroup {
    id: string;
    name: string;
    maxPoints: number;
    badgeColor: string;
    events: string[];
    placements: Array<{
        label: string;
        points: number;
        icon?: string;
        highlight?: boolean;
    }>;
}

export const OFFICIAL_POINT_TIERS: PointTierGroup[] = [
    {
        id: 'tier-25',
        name: 'Major Team Sports & Martial Arts',
        maxPoints: 25,
        badgeColor: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
        events: ['Basketball', 'Volleyball', 'Athletics', 'Arnis', 'Taekwondo'],
        placements: [
            { label: 'Champion', points: 25, icon: '🥇', highlight: true },
            { label: '1st Runner-Up', points: 20, icon: '🥈' },
            { label: '2nd Runner-Up', points: 15, icon: '🥉' },
            { label: 'Participation', points: 5, icon: '🎖️' },
        ],
    },
    {
        id: 'tier-20',
        name: 'Racket Sports, Dance Groups, E-Games & Contests',
        maxPoints: 20,
        badgeColor: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
        events: [
            'Badminton',
            'Sepak Takraw',
            'Table Tennis',
            'Hip-Hop',
            'Folkdance',
            'Contemporary Dance',
            'E-Games',
            'Radio Drama',
            'Lawn Tennis',
            'Quiz Bowl/Academic Contest',
        ],
        placements: [
            { label: 'Champion', points: 20, icon: '🥇', highlight: true },
            { label: '1st Runner-Up', points: 15, icon: '🥈' },
            { label: '2nd Runner-Up', points: 10, icon: '🥉' },
            { label: 'Participation', points: 5, icon: '🎖️' },
        ],
    },
    {
        id: 'tier-5',
        name: 'Literary, Musical Solo & Visual Arts',
        maxPoints: 5,
        badgeColor: 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30',
        events: [
            'Extemporaneous Speaking',
            'Dagliang Talumpati',
            'Story Telling',
            'Pagkwekwento',
            'Pagsulat ng Sanaysay',
            'Essay Writing',
            'Pop Solo',
            'Kundiman',
            'Instrumental Solo',
            'Photography',
            'Charcoal Rendering',
            'Pencil Drawing',
            'On the Spot Poster Making',
            'Painting',
        ],
        placements: [
            { label: 'Champion', points: 5, icon: '🥇', highlight: true },
            { label: '1st Runner-Up', points: 4, icon: '🥈' },
            { label: '2nd Runner-Up', points: 3, icon: '🥉' },
            { label: 'Participation', points: 1, icon: '🎖️' },
        ],
    },
    {
        id: 'tier-8',
        name: 'Dance Sports, Vocal Duet & Mind Sports',
        maxPoints: 8,
        badgeColor: 'bg-purple-500/10 text-purple-500 border-purple-500/30',
        events: ['Dance Sports', 'Vocal Duet', 'Chess'],
        placements: [
            { label: 'Champion', points: 8, icon: '🥇', highlight: true },
            { label: '1st Runner-Up', points: 6, icon: '🥈' },
            { label: '2nd Runner-Up', points: 4, icon: '🥉' },
            { label: 'Participation', points: 2, icon: '🎖️' },
        ],
    },
    {
        id: 'tier-pageant',
        name: 'University Pageant',
        maxPoints: 8,
        badgeColor: 'bg-rose-500/10 text-rose-500 border-rose-500/30',
        events: ['Mr. and Ms. Intrams'],
        placements: [
            { label: 'Mr. and Ms. Intrams', points: 8, icon: '👑', highlight: true },
            { label: '1st Runner-Up', points: 7, icon: '🥈' },
            { label: '2nd Runner-Up', points: 6, icon: '🥉' },
            { label: '3rd Runner-Up', points: 5 },
            { label: '4th Runner-Up', points: 4 },
            { label: 'Participation', points: 2, icon: '🎖️' },
        ],
    },
];

export interface TournamentFormatItem {
    format: string;
    icon: typeof GitBranch;
    description: string;
    events: string[];
    badgeClass: string;
}

export const OFFICIAL_TOURNAMENT_FORMATS: TournamentFormatItem[] = [
    {
        format: 'Single Elimination',
        icon: Swords,
        description: 'Knockout bracket format. A single loss eliminates a team/athlete from championship contention.',
        events: ['Basketball', 'Volleyball', 'Sepak Takraw', 'Arnis', 'Taekwondo', 'Athletics'],
        badgeClass: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30',
    },
    {
        format: 'Double Elimination',
        icon: RotateCcw,
        description: 'Two-bracket system (Winners & Losers brackets). A team must lose two matches before elimination.',
        events: ['Badminton', 'Table Tennis', 'Lawn Tennis'],
        badgeClass: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30',
    },
    {
        format: 'Round Robin',
        icon: Users,
        description: 'All participants play against every other team/player. Points accumulated determine ranking.',
        events: ['Chess'],
        badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30',
    },
];

export function PointSystemAndFormatCard() {
    const [searchQuery, setSearchQuery] = useState('');
    const [activeTab, setActiveTab] = useState<'points' | 'formats'>('points');

    const filteredPointTiers = useMemo(() => {
        const query = searchQuery.trim().toLowerCase();
        if (!query) return OFFICIAL_POINT_TIERS;

        return OFFICIAL_POINT_TIERS.filter((tier) => {
            const matchesTierName = tier.name.toLowerCase().includes(query);
            const matchesEvent = tier.events.some((ev) => ev.toLowerCase().includes(query));
            return matchesTierName || matchesEvent;
        });
    }, [searchQuery]);

    return (
        <section id="point-system-and-format" className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-xs scroll-mt-24">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border/60 pb-4">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                            <Scale className="size-4" />
                        </div>
                        <h3 className="text-lg font-bold tracking-tight text-foreground">
                            Default Point System &amp; Competition Formats
                        </h3>
                    </div>
                    <p className="text-xs text-muted-foreground">
                        Default scoring breakdown and bracket mechanics for CSPC Intramurals. Individual events may use configured placement points.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-[11px] font-semibold text-muted-foreground bg-muted/30">
                        CSPC Intramurals Proposal
                    </Badge>
                </div>
            </div>

            {/* Tabs & Search */}
            <Tabs value={activeTab} onValueChange={(val) => setActiveTab(val as 'points' | 'formats')} className="w-full space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <TabsList className="bg-muted/60 p-1 rounded-xl h-9">
                        <TabsTrigger value="points" className="rounded-lg text-xs font-semibold px-3 py-1 gap-1.5">
                            <Trophy className="size-3.5" />
                            <span>Point System</span>
                        </TabsTrigger>
                        <TabsTrigger value="formats" className="rounded-lg text-xs font-semibold px-3 py-1 gap-1.5">
                            <GitBranch className="size-3.5" />
                            <span>Tournament Formats</span>
                        </TabsTrigger>
                    </TabsList>

                    {activeTab === 'points' && (
                        <div className="relative w-full sm:w-64">
                            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground" />
                            <Input
                                type="search"
                                placeholder="Search sports or contests..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="h-8 pl-8 text-xs rounded-lg"
                            />
                        </div>
                    )}
                </div>

                {/* TAB 1: POINT SYSTEM */}
                <TabsContent value="points" className="mt-0 space-y-3.5 animate-in fade-in duration-200">
                    {filteredPointTiers.length === 0 ? (
                        <div className="py-12 text-center text-muted-foreground border border-dashed rounded-xl p-6">
                            <Scale className="mx-auto size-8 text-muted-foreground/40 mb-2" />
                            <p className="text-sm font-medium">No event found matching &ldquo;{searchQuery}&rdquo;</p>
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="text-xs text-primary hover:underline mt-1 font-semibold"
                            >
                                Clear search
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {filteredPointTiers.map((tier) => (
                                <div
                                    key={tier.id}
                                    className="rounded-xl border border-border/80 bg-card/60 p-4 transition-all hover:border-border hover:bg-card/90"
                                >
                                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                                        {/* Events List (Col 7) */}
                                        <div className="lg:col-span-7 space-y-2.5 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <Badge
                                                    variant="outline"
                                                    className={cn('text-[11px] font-bold border', tier.badgeColor)}
                                                >
                                                    Up to {tier.maxPoints} pts
                                                </Badge>
                                                <h4 className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">
                                                    {tier.name}
                                                </h4>
                                            </div>

                                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                                                {tier.events.map((eventName) => (
                                                    <span
                                                        key={eventName}
                                                        className="inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium bg-muted/80 text-foreground border border-border/60"
                                                    >
                                                        {eventName}
                                                    </span>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Placements & Points Matrix (Col 5) */}
                                        <div className="lg:col-span-5 bg-muted/30 border border-border/60 rounded-xl p-3">
                                            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-2 flex items-center justify-between">
                                                <span>Placement</span>
                                                <span>Points</span>
                                            </p>
                                            <div className="space-y-1.5 text-xs">
                                                {tier.placements.map((p, idx) => (
                                                    <div
                                                        key={idx}
                                                        className={cn(
                                                            'flex items-center justify-between py-1 px-2 rounded-lg transition-colors',
                                                            p.highlight
                                                                ? 'bg-amber-500/10 font-bold text-amber-700 dark:text-amber-300'
                                                                : 'text-foreground hover:bg-muted/50',
                                                        )}
                                                    >
                                                        <span className="flex items-center gap-1.5">
                                                            {p.icon && <span>{p.icon}</span>}
                                                            <span>{p.label}</span>
                                                        </span>
                                                        <span
                                                            className={cn(
                                                                'font-black tabular-nums text-sm',
                                                                p.highlight
                                                                    ? 'text-amber-600 dark:text-amber-400'
                                                                    : 'text-foreground',
                                                            )}
                                                        >
                                                            {p.points}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground flex items-start gap-2.5">
                        <Award className="size-4 text-primary shrink-0 mt-0.5" />
                        <p className="leading-relaxed">
                            <strong className="text-foreground">Official Tally Rule:</strong> Points from all sport tournaments and cultural contests automatically accumulate into each college/department&apos;s overall standing score toward the General Championship.
                        </p>
                    </div>
                </TabsContent>

                {/* TAB 2: TOURNAMENT FORMATS */}
                <TabsContent value="formats" className="mt-0 space-y-4 animate-in fade-in duration-200">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                        {OFFICIAL_TOURNAMENT_FORMATS.map((item) => {
                            const IconComponent = item.icon;
                            return (
                                <Card
                                    key={item.format}
                                    className="border-border/80 bg-card/70 flex flex-col justify-between hover:border-primary/40 transition-all shadow-xs"
                                >
                                    <CardHeader className="p-4 pb-2 space-y-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <Badge
                                                variant="outline"
                                                className={cn('text-[11px] font-bold border', item.badgeClass)}
                                            >
                                                {item.format}
                                            </Badge>
                                            <div className="size-7 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
                                                <IconComponent className="size-4" />
                                            </div>
                                        </div>
                                        <CardTitle className="text-sm font-bold text-foreground">
                                            {item.format}
                                        </CardTitle>
                                        <CardDescription className="text-xs leading-relaxed">
                                            {item.description}
                                        </CardDescription>
                                    </CardHeader>

                                    <CardContent className="p-4 pt-2 border-t border-border/50 bg-muted/10 space-y-2">
                                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                            Events ({item.events.length})
                                        </p>
                                        <div className="flex flex-wrap gap-1">
                                            {item.events.map((ev) => (
                                                <span
                                                    key={ev}
                                                    className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-muted/80 text-foreground border border-border/60"
                                                >
                                                    {ev}
                                                </span>
                                            ))}
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>

                    {/* Official Format Table Comparison */}
                    <div className="overflow-x-auto rounded-xl border border-border bg-card">
                        <table className="w-full text-xs text-left">
                            <thead className="bg-muted/50 text-muted-foreground uppercase text-[10px] font-bold tracking-wider border-b border-border">
                                <tr>
                                    <th className="px-4 py-3 w-48">Format</th>
                                    <th className="px-4 py-3">Events / Categories</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border/60">
                                {OFFICIAL_TOURNAMENT_FORMATS.map((f) => (
                                    <tr key={f.format} className="hover:bg-muted/20 transition-colors">
                                        <td className="px-4 py-3 font-bold text-foreground align-top">
                                            <div className="flex items-center gap-1.5">
                                                <f.icon className="size-3.5 text-primary shrink-0" />
                                                <span>{f.format}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 text-muted-foreground leading-relaxed">
                                            <div className="flex flex-wrap gap-1">
                                                {f.events.map((ev) => (
                                                    <span
                                                        key={ev}
                                                        className="inline-block px-1.5 py-0.5 rounded bg-muted/60 text-foreground text-xs font-medium border border-border/40"
                                                    >
                                                        {ev}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </TabsContent>
            </Tabs>
        </section>
    );
}
