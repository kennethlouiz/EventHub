import { Head, usePage } from '@inertiajs/react';
import { Label } from '@/components/ui/label';
import { 
    BarChart3, 
    FileText, 
    PieChart, 
    Download, 
    Calendar, 
    Filter, 
    TrendingUp, 
    Users, 
    FileSpreadsheet, 
    FileDown,
    ChevronRight,
    Search,
    Clock
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { getDepartmentColors } from '@/config/department-colors';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Reports', href: '/organization/reports' },
];

const reportTypes = [
    { 
        id: 'attendance', 
        title: 'Attendance Report', 
        description: 'Detailed breakdown of participant attendance across all events.',
        icon: Users,
        color: 'text-blue-500',
        bg: 'bg-blue-500/10'
    },
    { 
        id: 'engagement', 
        title: 'Engagement Analytics', 
        description: 'Analyze how participants interact with your events and activities.',
        icon: TrendingUp,
        color: 'text-green-500',
        bg: 'bg-green-500/10'
    },
    { 
        id: 'evaluation', 
        title: 'Evaluation Summary', 
        description: 'Comprehensive overview of feedback and satisfaction ratings.',
        icon: FileText,
        color: 'text-purple-500',
        bg: 'bg-purple-500/10'
    },
    { 
        id: 'demographics', 
        title: 'Participant Demographics', 
        description: 'Understand your audience by department, year level, and more.',
        icon: PieChart,
        color: 'text-orange-500',
        bg: 'bg-orange-500/10'
    },
];

const recentReports = [
    { id: 1, name: 'Q1_Event_Summary.pdf', type: 'PDF', date: 'April 20, 2026', size: '2.4 MB' },
    { id: 2, name: 'Attendance_Sheet_TechSummit.xlsx', type: 'Excel', date: 'April 15, 2026', size: '1.1 MB' },
    { id: 3, name: 'Annual_Engagement_Report.pdf', type: 'PDF', date: 'March 30, 2026', size: '4.8 MB' },
];

export default function Reports() {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Reports" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Organization Reports</h2>
                        <p className="text-muted-foreground">Generate and manage comprehensive reports for your activities.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className="relative w-64 hidden md:block">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input className="pl-9 h-10 rounded-xl" placeholder="Search reports..." />
                        </div>
                        <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                            <Calendar className="h-4 w-4" /> Custom Range
                        </Button>
                    </div>
                </div>

                {/* Report Generation Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {reportTypes.map((report, i) => (
                        <Card key={i} className="border-sidebar-border shadow-sm hover:shadow-md transition-all group cursor-pointer overflow-hidden">
                            <CardContent className="p-6 space-y-4">
                                <div className={`p-3 rounded-2xl w-fit ${report.bg} group-hover:scale-110 transition-transform`}>
                                    <report.icon className={`h-6 w-6 ${report.color}`} />
                                </div>
                                <div className="space-y-1">
                                    <h3 className="font-bold text-lg">{report.title}</h3>
                                    <p className="text-xs text-muted-foreground leading-relaxed">
                                        {report.description}
                                    </p>
                                </div>
                                <div className="pt-2 flex items-center justify-between">
                                    <Badge variant="secondary" className="text-[10px] h-5">Available</Badge>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full">
                                        <ChevronRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Quick Actions & Filters */}
                    <div className="space-y-6">
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <Filter className="h-4 w-4 text-primary" /> Report Filters
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-6 space-y-6">
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Select Event</Label>
                                    <Button variant="outline" className="w-full justify-between rounded-xl h-10 text-xs">
                                        All Events <Filter className="h-3 w-3 opacity-50" />
                                    </Button>
                                </div>
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Report Format</Label>
                                    <div className="grid grid-cols-2 gap-2">
                                        <Button variant="outline" className="rounded-xl h-10 text-xs gap-2">
                                            <FileDown className="h-3 w-3" /> PDF
                                        </Button>
                                        <Button variant="outline" className="rounded-xl h-10 text-xs gap-2">
                                            <FileSpreadsheet className="h-3 w-3" /> Excel
                                        </Button>
                                    </div>
                                </div>
                                <Button className="w-full rounded-xl h-11 shadow-lg shadow-primary/20">
                                    Generate Report
                                </Button>
                            </CardContent>
                        </Card>

                        <Card className="border-sidebar-border shadow-sm bg-muted/30">
                            <CardContent className="p-6 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-primary/10 rounded-lg">
                                        <Clock className="h-4 w-4 text-primary" />
                                    </div>
                                    <h4 className="font-bold text-sm">Scheduled Reports</h4>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    No reports are currently scheduled. You can automate report generation for weekly or monthly activities.
                                </p>
                                <Button variant="link" size="sm" className="p-0 h-auto text-xs text-primary font-bold">
                                    Set up automation
                                </Button>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column: Recent Generated Reports */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <FileText className="h-5 w-5 text-primary" /> Recently Generated
                                    </CardTitle>
                                    <CardDescription>Access your most recently created reports.</CardDescription>
                                </div>
                                <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-primary">
                                    Clear History
                                </Button>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="divide-y divide-sidebar-border/50">
                                    {recentReports.map((report) => (
                                        <div key={report.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors group">
                                            <div className="flex items-center gap-4">
                                                <div className={`p-2.5 rounded-xl ${report.type === 'PDF' ? 'bg-red-500/10' : 'bg-green-500/10'}`}>
                                                    {report.type === 'PDF' ? (
                                                        <FileText className={`h-5 w-5 ${report.type === 'PDF' ? 'text-red-500' : 'text-green-500'}`} />
                                                    ) : (
                                                        <FileSpreadsheet className="h-5 w-5 text-green-500" />
                                                    )}
                                                </div>
                                                <div>
                                                    <p className="text-sm font-bold group-hover:text-primary transition-colors">{report.name}</p>
                                                    <p className="text-[10px] text-muted-foreground mt-0.5">{report.date} • {report.size}</p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Download className="h-4 w-4" />
                                                </Button>
                                                <Button variant="outline" size="sm" className="rounded-lg text-[10px] h-7 px-3">
                                                    Download
                                                </Button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="p-4 border-t text-center">
                                    <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-primary">
                                        View all report history
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Visual Preview Placeholder */}
                        <Card className="border-sidebar-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4">
                                <CardTitle className="text-sm flex items-center gap-2">
                                    <BarChart3 className="h-4 w-4 text-primary" /> Activity Overview Preview
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-8 flex flex-col items-center justify-center min-h-[200px] text-center space-y-4">
                                <div className="flex items-end gap-2 h-24">
                                    {[40, 70, 45, 90, 65, 80, 55].map((h, i) => (
                                        <div 
                                            key={i} 
                                            className={`w-8 rounded-t-lg ${deptColors.iconBg.replace('/10', '')} ${deptColors.iconText.replace('text-', 'bg-')} opacity-60 hover:opacity-100 transition-opacity`}
                                            style={{ height: `${h}%` }}
                                        />
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground italic">
                                    Attendance trends for the last 7 events. Generate a full report for detailed analytics.
                                </p>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
