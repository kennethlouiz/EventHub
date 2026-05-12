import { Head } from '@inertiajs/react';
import { 
    Settings as SettingsIcon, 
    Shield, 
    Bell, 
    Database, 
    Globe, 
    Lock, 
    Mail, 
    Eye, 
    EyeOff,
    Save,
    AlertTriangle,
    RefreshCw,
    Server,
    Cpu,
    Terminal,
    Calendar,
    Facebook,
    Clock
} from 'lucide-react';
import { useState } from 'react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from "@/lib/utils";
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Settings', href: '/admin/settings' },
];

export default function AdminSettings() {
    const [activeSection, setActiveSection] = useState('general');

    const sidebarItems = [
        { id: 'general', label: 'General Settings', icon: Globe },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="System Settings" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">System Settings</h2>
                        <p className="text-muted-foreground">Configure platform-wide preferences and security controls.</p>
                    </div>
                    <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                        <Save className="h-4 w-4" /> Save All Changes
                    </Button>
                </div>

                <div className="flex flex-col md:flex-row gap-8">
                    {/* Settings Sidebar */}
                    <aside className="w-full md:w-64 space-y-1">
                        <nav className="flex flex-col space-y-1">
                            {sidebarItems.map((item) => (
                                <Button
                                    key={item.id}
                                    variant="ghost"
                                    onClick={() => setActiveSection(item.id)}
                                    className={cn(
                                        "justify-start gap-3 h-11 rounded-xl transition-all",
                                        activeSection === item.id 
                                            ? "bg-primary/10 text-primary font-bold shadow-sm" 
                                            : "text-muted-foreground hover:bg-muted"
                                    )}
                                >
                                    <item.icon className={cn("h-4 w-4", activeSection === item.id ? "text-primary" : "text-muted-foreground")} />
                                    {item.label}
                                </Button>
                            ))}
                        </nav>
                    </aside>

                    {/* Settings Content Area */}
                    <div className="flex-1 space-y-8">
                        {activeSection === 'general' && (
                            <Card className="border-sidebar-border shadow-sm">
                                <CardHeader className="border-b py-4">
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <Globe className="h-5 w-5 text-primary" /> General Platform Settings
                                    </CardTitle>
                                    <CardDescription>Basic configuration for the EventHub platform.</CardDescription>
                                </CardHeader>
                                <CardContent className="p-8 space-y-8">
                                    {/* Platform Identity */}
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Globe className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Platform Identity</h3>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="site_name" className="text-xs font-bold text-muted-foreground">Platform Name</Label>
                                                <Input id="site_name" defaultValue="CSPC EventHub" className="h-11 bg-muted/30 rounded-xl" />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="support_email" className="text-xs font-bold text-muted-foreground">Support Contact Email</Label>
                                                <Input id="support_email" defaultValue="support@cspc.edu.ph" className="h-11 bg-muted/30 rounded-xl" />
                                            </div>
                                        </div>
                                    </div>

                                    {/* Academic Configuration */}
                                    <div className="pt-6 border-t space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Calendar className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Academic Configuration</h3>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="academic_year" className="text-xs font-bold text-muted-foreground">Current Academic Year</Label>
                                                <Input id="academic_year" defaultValue="2025-2026" className="h-11 bg-muted/30 rounded-xl" placeholder="e.g. 2025-2026" />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="semester" className="text-xs font-bold text-muted-foreground">Active Semester</Label>
                                                <select id="semester" className="flex h-11 w-full rounded-xl border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                                                    <option value="1st">First Semester</option>
                                                    <option value="2nd" selected>Second Semester</option>
                                                    <option value="summer">Summer / Mid-year</option>
                                                </select>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Event Policies */}
                                    <div className="pt-6 border-t space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Shield className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Event Policies</h3>
                                        </div>
                                        <div className="grid gap-4">
                                            <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/30 border border-sidebar-border/50">
                                                <div className="space-y-0.5">
                                                    <p className="text-sm font-bold">Public Registration</p>
                                                    <p className="text-xs text-muted-foreground">Allow new students to register accounts.</p>
                                                </div>
                                                <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Enabled</Badge>
                                            </div>
                                            <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/30 border border-sidebar-border/50">
                                                <div className="space-y-0.5">
                                                    <p className="text-sm font-bold">Event Auto-Approval</p>
                                                    <p className="text-xs text-muted-foreground">Automatically approve events from verified organizations.</p>
                                                </div>
                                                <Badge variant="outline" className="text-muted-foreground">Disabled</Badge>
                                            </div>
                                            <div className="grid gap-2 max-w-xs">
                                                <Label htmlFor="max_reg_days" className="text-xs font-bold text-muted-foreground">Max Registration Days</Label>
                                                <div className="flex items-center gap-2">
                                                    <Input id="max_reg_days" type="number" defaultValue="30" className="h-11 bg-muted/30 rounded-xl w-24" />
                                                    <span className="text-xs text-muted-foreground">days before event</span>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Branding & Socials */}
                                    <div className="pt-6 border-t space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Facebook className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Branding & Socials</h3>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="fb_page" className="text-xs font-bold text-muted-foreground">Facebook Page URL</Label>
                                                <Input id="fb_page" defaultValue="https://facebook.com/cspceventhub" className="h-11 bg-muted/30 rounded-xl" />
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="timezone" className="text-xs font-bold text-muted-foreground">System Timezone</Label>
                                                <Input id="timezone" defaultValue="Asia/Manila (UTC+08:00)" className="h-11 bg-muted/30 rounded-xl" />
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {activeSection === 'security' && (
                            <Card className="border-sidebar-border shadow-sm">
                                <CardHeader className="border-b py-4">
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <Shield className="h-5 w-5 text-primary" /> Security Controls
                                    </CardTitle>
                                    <CardDescription>Manage platform security and access policies.</CardDescription>
                                </CardHeader>
                                <CardContent className="p-8 space-y-6">
                                    <div className="grid gap-6 max-w-xl">
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between p-4 rounded-2xl border border-sidebar-border hover:bg-muted/30 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-orange-500/10 rounded-lg text-orange-600">
                                                        <Lock className="h-4 w-4" />
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        <p className="text-sm font-bold">Two-Factor Authentication</p>
                                                        <p className="text-xs text-muted-foreground">Require 2FA for all administrative accounts.</p>
                                                    </div>
                                                </div>
                                                <Button size="sm" variant="outline" className="rounded-lg">Enforce</Button>
                                            </div>
                                            <div className="flex items-center justify-between p-4 rounded-2xl border border-sidebar-border hover:bg-muted/30 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2 bg-blue-500/10 rounded-lg text-blue-600">
                                                        <EyeOff className="h-4 w-4" />
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        <p className="text-sm font-bold">Session Timeout</p>
                                                        <p className="text-xs text-muted-foreground">Automatically log out inactive users after 30 mins.</p>
                                                    </div>
                                                </div>
                                                <Button size="sm" variant="outline" className="rounded-lg">Configure</Button>
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}

                        {activeSection === 'maintenance' && (
                            <div className="space-y-6">
                                <Card className="border-red-500/20 bg-red-500/5 shadow-sm">
                                    <CardHeader className="border-b border-red-500/10 py-4">
                                        <CardTitle className="text-md flex items-center gap-2 text-red-600">
                                            <AlertTriangle className="h-5 w-5" /> Danger Zone
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-8 space-y-6">
                                        <div className="flex items-center justify-between">
                                            <div className="space-y-1">
                                                <p className="text-sm font-bold">Maintenance Mode</p>
                                                <p className="text-xs text-muted-foreground max-w-md">
                                                    Put the entire platform into maintenance mode. Only admins will be able to access the site.
                                                </p>
                                            </div>
                                            <Button variant="destructive" className="rounded-xl shadow-lg shadow-red-500/20">
                                                Enable Maintenance
                                            </Button>
                                        </div>
                                        <div className="pt-6 border-t border-red-500/10 flex items-center justify-between">
                                            <div className="space-y-1">
                                                <p className="text-sm font-bold">Clear System Cache</p>
                                                <p className="text-xs text-muted-foreground">
                                                    Force clear all application, route, and view caches.
                                                </p>
                                            </div>
                                            <Button variant="outline" className="rounded-xl gap-2 border-red-500/20 text-red-600 hover:bg-red-500/10">
                                                <RefreshCw className="h-4 w-4" /> Clear Cache
                                            </Button>
                                        </div>
                                    </CardContent>
                                </Card>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <Card className="border-sidebar-border shadow-sm">
                                        <CardContent className="p-6 flex items-center gap-4">
                                            <div className="p-3 rounded-2xl bg-muted/50">
                                                <Server className="h-6 w-6 text-muted-foreground" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Storage Usage</p>
                                                <p className="text-xl font-black">1.2 GB / 10 GB</p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                    <Card className="border-sidebar-border shadow-sm">
                                        <CardContent className="p-6 flex items-center gap-4">
                                            <div className="p-3 rounded-2xl bg-muted/50">
                                                <Cpu className="h-6 w-6 text-muted-foreground" />
                                            </div>
                                            <div>
                                                <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">Last Backup</p>
                                                <p className="text-xl font-black">2 hours ago</p>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </div>
                            </div>
                        )}

                        {activeSection === 'logs' && (
                            <Card className="border-sidebar-border shadow-sm">
                                <CardHeader className="border-b py-4">
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <Terminal className="h-5 w-5 text-primary" /> System Audit Logs
                                    </CardTitle>
                                    <CardDescription>Track all administrative actions and system events.</CardDescription>
                                </CardHeader>
                                <CardContent className="p-0">
                                    <div className="divide-y divide-sidebar-border/50">
                                        {[
                                            { id: 1, action: 'Admin Login', user: 'superadmin@eventhub.test', time: '10 mins ago', ip: '192.168.1.1' },
                                            { id: 2, action: 'Org Verified: CCSC', user: 'admin@eventhub.test', time: '1 hour ago', ip: '192.168.1.5' },
                                            { id: 3, action: 'Settings Updated', user: 'superadmin@eventhub.test', time: '3 hours ago', ip: '192.168.1.1' },
                                        ].map((log) => (
                                            <div key={log.id} className="p-4 flex items-center justify-between hover:bg-muted/30 transition-colors">
                                                <div className="flex items-center gap-4">
                                                    <div className="p-2 bg-muted rounded-lg">
                                                        <Clock className="h-4 w-4 text-muted-foreground" />
                                                    </div>
                                                    <div>
                                                        <p className="text-sm font-bold">{log.action}</p>
                                                        <p className="text-[10px] text-muted-foreground">{log.user} • {log.ip}</p>
                                                    </div>
                                                </div>
                                                <span className="text-[10px] text-muted-foreground font-medium">{log.time}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="p-4 border-t text-center">
                                        <Button variant="ghost" size="sm" className="text-xs text-muted-foreground hover:text-primary">
                                            View full audit trail
                                        </Button>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
