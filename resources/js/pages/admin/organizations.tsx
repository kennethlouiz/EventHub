import { Head } from '@inertiajs/react';
import { 
    Building2, 
    ShieldCheck, 
    Users, 
    Search, 
    Filter, 
    MoreHorizontal, 
    CheckCircle2, 
    XCircle,
    ArrowUpRight,
    Plus,
    Building,
    GraduationCap
} from 'lucide-react';
import AppLayout from '@/layouts/app-layout';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { departments, getAllDepartments, getDepartmentColors } from '@/config/department-colors';
import { 
    Table, 
    TableBody, 
    TableCell, 
    TableHead, 
    TableHeader, 
    TableRow 
} from "@/components/ui/table";
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuLabel, 
    DropdownMenuSeparator, 
    DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'Organizations', href: '/admin/organizations' },
];

const mockOrganizations = [
    { id: 1, name: 'Junior Philippine Computer Society', acronym: 'JPCS', department: 'CCS', status: 'Active', email: 'jpcs@cspc.edu.ph', events: 12, logo: '', isUnderCouncil: true },
    { id: 2, name: 'College of Engineering and Architecture - Student Council', acronym: 'CEA - SC', department: 'CEA', status: 'Verified', email: 'ceasc@cspc.edu.ph', events: 0, logo: '', isUnderCouncil: true },
    { id: 3, name: 'College of Compuer Studies - Student Council', acronym: 'CCS - SC', department: 'CAS', status: 'Active', email: 'ccssc@cspc.edu.ph', events: 8, logo: '', isUnderCouncil: false },
    { id: 4, name: 'College of Health and Sciences - Student Council', acronym: 'CHS - SC', department: 'CHS', status: 'Active', email: 'chssc@cspc.edu.ph', events: 0, logo: '', isUnderCouncil: true },
    { id: 5, name: 'College of Arts and Sciences - Student Council', acronym: 'CAS - SC', department: 'CTHBM', status: 'Active', email: 'cassc@cspc.edu.ph', events: 5, logo: '', isUnderCouncil: false },
];

export default function Organizations() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Organizations Management" />
            
            <div className="p-4 md:p-8 space-y-8 max-w-7xl mx-auto w-full">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">Organizations Management</h2>
                        <p className="text-muted-foreground">Approve, verify, and manage all student organizations.</p>
                    </div>
                    <div className="flex items-center gap-2">
                        {/* <Button className="rounded-xl gap-2 shadow-lg shadow-primary/20">
                            <Plus className="h-4 w-4" /> Register New Org
                        </Button> */}
                    </div>
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-blue-950/10 text-blue-900 dark:bg-blue-400/20 dark:text-blue-300">
                                <Building2 className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Total Organizations</p>
                                <p className="text-2xl font-black">42</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-orange-500/10 text-orange-600">
                                <Users className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Under Student Council</p>
                                <p className="text-2xl font-black">7</p>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className="border-sidebar-border shadow-sm">
                        <CardContent className="p-6 flex items-center gap-4">
                            <div className="p-3 rounded-2xl bg-green-500/10 text-green-600">
                                <ShieldCheck className="h-6 w-6" />
                            </div>
                            <div>
                                <p className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Active</p>
                                <p className="text-2xl font-black">40</p>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Department Cards Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {getAllDepartments().map((dept) => {
                        const colors = getDepartmentColors(dept.code);
                        return (
                            <Card key={dept.code} className="border-sidebar-border shadow-sm hover:shadow-md transition-all cursor-pointer group">
                                <CardContent className="p-3 flex flex-col items-center text-center gap-2">
                                    <div className={`p-2 rounded-xl ${colors.className} group-hover:scale-110 transition-transform`}>
                                        <GraduationCap className="h-4 w-4" />
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{dept.code === 'BUHI' ? 'BUHI' : dept.code}</p>
                                        <p className="text-lg font-black leading-none">
                                            {/* Mock counts for now */}
                                            {dept.code === 'CCS' ? 8 : 
                                             dept.code === 'CEA' ? 12 : 
                                             dept.code === 'CAS' ? 6 : 
                                             dept.code === 'CHS' ? 4 : 
                                             dept.code === 'CTHBM' ? 5 : 
                                             dept.code === 'CTDE' ? 4 : 3}
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>

                {/* Main Table Card */}
                <Card className="border-sidebar-border shadow-sm overflow-hidden">
                    <CardHeader className="border-b py-4 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <CardTitle className="text-md flex items-center gap-2">
                                    <Building className="h-5 w-5 text-primary" /> Organization Directory
                                </CardTitle>
                                <CardDescription>A complete list of registered student organizations.</CardDescription>
                            </div>
                            <div className="flex items-center gap-2">
                                <div className="relative w-full md:w-64">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input className="pl-9 h-10 rounded-xl" placeholder="Search organizations..." />
                                </div>
                                <Button variant="outline" size="icon" className="rounded-xl h-10 w-10">
                                    <Filter className="h-4 w-4" />
                                </Button>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-muted/30">
                                    <TableHead className="font-bold">Organization</TableHead>
                                    <TableHead className="font-bold">Contact Email</TableHead>
                                    <TableHead className="font-bold">Department</TableHead>
                                    <TableHead className="font-bold text-center">Events</TableHead>
                                    <TableHead className="font-bold">Status</TableHead>
                                    <TableHead className="text-right font-bold">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {mockOrganizations.map((org) => (
                                    <TableRow key={org.id} className="hover:bg-muted/50 transition-colors">
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <Avatar className="h-9 w-9 rounded-lg border">
                                                    <AvatarImage src={org.logo} />
                                                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                                                        {org.acronym}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex flex-col">
                                                    <span className="font-bold text-sm">{org.name}</span>
                                                    <span className="text-[10px] text-muted-foreground uppercase tracking-widest">{org.acronym}</span>
                                                </div>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-sm text-muted-foreground">
                                            {org.email}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="text-[10px]">{org.department}</Badge>
                                        </TableCell>
                                        <TableCell className="text-center text-sm font-medium">
                                            {org.events}
                                        </TableCell>
                                        <TableCell>
                                            <Badge 
                                                variant={org.status === 'Verified' ? 'default' : 'secondary'}
                                                className={
                                                    org.status === 'Verified' ? 'bg-green-500/10 text-green-600 border-green-500/20' : 
                                                    'bg-red-500/10 text-red-600 border-red-500/20'
                                                }
                                            >
                                                {org.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className="w-48 rounded-xl">
                                                    <DropdownMenuLabel>Actions</DropdownMenuLabel>
                                                    <DropdownMenuSeparator />
                                                    <DropdownMenuItem className="gap-2 cursor-pointer">
                                                        <ArrowUpRight className="h-4 w-4" /> View Profile
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem className="gap-2 cursor-pointer text-destructive">
                                                        <XCircle className="h-4 w-4" /> Suspend Account
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <div className="p-4 border-t flex items-center justify-between text-xs text-muted-foreground">
                            <span>Showing 5 of 42 organizations</span>
                            <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" disabled className="h-8 rounded-lg">Previous</Button>
                                <Button variant="outline" size="sm" className="h-8 rounded-lg">Next</Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </AppLayout>
    );
}
