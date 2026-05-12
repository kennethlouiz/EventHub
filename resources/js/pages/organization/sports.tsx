import { Head, usePage } from '@inertiajs/react';
import {
    Trophy,
    Activity,
    Users,
    ChevronRight,
    Filter,
    Calendar,
    Gamepad2,
    BarChart3,
    ArrowLeft,
    Settings2,
    LayoutGrid,
    History,
    Sword
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { getDepartmentColors } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';
import { cn } from '@/lib/utils';

const mockTournaments = [
    {
        id: 1,
        name: 'Men\'s Basketball Intramurals',
        category: 'Ball Games',
        status: 'Active',
        teams: 8,
        progress: 65,
        description: 'Annual university-wide basketball tournament for male students.',
        startDate: '2026-04-01',
        endDate: '2026-04-30',
    },
    {
        id: 2,
        name: 'Women\'s Volleyball Cup',
        category: 'Ball Games',
        status: 'Upcoming',
        teams: 6,
        progress: 0,
        description: 'Inter-departmental volleyball competition for female students.',
        startDate: '2026-05-15',
        endDate: '2026-05-25',
    },
    {
        id: 3,
        name: 'E-Sports: Valorant Championship',
        category: 'E-Sports',
        status: 'Draft',
        teams: 16,
        progress: 0,
        description: 'Competitive tactical shooter tournament for all departments.',
        startDate: '2026-06-10',
        endDate: '2026-06-15',
    },
];

const mockTeams = [
    { id: 1, name: 'CCS Tech Titans', department: 'CCS', members: 12, seed: 1 },
    { id: 2, name: 'CEA Iron Eagles', department: 'CEA', members: 12, seed: 2 },
    { id: 3, name: 'CAS Blue Sentinels', department: 'CAS', members: 12, seed: 3 },
    { id: 4, name: 'CHS Health Warriors', department: 'CHS', members: 12, seed: 4 },
    { id: 5, name: 'CTHBM Business Bulls', department: 'CTHBM', members: 12, seed: 5 },
    { id: 6, name: 'CTDE Future Mentors', department: 'CTDE', members: 12, seed: 6 },
];

const mockMatches = [
    { id: 1, teamA: 'CCS Tech Titans', teamB: 'CEA Iron Eagles', time: '2:00 PM', date: '2026-04-28', court: 'Court A', status: 'Scheduled', scoreA: null, scoreB: null },
    { id: 2, teamA: 'CAS Blue Sentinels', teamB: 'CHS Health Warriors', time: '4:00 PM', date: '2026-04-28', court: 'Court B', status: 'In Progress', scoreA: 45, scoreB: 42 },
    { id: 3, teamA: 'CTHBM Business Bulls', teamB: 'CTDE Future Mentors', time: '10:00 AM', date: '2026-04-29', court: 'Court A', status: 'Completed', scoreA: 88, scoreB: 76 },
];

export default function Sports() {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const [selectedTournamentId, setSelectedTournamentId] = useState<number | null>(null);

    const selectedTournament = mockTournaments.find(t => t.id === selectedTournamentId);

    const breadcrumbs: BreadcrumbItem[] = [
        { title: 'Organization', href: '/organization/dashboard' },
        { title: 'Tournament Manager', href: '/organization/sports' },
        ...(selectedTournament ? [{ title: selectedTournament.name, href: '#' }] : []),
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={selectedTournament ? `${selectedTournament.name} - Manager` : "Tournament Manager"} />
            
            <div className="flex flex-1 flex-col gap-8 p-6 max-w-7xl mx-auto w-full">
                {!selectedTournamentId ? (
                    <>
                        {/* Selection View Header */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-sidebar-border pb-8">
                            <div className="flex items-center gap-4">
                                <div className={cn("p-3 rounded-xl text-white shadow-lg shadow-primary/20", deptColors?.className || 'bg-primary')}>
                                    <Trophy className="h-8 w-8" />
                                </div>
                                <div>
                                    <h2 className="text-3xl font-bold tracking-tight">Sports Tournament Manager</h2>
                                    <p className="text-muted-foreground text-lg">Manage brackets, teams, and schedules for {auth.user.department} sports events.</p>
                                </div>
                            </div>
                            <Button className="rounded-xl shadow-lg shadow-primary/20">
                                <Gamepad2 className="mr-2 h-4 w-4" />
                                Setup New Tournament
                            </Button>
                        </div>

                        {/* Quick Stats */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            {[
                                { label: 'Active Tournaments', value: '2', icon: Trophy, color: 'text-yellow-500', bg: 'bg-yellow-500/10' },
                                { label: 'Total Teams', value: '24', icon: Users, color: 'text-blue-500', bg: 'bg-blue-500/10' },
                                { label: 'Scheduled Matches', value: '12', icon: Calendar, color: 'text-green-500', bg: 'bg-green-500/10' },
                                { label: 'Live Brackets', value: '4', icon: BarChart3, color: 'text-purple-500', bg: 'bg-purple-500/10' },
                            ].map((stat, i) => (
                                <Card key={i} className="border-sidebar-border/50 shadow-sm">
                                    <CardContent className="p-6 flex items-center justify-between">
                                        <div>
                                            <p className="text-sm font-medium text-muted-foreground">{stat.label}</p>
                                            <p className="text-2xl font-bold mt-1">{stat.value}</p>
                                        </div>
                                        <div className={cn("p-2 rounded-lg", stat.bg)}>
                                            <stat.icon className={cn("h-6 w-6", stat.color)} />
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>

                        {/* Tournament Grid */}
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xl font-bold">Your Tournaments</h3>
                                <Button variant="outline" size="sm" className="rounded-lg">
                                    <Filter className="mr-2 h-4 w-4" />
                                    Filter
                                </Button>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {mockTournaments.map((t) => (
                                    <Card 
                                        key={t.id} 
                                        className="group cursor-pointer hover:border-primary/40 transition-all hover:shadow-md border-sidebar-border/50"
                                        onClick={() => setSelectedTournamentId(t.id)}
                                    >
                                        <CardHeader className="pb-4">
                                            <div className="flex items-center justify-between mb-2">
                                                <Badge variant={t.status === 'Active' ? 'default' : 'secondary'} className="text-[10px] uppercase">
                                                    {t.status}
                                                </Badge>
                                                <span className="text-xs text-muted-foreground font-medium">{t.category}</span>
                                            </div>
                                            <CardTitle className="text-lg group-hover:text-primary transition-colors">{t.name}</CardTitle>
                                            <CardDescription className="line-clamp-2 mt-2">{t.description}</CardDescription>
                                        </CardHeader>
                                        <CardContent className="space-y-4">
                                            <div className="flex items-center justify-between text-sm">
                                                <span className="flex items-center gap-1.5 text-muted-foreground">
                                                    <Users className="h-4 w-4" />
                                                    {t.teams} Teams
                                                </span>
                                                <span className="font-bold">{t.progress}% Complete</span>
                                            </div>
                                            <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                                                <div 
                                                    className={cn("h-full transition-all duration-500", deptColors?.className || 'bg-primary')}
                                                    style={{ width: `${t.progress}%` }} 
                                                />
                                            </div>
                                            <Button variant="ghost" className="w-full group-hover:bg-primary/5 group-hover:text-primary rounded-xl text-xs font-bold">
                                                Manage Tournament <ChevronRight className="ml-2 h-4 w-4" />
                                            </Button>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </div>
                    </>
                ) : (
                    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                        {/* Detailed View Header */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-sidebar-border pb-8">
                            <div className="flex items-center gap-4">
                                <Button 
                                    variant="ghost" 
                                    size="icon" 
                                    onClick={() => setSelectedTournamentId(null)}
                                    className="rounded-xl hover:bg-primary/5 hover:text-primary"
                                >
                                    <ArrowLeft className="h-5 w-5" />
                                </Button>
                                <div>
                                    <div className="flex items-center gap-3 mb-1">
                                        <h2 className="text-2xl font-bold tracking-tight">{selectedTournament?.name}</h2>
                                        <Badge variant="default" className={cn("text-[10px] uppercase", deptColors?.className || 'bg-primary')}>
                                            {selectedTournament?.status}
                                        </Badge>
                                    </div>
                                    <p className="text-muted-foreground">{selectedTournament?.category} • {selectedTournament?.startDate} to {selectedTournament?.endDate}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" className="rounded-xl gap-2">
                                    <Settings2 className="h-4 w-4" /> Settings
                                </Button>
                                <Button className={cn("rounded-xl gap-2 shadow-lg", deptColors?.className || 'bg-primary')}>
                                    <Gamepad2 className="h-4 w-4" /> Update Status
                                </Button>
                            </div>
                        </div>

                        {/* Management Tabs */}
                        <Tabs defaultValue="matching" className="w-full">
                            <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 mb-8 bg-muted/50 p-1 rounded-xl h-auto">
                                <TabsTrigger value="matching" className="rounded-lg py-2.5 gap-2 data-[state=active]:shadow-sm">
                                    <Users className="h-4 w-4" /> Teams & Matching
                                </TabsTrigger>
                                <TabsTrigger value="scheduling" className="rounded-lg py-2.5 gap-2 data-[state=active]:shadow-sm">
                                    <Calendar className="h-4 w-4" /> Scheduling
                                </TabsTrigger>
                                <TabsTrigger value="brackets" className="rounded-lg py-2.5 gap-2 data-[state=active]:shadow-sm">
                                    <LayoutGrid className="h-4 w-4" /> Brackets
                                </TabsTrigger>
                                <TabsTrigger value="results" className="rounded-lg py-2.5 gap-2 data-[state=active]:shadow-sm">
                                    <Activity className="h-4 w-4" /> Results & Scoring
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="matching" className="space-y-6 mt-0">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold">Participating Teams</h3>
                                        <p className="text-sm text-muted-foreground">Manage team rosters and automate matching.</p>
                                    </div>
                                    <Button className="rounded-xl gap-2">
                                        <Sword className="h-4 w-4" /> Automated Team Matching
                                    </Button>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                    {mockTeams.map((team) => (
                                        <Card key={team.id} className="border-sidebar-border/50 shadow-sm">
                                            <CardContent className="p-4 flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold">
                                                        {team.name.charAt(0)}
                                                    </div>
                                                    <div>
                                                        <p className="font-bold text-sm">{team.name}</p>
                                                        <p className="text-[10px] text-muted-foreground uppercase tracking-wider">{team.department} • {team.members} Members</p>
                                                    </div>
                                                </div>
                                                <Badge variant="outline" className="h-6">Seed #{team.seed}</Badge>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </TabsContent>

                            <TabsContent value="scheduling" className="space-y-6 mt-0">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold">Game Schedule</h3>
                                        <p className="text-sm text-muted-foreground">Manage match timings and court assignments.</p>
                                    </div>
                                    <Button variant="outline" className="rounded-xl gap-2">
                                        <Calendar className="h-4 w-4" /> Auto-Generate Schedule
                                    </Button>
                                </div>
                                <div className="space-y-4">
                                    {mockMatches.map((match) => (
                                        <Card key={match.id} className="border-sidebar-border/50 shadow-sm overflow-hidden">
                                            <div className="flex flex-col md:flex-row md:items-center">
                                                <div className="p-4 bg-muted/30 md:w-48 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-sidebar-border">
                                                    <p className="text-sm font-bold">{match.date}</p>
                                                    <p className="text-xs text-muted-foreground">{match.time}</p>
                                                    <Badge variant="outline" className="mt-2 text-[10px]">{match.court}</Badge>
                                                </div>
                                                <div className="flex-1 p-6 flex items-center justify-center gap-8">
                                                    <div className="text-center flex-1">
                                                        <p className="font-bold">{match.teamA}</p>
                                                        <p className="text-[10px] text-muted-foreground uppercase">Team A</p>
                                                    </div>
                                                    <div className="flex flex-col items-center gap-1">
                                                        <span className="text-xs font-black text-muted-foreground/30 italic">VS</span>
                                                        <Badge variant={match.status === 'Completed' ? 'secondary' : 'default'} className="text-[9px] uppercase">
                                                            {match.status}
                                                        </Badge>
                                                    </div>
                                                    <div className="text-center flex-1">
                                                        <p className="font-bold">{match.teamB}</p>
                                                        <p className="text-[10px] text-muted-foreground uppercase">Team B</p>
                                                    </div>
                                                </div>
                                                <div className="p-4 flex md:flex-col gap-2 justify-center border-t md:border-t-0 md:border-l border-sidebar-border">
                                                    <Button variant="ghost" size="sm" className="text-xs h-8">Edit</Button>
                                                    <Button variant="ghost" size="sm" className="text-xs h-8 text-red-500 hover:text-red-600">Cancel</Button>
                                                </div>
                                            </div>
                                        </Card>
                                    ))}
                                </div>
                            </TabsContent>

                            <TabsContent value="brackets" className="space-y-6 mt-0">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold">Tournament Bracket</h3>
                                        <p className="text-sm text-muted-foreground">Visual representation of the tournament flow.</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" className="rounded-lg">Single Elimination</Button>
                                        <Button variant="outline" size="sm" className="rounded-lg">Double Elimination</Button>
                                    </div>
                                </div>
                                <Card className="border-sidebar-border/50 shadow-sm bg-muted/10 min-h-[400px] flex items-center justify-center border-dashed">
                                    <div className="text-center space-y-4">
                                        <div className="p-4 bg-primary/5 rounded-full w-fit mx-auto">
                                            <LayoutGrid className="h-12 w-12 text-primary/40" />
                                        </div>
                                        <div>
                                            <p className="font-bold">Bracket Generation Ready</p>
                                            <p className="text-sm text-muted-foreground max-w-xs mx-auto">Click the button below to generate the tournament bracket based on current team matching.</p>
                                        </div>
                                        <Button className="rounded-xl shadow-lg shadow-primary/20">
                                            Generate Bracket
                                        </Button>
                                    </div>
                                </Card>
                            </TabsContent>

                            <TabsContent value="results" className="space-y-6 mt-0">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h3 className="text-lg font-bold">Results & Scoring</h3>
                                        <p className="text-sm text-muted-foreground">Input scores and track tournament progress.</p>
                                    </div>
                                    <Button variant="outline" size="sm" className="rounded-lg gap-2">
                                        <History className="h-4 w-4" /> Scoring History
                                    </Button>
                                </div>
                                <div className="space-y-4">
                                    {mockMatches.filter(m => m.status !== 'Scheduled').map((match) => (
                                        <Card key={match.id} className="border-sidebar-border/50 shadow-sm">
                                            <CardContent className="p-6">
                                                <div className="flex items-center justify-between mb-6">
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="outline" className="text-[10px]">{match.court}</Badge>
                                                        <span className="text-xs text-muted-foreground">{match.date} • {match.time}</span>
                                                    </div>
                                                    <Badge variant={match.status === 'Completed' ? 'secondary' : 'default'} className="text-[10px] uppercase">
                                                        {match.status}
                                                    </Badge>
                                                </div>
                                                <div className="flex items-center justify-around gap-4">
                                                    <div className="text-center space-y-2">
                                                        <p className="font-bold text-lg">{match.teamA}</p>
                                                        <div className="text-4xl font-black text-primary">
                                                            {match.scoreA ?? '--'}
                                                        </div>
                                                    </div>
                                                    <div className="text-xl font-black text-muted-foreground/20 italic">VS</div>
                                                    <div className="text-center space-y-2">
                                                        <p className="font-bold text-lg">{match.teamB}</p>
                                                        <div className="text-4xl font-black text-primary">
                                                            {match.scoreB ?? '--'}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="mt-8 flex justify-center">
                                                    <Button className="rounded-xl px-8 gap-2">
                                                        <Activity className="h-4 w-4" /> Update Scores
                                                    </Button>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    ))}
                                </div>
                            </TabsContent>
                        </Tabs>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}
