import { Head, usePage, Link } from "@inertiajs/react";
import { 
    Calendar, 
    Clock, 
    Zap, 
    Star, 
    QrCode,
    ChevronRight,
    Trophy,
    ArrowUpRight,
    School,
    TrendingUp,
    Bell
} from "lucide-react";
import { useState, useEffect } from "react";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getDepartmentColors } from "@/config/department-colors";
import AppLayout from "@/layouts/app-layout";
import type { BreadcrumbItem } from "@/types";

const breadcrumbs: BreadcrumbItem[] = [
    { title: "Student Dashboard", href: "/student/dashboard" },
];

export default function StudentDashboard() {
    const { auth } = usePage().props;
    const [currentTime, setCurrentTime] = useState(new Date());

    useEffect(() => {
        const timer = setInterval(() => setCurrentTime(new Date()), 1000);
        return () => clearInterval(timer);
    }, []);

    const greeting = () => {
        const hour = currentTime.getHours();
        if (hour < 12) return "Good Morning";
        if (hour < 18) return "Good Afternoon";
        return "Good Evening";
    };

    const studentInfo = {
        department: auth.user.department || "College of Computer Studies",
        upcomingEvents: [
            { id: 1, title: "Hackathon 2026", date: "In 2 days", category: "Competition", image: "https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=800&q=80" },
            { id: 2, title: "UI/UX Workshop", date: "Tomorrow", category: "Workshop", image: "https://images.unsplash.com/photo-1542744094-3a31f272c490?w=800&q=80" }
        ],
        recentAchievements: [
            { title: "Perfect Attendance", icon: Star, color: "text-yellow-500" },
            { title: "Top Contributor", icon: Trophy, color: "text-blue-500" }
        ]
    };

    const deptColors = getDepartmentColors(studentInfo.department);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Student Dashboard" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                
                {/* 1. Hero Greeting Section */}
                <div className="relative overflow-hidden p-8 rounded-[2.5rem] bg-zinc-950 text-white shadow-2xl">
                    <div className="absolute top-0 right-0 -mr-16 -mt-16 w-64 h-64 bg-primary/20 rounded-full blur-3xl opacity-50" />
                    <div className="absolute bottom-0 left-0 -ml-16 -mb-16 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl opacity-50" />
                    
                    <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-4">
                            <div className="flex items-center gap-2">
                                <Badge className="bg-white/10 hover:bg-white/20 text-white border-white/10 backdrop-blur-sm px-3 py-1">
                                    <Clock className="size-3 mr-2" />
                                    {currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </Badge>
                                <Badge variant="secondary" className="bg-blue-500/20 text-blue-200 border-blue-500/20">
                                    Student
                                </Badge>
                            </div>
                            <div className="space-y-1">
                                <h1 className="text-3xl md:text-5xl font-black tracking-tight">
                                    {greeting()}, <br className="md:hidden" />
                                    <span className="text-primary italic">{auth.user.name.split(' ')[0]}!</span> 👋
                                </h1>
                                <p className="text-zinc-400 font-medium max-w-md">
                                    You have <span className="text-white font-bold">2 events</span> scheduled for this week. Explore and join!
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3 pt-2">
                                <Link href="/student/events">
                                    <Button size="lg" className="rounded-full shadow-lg shadow-primary/20 font-bold px-8">
                                        Browse Events
                                    </Button>
                                </Link>
                                <Link href="/student/attendance">
                                    <Button variant="outline" size="lg" className="rounded-full bg-white/5 border-white/10 backdrop-blur-sm hover:bg-white/10 font-bold">
                                        <QrCode className="mr-2 size-5" /> Quick Access QR
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        <div className="hidden lg:flex items-center gap-6 text-center pr-8">
                            <div className="space-y-1">
                                <p className="text-4xl font-black text-white">2</p>
                                <p className="text-xs uppercase tracking-widest text-zinc-500 font-bold">New Updates</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* 2. Main Dashboard Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    
                    {/* Left & Middle: Event Feed */}
                    <div className="lg:col-span-8 space-y-8">
                        
                        <div className="flex items-center justify-between px-2">
                            <h2 className="text-2xl font-black tracking-tight flex items-center gap-3">
                                <Zap className="text-primary fill-primary size-6" />
                                Personalized For You
                            </h2>
                            <Link href="/student/events">
                                <Button variant="ghost" size="sm" className="font-bold text-muted-foreground hover:text-primary">
                                    View Feed <ArrowUpRight className="ml-2 size-4" />
                                </Button>
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            {studentInfo.upcomingEvents.map((event) => (
                                <Card key={event.id} className="group overflow-hidden border-sidebar-border bg-card/50 backdrop-blur-sm hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 pointer-events-auto">
                                    <div className="relative h-48 overflow-hidden">
                                        <img 
                                            src={event.image} 
                                            alt={event.title} 
                                            className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" 
                                        />
                                        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-transparent" />
                                        <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between">
                                            <div className="space-y-1">
                                                <Badge className="bg-primary hover:bg-primary border-none text-[10px] font-bold uppercase tracking-widest">
                                                    {event.category}
                                                </Badge>
                                                <h3 className="text-white font-bold text-lg leading-tight">{event.title}</h3>
                                            </div>
                                        </div>
                                    </div>
                                    <CardContent className="p-5 flex items-center justify-between bg-muted/20">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 rounded-xl bg-primary/10">
                                                <Calendar className="size-4 text-primary" />
                                            </div>
                                            <span className="text-sm font-bold text-muted-foreground">{event.date}</span>
                                        </div>
                                        <Button variant="secondary" size="sm" className="rounded-xl font-bold">
                                            Join Event
                                        </Button>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>

                        {/* Recent Activity Mini-Feed */}
                        <Card className="border-sidebar-border shadow-sm overflow-hidden">
                            <CardHeader className="border-b bg-muted/30">
                                <CardTitle className="text-sm font-black uppercase tracking-widest flex items-center gap-2">
                                    <TrendingUp className="size-4 text-emerald-500" />
                                    Activity Stream
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                {[1, 2, 3].map((_, i) => (
                                    <div key={i} className="p-4 flex items-center gap-4 hover:bg-muted/50 transition-colors border-b last:border-0 cursor-pointer group">
                                        <Avatar className="h-10 w-10 border-2 border-background">
                                            <AvatarFallback className="bg-zinc-100 text-xs font-bold">CCS</AvatarFallback>
                                        </Avatar>
                                        <div className="flex-1 space-y-1">
                                            <p className="text-sm font-medium leading-none">
                                                <span className="font-bold">CCS Student Council</span> posted a new announcement
                                            </p>
                                            <p className="text-xs text-muted-foreground italic">2 hours ago</p>
                                        </div>
                                        <ChevronRight className="size-4 text-muted-foreground group-hover:translate-x-1 transition-transform" />
                                    </div>
                                ))}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column: Status & Quick Tasks */}
                    <div className="lg:col-span-4 space-y-8">
                        
                        {/* 1. Academic Status Tile */}
                        <Card className="border-sidebar-border overflow-hidden bg-primary shadow-xl shadow-primary/20 text-primary-foreground transform rotate-1 md:rotate-0">
                            <CardContent className="p-6 space-y-6">
                                <div className="flex items-start justify-between">
                                    <div className="p-3 bg-white/20 rounded-2xl backdrop-blur-md">
                                        <School className="size-6 text-white" />
                                    </div>
                                    {/* <div className="text-right">
                                        <p className="text-[10px] font-black uppercase tracking-[0.2em] opacity-80">Department Theme</p>
                                        <p className="font-bold text-sm">Tech/CS Division</p>
                                    </div> */}
                                </div>
                                <div className="space-y-1">
                                    <p className="text-xs font-bold opacity-80 uppercase tracking-widest leading-none">Department</p>
                                    <h3 className="text-xl font-black leading-tight tracking-tight">
                                        {studentInfo.department}
                                    </h3>
                                </div>
                                <div className="pt-4 border-t border-white/20 flex items-center justify-between">
                                    {/* <div className="flex -space-x-3">
                                        {[1, 2, 3, 4].map((i) => (
                                            <Avatar key={i} className="size-8 border-2 border-primary ring-2 ring-white/10">
                                                <AvatarFallback className="text-[8px] bg-white text-primary font-bold">{i}</AvatarFallback>
                                            </Avatar>
                                        ))}
                                    </div> */}
                                    {/* <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">+ 420 Classmates</p> */}
                                </div>
                            </CardContent>
                        </Card>

                        {/* 2. Rapid Actions Grid */}
                        <div className="grid grid-cols-2 gap-4">
                            {[
                                { label: "Sports Events", icon: Trophy, color: "bg-orange-500", href: "/student/sports" },
                                { label: "My QR Codes", icon: QrCode, color: "bg-purple-500", href: "/student/attendance" },
                                { label: "Evaluations", icon: Star, color: "bg-blue-500", href: "/student/evaluations" },
                                { label: "Updates", icon: Bell, color: "bg-rose-500", href: "/student/dashboard" }
                            ].map((action, i) => (
                                <Link key={i} href={action.href}>
                                    <Card className="h-full border-sidebar-border hover:border-primary/50 transition-all cursor-pointer group hover:bg-muted/50 overflow-hidden relative">
                                        <div className={`absolute top-0 left-0 w-1 h-full ${action.color}`} />
                                        <CardContent className="p-4 space-y-3">
                                            <div className={`p-2 w-fit rounded-lg ${action.color.replace('bg-', 'text-')} bg-opacity-10`}>
                                                <action.icon className="size-5" />
                                            </div>
                                            <p className="text-xs font-black uppercase tracking-widest leading-none">{action.label}</p>
                                        </CardContent>
                                    </Card>
                                </Link>
                            ))}
                        </div>

                        {/* 3. Achievements / Skills */}
                        <Card className="border-sidebar-border bg-muted/20 backdrop-blur-sm">
                            <CardHeader>
                                <CardTitle className="text-sm font-black uppercase tracking-widest text-muted-foreground">Recent Honors</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {studentInfo.recentAchievements.map((ach, i) => (
                                    <div key={i} className="flex items-center gap-4">
                                        <div className={`p-2 rounded-xl bg-white shadow-sm border ${ach.color}`}>
                                            <ach.icon className="size-5" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-sm font-bold leading-none">{ach.title}</p>
                                            <p className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold mt-1">Unlocked 3d ago</p>
                                        </div>
                                    </div>
                                ))}
                            </CardContent>
                        </Card>

                    </div>
                </div>
            </div>
        </AppLayout>
    );
}