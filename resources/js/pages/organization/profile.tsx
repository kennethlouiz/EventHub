import { Head, usePage } from '@inertiajs/react';
import {
    Building2,
    Mail,
    Info,
    Calendar,
    Users,
    Star,
    Camera,
    ShieldCheck,
    Globe,
    MapPin,
    Hash,
    FileText,
    Trash2,
    UserPlus
} from "lucide-react";
import { useState, useEffect } from 'react';
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from "@/components/ui/textarea";
import { getDepartmentColors, getDepartmentLabel } from '@/config/department-colors';
import AppLayout from '@/layouts/app-layout';
import { cn } from "@/lib/utils";
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'My Organization', href: '/organization/profile' },
];

export default function OrganizationProfile() {
    const { auth } = usePage().props;
    const deptColors = getDepartmentColors(auth.user.department);
    const deptLabel = getDepartmentLabel(auth.user.department);

    const [activeSection, setActiveSection] = useState('details');

    useEffect(() => {
        const handleScroll = () => {
            const sections = ['details', 'about', 'officers', 'account'];
            const current = sections.find(section => {
                const element = document.getElementById(section);
                if (element) {
                    const rect = element.getBoundingClientRect();
                    return rect.top >= 0 && rect.top <= 300;
                }
                return false;
            });
            if (current) setActiveSection(current);
        };

        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    const scrollToSection = (id: string) => {
        const element = document.getElementById(id);
        if (element) {
            const offset = 100;
            const bodyRect = document.body.getBoundingClientRect().top;
            const elementRect = element.getBoundingClientRect().top;
            const elementPosition = elementRect - bodyRect;
            const offsetPosition = elementPosition - offset;

            window.scrollTo({
                top: offsetPosition,
                behavior: 'smooth'
            });
            setActiveSection(id);
        }
    };

    // Mock officers state for design purposes
    const [officers, setOfficers] = useState([
        { id: 1, name: 'John Smith', role: 'President', avatar: '' },
        { id: 2, name: 'Jane Doe', role: 'Secretary', avatar: '' },
        { id: 3, name: 'Robert Brown', role: 'Treasurer', avatar: '' },
    ]);

    const removeOfficer = (id: number) => {
        setOfficers(officers.filter(officer => officer.id !== id));
    };

    const [newOfficer, setNewOfficer] = useState({ name: '', role: '' });
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const addOfficer = (e: React.FormEvent) => {
        e.preventDefault();
        if (newOfficer.name && newOfficer.role) {
            setOfficers([...officers, { id: Date.now(), ...newOfficer, avatar: '' }]);
            setNewOfficer({ name: '', role: '' });
            setIsDialogOpen(false);
        }
    };

    // Mock stats for design purposes
    const stats = [
        { label: "Total Events", value: "0", icon: Calendar, color: "text-blue-500", bg: "bg-blue-500/10" },
        { label: "Students", value: "0", icon: Users, color: "text-green-500", bg: "bg-green-500/10" },
        { label: "Avg. Rating", value: "4.8", icon: Star, color: "text-yellow-500", bg: "bg-yellow-500/10" },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="My Organization" />

            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                {/* Header Section */}
                <div className="relative group">
                    <div className={`h-32 md:h-30 w-full rounded-3xl overflow-hidden border border-primary/10 relative ${deptColors.iconBg}`}>
                        <div className="absolute inset-0 bg-grid-white/5" />
                        <div className="absolute inset-0 bg-linear-to-r from-primary/20 via-transparent to-transparent" />
                    </div>
                    <div className="px-6 -mt-12 md:-mt-16 flex flex-col md:flex-row items-end gap-6 pb-2">
                        <div className="relative">
                            <Avatar className="h-24 w-24 md:h-32 md:w-32 border-4 border-background shadow-2xl rounded-2xl bg-background">
                                <AvatarImage src={auth.user.avatar} />
                                <AvatarFallback className={`${deptColors.className} text-3xl font-bold`}>
                                    {auth.user.organization_name?.substring(0, 1) || auth.user.name.substring(0, 1)}
                                </AvatarFallback>
                            </Avatar>
                            <Button size="icon" variant="secondary" className="absolute -bottom-2 -right-2 h-8 w-8 rounded-full shadow-lg border border-sidebar-border">
                                <Camera className="h-4 w-4" />
                            </Button>
                        </div>
                        <div className="flex-1 pb-2 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h2 className="text-2xl md:text-3xl font-black tracking-tight">
                                    {auth.user.organization_name || auth.user.name}
                                </h2>
                                <Badge variant="secondary" className={`${deptColors.className} border-current/20 flex items-center gap-1`}>
                                    <ShieldCheck className="h-3 w-3" /> Verified Organization
                                </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-muted-foreground font-medium text-sm">
                                <span className="flex items-center gap-1"><Building2 className="h-4 w-4" /> {deptLabel}</span>
                                <span className="hidden md:flex items-center gap-1"><Hash className="h-4 w-4" /> {auth.user.acronym || 'ORG'}</span>
                            </div>
                        </div>
                        <div className="flex gap-2 pb-2">
                            <Button variant="outline" size="sm" className="rounded-xl">Change Banner</Button>
                            <Button size="sm" className="rounded-xl shadow-lg shadow-primary/20">Update Logo</Button>
                        </div>
                    </div>
                </div>

                {/* Stats Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {stats.map((stat, i) => (
                        <Card key={i} className="border-sidebar-border shadow-sm hover:shadow-md transition-shadow">
                            <CardContent className="p-6 flex items-center gap-4">
                                <div className={`p-3 rounded-2xl ${stat.bg}`}>
                                    <stat.icon className={`h-6 w-6 ${stat.color}`} />
                                </div>
                                <div>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">{stat.label}</p>
                                    <p className="text-2xl font-black">{stat.value}</p>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>

                <div className="flex flex-col md:flex-row gap-8">
                    {/* Sidebar Navigation */}
                    <aside className="w-full md:w-64 space-y-1 sticky top-20 self-start">
                        <nav className="flex flex-col space-y-1">
                            {[
                                { id: 'details', label: 'Organization Details', icon: FileText },
                                { id: 'about', label: 'About Organization', icon: Info },
                                { id: 'officers', label: 'Organization Officers', icon: Users },
                                { id: 'account', label: 'Account Settings', icon: Mail },
                            ].map((item) => (
                                <Button
                                    key={item.id}
                                    variant="ghost"
                                    onClick={() => scrollToSection(item.id)}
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
                        
                        <div className="mt-8 p-4 rounded-2xl bg-muted/30 border border-sidebar-border/50">
                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest mb-2">Profile Strength</p>
                            <div className="h-2 w-full bg-muted rounded-full overflow-hidden">
                                <div className="h-full w-[85%] bg-primary" />
                            </div>
                            <p className="text-[10px] text-muted-foreground mt-2 italic text-center">85% Complete</p>
                        </div>
                    </aside>

                    {/* Content Area */}
                    <div className="flex-1 space-y-12">
                        {/* Organization Details Section */}
                        <section id="details" className="scroll-mt-24">
                            <Card className="border-sidebar-border shadow-sm">
                                <CardHeader className="border-b py-4">
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <FileText className="h-5 w-5 text-primary" /> Organization Details
                                    </CardTitle>
                                    <CardDescription>Update your organization's public information.</CardDescription>
                                </CardHeader>
                                <CardContent className="p-8">
                                    <form className="space-y-8">
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                            <div className="grid gap-2">
                                                <Label htmlFor="org_name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Organization Name</Label>
                                                <Input
                                                    id="org_name"
                                                    className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                    defaultValue={auth.user.organization_name || auth.user.name}
                                                    placeholder="Enter full organization name"
                                                />
                                            </div>

                                            <div className="grid gap-2">
                                                <Label htmlFor="acronym" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Acronym</Label>
                                                <Input
                                                    id="acronym"
                                                    className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                    defaultValue={auth.user.acronym ?? ''}
                                                    placeholder="e.g. CCSC"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid gap-2">
                                            <Label htmlFor="description" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Description</Label>
                                            <Textarea
                                                id="description"
                                                className="min-h-[120px] bg-muted/30 focus-visible:ring-primary shadow-xs resize-none"
                                                defaultValue={auth.user.description ?? ''}
                                                placeholder="Tell students about your organization..."
                                            />
                                        </div>

                                        <div className="pt-6 border-t flex flex-col md:flex-row items-center justify-between gap-4">
                                            <p className="text-xs text-muted-foreground max-w-sm">
                                                Changes to your organization details will be reflected across all your published events.
                                            </p>
                                            <Button className="w-full md:w-32 h-11 rounded-xl shadow-lg shadow-primary/20">
                                                Save Changes
                                            </Button>
                                        </div>
                                    </form>
                                </CardContent>
                            </Card>
                        </section>

                        {/* About Section */}
                        <section id="about" className="scroll-mt-24">
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                                <Card className="border-sidebar-border shadow-sm overflow-hidden">
                                    <CardHeader className="bg-muted/30 border-b py-4">
                                        <CardTitle className="text-sm flex items-center gap-2">
                                            <Info className="h-4 w-4 text-primary" /> About Organization
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 space-y-6">
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Official Name</p>
                                            <p className="font-semibold text-sm">{auth.user.organization_name || auth.user.name}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Department</p>
                                            <p className="font-semibold text-sm">{deptLabel}</p>
                                        </div>
                                        <div className="space-y-1">
                                            <p className="text-[10px] font-bold text-muted-foreground uppercase tracking-widest leading-none">Description Preview</p>
                                            <p className="text-sm text-muted-foreground leading-relaxed italic">
                                                "{auth.user.description || "No description provided yet."}"
                                            </p>
                                        </div>
                                        
                                        <div className="pt-4 border-t flex items-center gap-2">
                                            <Globe className="h-4 w-4 text-muted-foreground" />
                                            <p className="text-[10px] text-muted-foreground leading-tight italic">
                                                This profile is visible to all students and faculty members.
                                            </p>
                                        </div>
                                    </CardContent>
                                </Card>

                                <Card className="border-sidebar-border shadow-sm">
                                    <CardHeader className="py-4">
                                        <CardTitle className="text-sm flex items-center gap-2">
                                            <MapPin className="h-4 w-4 text-primary" /> Location & Contact
                                        </CardTitle>
                                    </CardHeader>
                                    <CardContent className="p-6 pt-0 space-y-4">
                                        <div className="flex items-center gap-3 text-sm">
                                            <div className="p-2 bg-muted rounded-lg">
                                                <Mail className="h-4 w-4 text-muted-foreground" />
                                            </div>
                                            <span className="font-medium truncate">{auth.user.email}</span>
                                        </div>
                                        <div className="flex items-center gap-3 text-sm">
                                            <div className="p-2 bg-muted rounded-lg">
                                                <Building2 className="h-4 w-4 text-muted-foreground" />
                                            </div>
                                            <span className="font-medium">{deptLabel} Office</span>
                                        </div>
                                    </CardContent>
                                </Card>
                            </div>
                        </section>

                        {/* Officers Section */}
                        <section id="officers" className="scroll-mt-24">
                            <Card className="border-sidebar-border shadow-sm">
                                <CardHeader className="border-b py-4 flex flex-row items-center justify-between">
                                    <div>
                                        <CardTitle className="text-md flex items-center gap-2">
                                            <Users className="h-5 w-5 text-primary" /> Organization Officers
                                        </CardTitle>
                                        <CardDescription>Manage your organization's leadership team.</CardDescription>
                                    </div>
                                    <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                                        <DialogTrigger asChild>
                                            <Button size="sm" className="rounded-xl gap-2">
                                                <UserPlus className="h-4 w-4" /> Add Officer
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent className="sm:max-w-[425px] rounded-2xl">
                                            <form onSubmit={addOfficer}>
                                                <DialogHeader>
                                                    <DialogTitle>Add New Officer</DialogTitle>
                                                    <DialogDescription>
                                                        Enter the details of the new organization officer.
                                                    </DialogDescription>
                                                </DialogHeader>
                                                <div className="grid gap-4 py-6">
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Full Name</Label>
                                                        <Input
                                                            id="name"
                                                            value={newOfficer.name}
                                                            onChange={(e) => setNewOfficer({ ...newOfficer, name: e.target.value })}
                                                            placeholder="e.g. John Doe"
                                                            className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                            required
                                                        />
                                                    </div>
                                                    <div className="grid gap-2">
                                                        <Label htmlFor="role" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Position / Role</Label>
                                                        <Input
                                                            id="role"
                                                            value={newOfficer.role}
                                                            onChange={(e) => setNewOfficer({ ...newOfficer, role: e.target.value })}
                                                            placeholder="e.g. Public Information Officer"
                                                            className="h-11 bg-muted/30 focus-visible:ring-primary shadow-xs"
                                                            required
                                                        />
                                                    </div>
                                                </div>
                                                <DialogFooter>
                                                    <Button type="submit" className="w-full h-11 rounded-xl shadow-lg shadow-primary/20">
                                                        Add Officer
                                                    </Button>
                                                </DialogFooter>
                                            </form>
                                        </DialogContent>
                                    </Dialog>
                                </CardHeader>
                                <CardContent className="p-6">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {officers.map((officer) => (
                                            <div key={officer.id} className="flex items-center justify-between p-3 rounded-xl border border-sidebar-border/50 hover:bg-muted/30 transition-colors">
                                                <div className="flex items-center gap-3">
                                                    <Avatar className="h-10 w-10 rounded-lg border">
                                                        <AvatarImage src={officer.avatar} />
                                                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                            {officer.name.substring(0, 1)}
                                                        </AvatarFallback>
                                                    </Avatar>
                                                    <div>
                                                        <p className="text-sm font-bold leading-none">{officer.name}</p>
                                                        <p className="text-xs text-muted-foreground mt-1">{officer.role}</p>
                                                    </div>
                                                </div>
                                                <Button 
                                                    variant="ghost" 
                                                    size="icon" 
                                                    className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10 rounded-lg"
                                                    onClick={() => removeOfficer(officer.id)}
                                                >
                                                    <Trash2 className="h-4 w-4" />
                                                </Button>
                                            </div>
                                        ))}
                                        {officers.length === 0 && (
                                            <div className="col-span-full py-8 text-center border-2 border-dashed rounded-2xl border-sidebar-border">
                                                <Users className="h-8 w-8 text-muted-foreground/30 mx-auto mb-2" />
                                                <p className="text-sm text-muted-foreground font-medium">No officers added yet.</p>
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </section>

                        {/* Account Settings Section */}
                        <section id="account" className="scroll-mt-24 pb-12">
                            <Card className="border-sidebar-border shadow-sm">
                                <CardHeader className="border-b py-4">
                                    <CardTitle className="text-md flex items-center gap-2">
                                        <Mail className="h-5 w-5 text-primary" /> Account Settings
                                    </CardTitle>
                                    <CardDescription>Manage your organization's credentials.</CardDescription>
                                </CardHeader>
                                <CardContent className="p-8">
                                    <div className="grid gap-6">
                                        <div className="grid gap-2">
                                            <Label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Email Address</Label>
                                            <Input
                                                id="email"
                                                type="email"
                                                className="h-11 bg-muted/10 border-dashed cursor-not-allowed opacity-70 shadow-xs"
                                                defaultValue={auth.user.email}
                                                disabled
                                            />
                                            <p className="text-[10px] text-muted-foreground italic">Contact administrator to change your registered email.</p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </section>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
