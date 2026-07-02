import { Head, useForm } from '@inertiajs/react';
import { Globe, Shield, Save, Facebook, Calendar } from 'lucide-react';
import { useState } from 'react';

import { update as updateSettings } from '@/actions/App/Http/Controllers/Admin/SettingsController';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Settings', href: '/admin/settings' },
];

interface PlatformSettings {
    site_name: string;
    support_email: string;
    academic_year: string;
    semester: string;
    public_registration_enabled: boolean;
    event_auto_approval_enabled: boolean;
    max_registration_days: number;
    facebook_page_url: string;
    timezone: string;
}

interface AdminSettingsProps {
    settings: PlatformSettings;
}

export default function AdminSettings({ settings }: AdminSettingsProps) {
    const [activeSection, setActiveSection] = useState('general');

    const { data, setData, patch, processing, errors } = useForm<PlatformSettings>({
        site_name: settings.site_name,
        support_email: settings.support_email,
        academic_year: settings.academic_year,
        semester: settings.semester,
        public_registration_enabled: settings.public_registration_enabled,
        event_auto_approval_enabled: settings.event_auto_approval_enabled,
        max_registration_days: settings.max_registration_days,
        facebook_page_url: settings.facebook_page_url,
        timezone: settings.timezone,
    });

    const sidebarItems = [{ id: 'general', label: 'General Settings', icon: Globe }];

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        patch(updateSettings.url(), { preserveScroll: true });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="System Settings" />

            <form onSubmit={submit} className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">System Settings</h2>
                        <p className="text-muted-foreground">Configure platform-wide preferences and security controls.</p>
                    </div>
                    <Button type="submit" className="rounded-xl gap-2 shadow-lg shadow-primary/20" disabled={processing}>
                        <Save className="h-4 w-4" /> {processing ? 'Saving...' : 'Save All Changes'}
                    </Button>
                </div>

                <div className="flex flex-col md:flex-row gap-8">
                    <aside className="w-full md:w-64 space-y-1">
                        <nav className="flex flex-col space-y-1">
                            {sidebarItems.map((item) => (
                                <Button
                                    key={item.id}
                                    type="button"
                                    variant="ghost"
                                    onClick={() => setActiveSection(item.id)}
                                    className={cn(
                                        'justify-start gap-3 h-11 rounded-xl transition-all',
                                        activeSection === item.id
                                            ? 'bg-primary/10 text-primary font-bold shadow-sm'
                                            : 'text-muted-foreground hover:bg-muted',
                                    )}
                                >
                                    <item.icon
                                        className={cn('h-4 w-4', activeSection === item.id ? 'text-primary' : 'text-muted-foreground')}
                                    />
                                    {item.label}
                                </Button>
                            ))}
                        </nav>
                    </aside>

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
                                    <div className="space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Globe className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Platform Identity</h3>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="site_name" className="text-xs font-bold text-muted-foreground">
                                                    Platform Name
                                                </Label>
                                                <Input
                                                    id="site_name"
                                                    value={data.site_name}
                                                    onChange={(e) => setData('site_name', e.target.value)}
                                                    className="h-11 bg-muted/30 rounded-xl"
                                                />
                                                {errors.site_name && <p className="text-xs text-destructive">{errors.site_name}</p>}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="support_email" className="text-xs font-bold text-muted-foreground">
                                                    Support Contact Email
                                                </Label>
                                                <Input
                                                    id="support_email"
                                                    type="email"
                                                    value={data.support_email}
                                                    onChange={(e) => setData('support_email', e.target.value)}
                                                    className="h-11 bg-muted/30 rounded-xl"
                                                />
                                                {errors.support_email && <p className="text-xs text-destructive">{errors.support_email}</p>}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Calendar className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Academic Configuration</h3>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="academic_year" className="text-xs font-bold text-muted-foreground">
                                                    Current Academic Year
                                                </Label>
                                                <Input
                                                    id="academic_year"
                                                    value={data.academic_year}
                                                    onChange={(e) => setData('academic_year', e.target.value)}
                                                    className="h-11 bg-muted/30 rounded-xl"
                                                    placeholder="e.g. 2025-2026"
                                                />
                                                {errors.academic_year && <p className="text-xs text-destructive">{errors.academic_year}</p>}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="semester" className="text-xs font-bold text-muted-foreground">
                                                    Active Semester
                                                </Label>
                                                <select
                                                    id="semester"
                                                    value={data.semester}
                                                    onChange={(e) => setData('semester', e.target.value)}
                                                    className="flex h-11 w-full rounded-xl border border-input bg-muted/30 px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                                                >
                                                    <option value="1st">First Semester</option>
                                                    <option value="2nd">Second Semester</option>
                                                    <option value="summer">Summer / Mid-year</option>
                                                </select>
                                                {errors.semester && <p className="text-xs text-destructive">{errors.semester}</p>}
                                            </div>
                                        </div>
                                    </div>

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
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="rounded-lg"
                                                    onClick={() =>
                                                        setData('public_registration_enabled', !data.public_registration_enabled)
                                                    }
                                                >
                                                    <Badge
                                                        className={
                                                            data.public_registration_enabled
                                                                ? 'bg-green-500/10 text-green-600 border-green-500/20'
                                                                : 'bg-muted text-muted-foreground'
                                                        }
                                                    >
                                                        {data.public_registration_enabled ? 'Enabled' : 'Disabled'}
                                                    </Badge>
                                                </Button>
                                            </div>
                                            <div className="flex items-center justify-between p-4 rounded-2xl bg-muted/30 border border-sidebar-border/50">
                                                <div className="space-y-0.5">
                                                    <p className="text-sm font-bold">Event Auto-Approval</p>
                                                    <p className="text-xs text-muted-foreground">
                                                        Automatically approve events from verified organizations.
                                                    </p>
                                                </div>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="rounded-lg"
                                                    onClick={() =>
                                                        setData('event_auto_approval_enabled', !data.event_auto_approval_enabled)
                                                    }
                                                >
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            data.event_auto_approval_enabled
                                                                ? 'bg-green-500/10 text-green-600 border-green-500/20'
                                                                : 'text-muted-foreground'
                                                        }
                                                    >
                                                        {data.event_auto_approval_enabled ? 'Enabled' : 'Disabled'}
                                                    </Badge>
                                                </Button>
                                            </div>
                                            <div className="grid gap-2 max-w-xs">
                                                <Label htmlFor="max_reg_days" className="text-xs font-bold text-muted-foreground">
                                                    Max Registration Days
                                                </Label>
                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        id="max_reg_days"
                                                        type="number"
                                                        min={1}
                                                        max={365}
                                                        value={data.max_registration_days}
                                                        onChange={(e) => setData('max_registration_days', Number(e.target.value))}
                                                        className="h-11 bg-muted/30 rounded-xl w-24"
                                                    />
                                                    <span className="text-xs text-muted-foreground">days before event</span>
                                                </div>
                                                {errors.max_registration_days && (
                                                    <p className="text-xs text-destructive">{errors.max_registration_days}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="pt-6 border-t space-y-4">
                                        <div className="flex items-center gap-2 text-primary">
                                            <Facebook className="h-4 w-4" />
                                            <h3 className="text-sm font-bold uppercase tracking-wider">Branding & Socials</h3>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="grid gap-2">
                                                <Label htmlFor="fb_page" className="text-xs font-bold text-muted-foreground">
                                                    Facebook Page URL
                                                </Label>
                                                <Input
                                                    id="fb_page"
                                                    value={data.facebook_page_url}
                                                    onChange={(e) => setData('facebook_page_url', e.target.value)}
                                                    className="h-11 bg-muted/30 rounded-xl"
                                                />
                                                {errors.facebook_page_url && (
                                                    <p className="text-xs text-destructive">{errors.facebook_page_url}</p>
                                                )}
                                            </div>
                                            <div className="grid gap-2">
                                                <Label htmlFor="timezone" className="text-xs font-bold text-muted-foreground">
                                                    System Timezone
                                                </Label>
                                                <Input
                                                    id="timezone"
                                                    value={data.timezone}
                                                    onChange={(e) => setData('timezone', e.target.value)}
                                                    className="h-11 bg-muted/30 rounded-xl"
                                                />
                                                {errors.timezone && <p className="text-xs text-destructive">{errors.timezone}</p>}
                                            </div>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
