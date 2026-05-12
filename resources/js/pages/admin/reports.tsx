import { Head } from '@inertiajs/react';
import { 
    BarChart3, 
    TrendingUp, 
    Users, 
    Calendar, 
    Download, 
    FileText, 
    FileSpreadsheet, 
    ArrowUpRight, 
    PieChart, 
    Activity,
    Search,
    Filter
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Reports', href: '/admin/reports' },
];

const reportTypes = [
    { 
        id: 'platform-usage', 
        title: 'Platform Usage Report', 
        description: 'System-wide user activity and engagement metrics.',
        icon: Activity,
        color: 'text-blue-500',
        bg: 'bg-blue-500/10'
    },
    { 
        id: 'org-performance', 
        title: 'Organization Performance', 
        description: 'Comparative analysis of organization event metrics.',
        icon: BarChart3,
        color: 'text-purple-500',
        bg: 'bg-purple-500/10'
    },
    { 
        id: 'student-growth', 
        title: 'Student Growth Analytics', 
        description: 'Registration trends and department-wise distribution.',
        icon: TrendingUp,
        color: 'text-green-500',
        bg: 'bg-green-500/10'
    },
    { 
        id: 'event-summaries', 
        title: 'Global Event Summaries', 
        description: 'Consolidated data on all platform-wide events.',
        icon: FileText,
        color: 'text-orange-500',
        bg: 'bg-orange-500/10'
    },
];

const recentReports = [
    { id: 1, name: 'System_Audit_Q1_2026.pdf', type: 'PDF', date: 'April 28, 2026', size: '3.2 MB' },
    { id: 2, name: 'Org_Verification_History.xlsx', type: 'Excel', date: 'April 25, 2026', size: '1.5 MB' },
    { id: 3, name: 'User_Growth_Full_Report.pdf', type: 'PDF', date: 'April 20, 2026', size: '5.1 MB' },
];

export default function AdminReports() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Admin Reports & Analytics" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Reports & Analytics</h2>
                        <p className="text-muted-foreground">System-wide data analysis and platform performance metrics.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                            <Download className="h-4 w-4" /> Export Platform Data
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
                                    <Badge variant="secondary" className="text-[10px] h-5">System-wide</Badge>
                                    <Button variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full">
                                        <ArrowUpRight className="h-4 w-4" />
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    {/* Left Column: Analytics Preview */}
                    <div className="lg:col-span-2 space-y-6">
                        <Card className="border-sidebar-border shadow-sm overflow-hidden">
                            <CardHeader className="bg-muted/30 border-b py-4 flex flex-row items-center justify-between">
                                <div>
                                    <CardTitle className="text-sm flex items-center gap-2">
                                        <TrendingUp className="h-4 w-4 text-primary" /> Registration Growth Preview
                                    </CardTitle>
                                </div>
                                <Badge variant="outline" className="text-[10px]">Last 6 Months</Badge>
                            </CardHeader>
                            <CardContent className="p-8 flex flex-col items-center justify-center min-h-[300px] text-center space-y-6">
                                <div className="flex items-end gap-4 h-48 w-full max-w-md">
                                    {[30, 55, 45, 85, 70, 100].map((h, i) => (
                                        <div key={i} className="flex-1 flex flex-col items-center gap-2">
                                            <div 
                                                className="w-full rounded-t-lg bg-primary/60 hover:bg-primary transition-colors relative group"
                                                style={{ height: `${h}%` }}
                                            >
                                                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-popover text-popover-foreground text-[10px] px-2 py-1 rounded shadow-sm opacity-0 group-hover:opacity-100 transition-opacity">
                                                    {Math.floor(h * 12.4)}
                                                </div>
                                            </div>
                                            <span className="text-[10px] text-muted-foreground font-medium">
                                                {['Nov', 'Dec', 'Jan', 'Feb', 'Mar', 'Apr'][i]}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                                <p className="text-xs text-muted-foreground italic">
                                    Visual representation of new user registrations across the platform.
                                </p>
                            </CardContent>
                        </Card>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-600">
                                        <Users className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Avg. Participation</p>
                                        <p className="text-2xl font-black">84.2%</p>
                                    </div>
                                </CardContent>
                            </Card>
                            <Card className="border-sidebar-border shadow-sm">
                                <CardContent className="p-6 flex items-center gap-4">
                                    <div className="p-3 rounded-2xl bg-orange-500/10 text-orange-600">
                                        <PieChart className="h-6 w-6" />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Active Orgs Rate</p>
                                        <p className="text-2xl font-black">92.5%</p>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>

                    {/* Right Column: Export History */}
                    <div className="space-y-6">
                        <Card className="border-sidebar-border shadow-sm">
                            <CardHeader className="border-b py-4">
                                <CardTitle className="text-md flex items-center gap-2">
                                    <FileText className="h-5 w-5 text-primary" /> Export History
                                </CardTitle>
                                <CardDescription>Recently generated platform reports.</CardDescription>
                            </CardHeader>
                            <CardContent className="p-0">
                                <div className="divide-y divide-sidebar-border/50">
                                    {recentReports.map((report) => (
                                        <div key={report.id} className="p-4 hover:bg-muted/30 transition-colors group">
                                            <div className="flex items-center justify-between mb-2">
                                                <div className="flex items-center gap-3">
                                                    <div className={`p-2 rounded-lg ${report.type === 'PDF' ? 'bg-red-500/10 text-red-600' : 'bg-green-500/10 text-green-600'}`}>
                                                        {report.type === 'PDF' ? <FileText className="h-4 w-4" /> : <FileSpreadsheet className="h-4 w-4" />}
                                                    </div>
                                                    <span className="text-xs font-bold truncate max-w-[120px]">{report.name}</span>
                                                </div>
                                                <Badge variant="outline" className="text-[10px]">{report.type}</Badge>
                                            </div>
                                            <div className="flex items-center justify-between">
                                                <span className="text-[10px] text-muted-foreground">{report.date}</span>
                                                <Button variant="ghost" size="sm" className="h-7 text-[10px] gap-1 hover:text-primary">
                                                    <Download className="h-3 w-3" /> Download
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

                        <Card className="border-primary/10 bg-primary/5 shadow-sm">
                            <CardContent className="p-6 space-y-4">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-primary rounded-lg text-primary-foreground">
                                        <Calendar className="h-4 w-4" />
                                    </div>
                                    <h4 className="font-bold text-sm">Scheduled Audits</h4>
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    Next automated system-wide audit is scheduled for **May 01, 2026**.
                                </p>
                                <Button variant="outline" size="sm" className="w-full rounded-xl bg-background">Manage Schedule</Button>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
