import { Head } from '@inertiajs/react';
import { 
    Activity, 
    Building2, 
    CalendarDays, 
    Users, 
    // ShieldCheck, 
    // Clock, 
    PlayCircle,
    XCircle,
    CheckCircle,
    UserPlus,
    UserCheck,
    CalendarPlus
} from 'lucide-react';
import { DashboardCard } from '@/components/dashboard-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Dashboard', href: '/admin/dashboard' },
];

const navyIcon = 'bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300';

const organizationActivity = [
    { id: 1, action: 'New Event Created', target: 'Research Colloquium', user: 'CCS - SC', time: '10 mins ago', icon: CalendarPlus, color: 'text-blue-500', bg: 'bg-blue-500/10' },
    { id: 3, action: 'Profile Updated', target: '', user: 'CHS - SC', time: '5 hours ago', icon: Building2, color: 'text-purple-500', bg: 'bg-purple-500/10' },
];

const studentActivity = [
    { id: 1, action: 'New Registration', target: 'Tech Summit', user: 'John Doe', time: '5 mins ago', icon: UserPlus, color: 'text-orange-500', bg: 'bg-orange-500/10' },
    { id: 2, action: 'Attendance Marked', target: 'Workshop', user: 'Jane Smith', time: '1 hour ago', icon: UserCheck, color: 'text-green-500', bg: 'bg-green-500/10' },
    { id: 3, action: 'Evaluation Submitted', target: 'Sports Fest', user: 'Robert Brown', time: '3 hours ago', icon: Activity, color: 'text-blue-500', bg: 'bg-blue-500/10' },
];

export default function AdminDashboard() {
    return (
         
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Dashboard" />

            <div className="flex flex-1 flex-col gap-6 p-6">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">System Overview</h2>
                        <p className="text-muted-foreground">Welcome to the central administration panel.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {/* <Button variant="outline" className="rounded-xl gap-2">
                            <Clock className="h-4 w-4" /> System Logs
                        </Button>
                        <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                            <Activity className="h-4 w-4" /> Real-time Monitor
                        </Button> */}
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    <DashboardCard
                        title="Total Users"
                        value="1,284"
                        icon={Users}
                        iconClassName={navyIcon}
                        // trend={{ value: 12.5, label: 'from last month' }}
                        // description="from last month"
                    />
                    <DashboardCard
                        title="Total Organizations"
                        value="42"
                        icon={Building2}
                        iconClassName={navyIcon}
                        // trend={{ value: 4.2, label: 'from last month' }}
                        // description="from last month"
                    />
                    <DashboardCard
                        title="Ongoing Events"
                        value="8"
                        icon={PlayCircle}
                        iconClassName="bg-green-500/10 text-green-600 dark:bg-green-400/20 dark:text-green-300"
                        // description="Currently active"
                    />
                    <DashboardCard
                        title="Concluded Events"
                        value="156"
                        icon={CheckCircle}
                        iconClassName="bg-blue-500/10 text-blue-600 dark:bg-blue-400/20 dark:text-blue-300"
                        // description="Successfully completed"
                    />
                    <DashboardCard
                        title="Cancelled/Postponed"
                        value="3"
                        icon={XCircle}
                        iconClassName="bg-red-500/10 text-red-600 dark:bg-red-400/20 dark:text-red-300"
                        // description="Requires attention"
                    />
                    <DashboardCard
                        title="Total Active Events"
                        value="15"
                        icon={CalendarDays}
                        iconClassName={navyIcon}
                        // trend={{ value: 8.1, label: 'from last week' }}
                        // description="from last week"
                    />
                </div>

                <div className="grid gap-6">
                    {/* System Activity Feed */}
                    <Card className="border-sidebar-border shadow-sm">
                        <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Activity className="h-5 w-5 text-primary" /> System Activity
                                </CardTitle>
                                <CardDescription>Real-time categorized logs.</CardDescription>
                            </div>
                            <Badge variant="outline" className="bg-primary/5 text-primary border-primary/10 animate-pulse">Live</Badge>
                        </CardHeader>
                        <CardContent className="p-6">
                            <Tabs defaultValue="organization" className="w-full">
                                <TabsList className="grid w-full grid-cols-2 mb-6">
                                    <TabsTrigger value="organization" className="text-xs">Organizations</TabsTrigger>
                                    <TabsTrigger value="student" className="text-xs">Students</TabsTrigger>
                                </TabsList>
                                
                                <TabsContent value="organization" className="space-y-6 mt-0">
                                    {organizationActivity.map((item) => (
                                        <div key={item.id} className="flex gap-4 relative">
                                            <div className={`p-2 rounded-xl h-fit ${item.bg}`}>
                                                <item.icon className={`h-4 w-4 ${item.color}`} />
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <p className="text-sm font-bold leading-none">{item.action}</p>
                                                    <span className="text-[10px] text-muted-foreground">{item.time}</span>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    <span className="font-medium text-foreground">{item.target}</span> by {item.user}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </TabsContent>

                                <TabsContent value="student" className="space-y-6 mt-0">
                                    {studentActivity.map((item) => (
                                        <div key={item.id} className="flex gap-4 relative">
                                            <div className={`p-2 rounded-xl h-fit ${item.bg}`}>
                                                <item.icon className={`h-4 w-4 ${item.color}`} />
                                            </div>
                                            <div className="flex-1 space-y-1">
                                                <div className="flex items-center justify-between">
                                                    <p className="text-sm font-bold leading-none">{item.action}</p>
                                                    <span className="text-[10px] text-muted-foreground">{item.time}</span>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    <span className="font-medium text-foreground">{item.target}</span> by {item.user}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </TabsContent>
                            </Tabs>
                            
                            <Button variant="ghost" className="w-full mt-6 text-xs text-muted-foreground hover:text-primary rounded-xl border border-dashed">
                                View full activity log
                            </Button>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
