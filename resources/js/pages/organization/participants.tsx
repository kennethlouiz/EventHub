import { Head } from '@inertiajs/react';
import { Users, Search, Filter, Mail, MoreHorizontal, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Organization', href: '/organization/dashboard' },
    { title: 'Events', href: '/organization/events' },
    { title: 'Participants', href: '/organization/participants' },
];

const mockParticipants = [
    {
        id: 1,
        name: 'Kristine Arellas',
        studentId: '221001165',
        email: 'krarellas@my.cspc.edu.ph',
        department: 'CCS',
        status: 'Paid',
        regDate: 'April 15, 2026',
        avatar: '',
    },
    {
        id: 2,
        name: 'Sunshine Saburnido',
        studentId: '221001166',
        email: 'susaburnido@my.cspc.edu.ph',
        department: 'CCS',
        status: 'Unpaid',
        regDate: 'April 16, 2026',
        avatar: '',
    },
    {
        id: 3,
        name: 'Mechelle Villamero',
        studentId: '221001167',
        email: 'mevillamero@my.cspc.edu.ph',
        department: 'CCS',
        status: 'Paid',
        regDate: 'April 14, 2026',
        avatar: '',
    },
];

export default function Participants() {
    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="Event Participants" />
            <div className="flex flex-1 flex-col gap-4 p-6">
                <div className="flex flex-col gap-1">
                    <h2 className="text-2xl font-bold tracking-tight">Event Participants</h2>
                    <div className="flex items-center gap-2 text-muted-foreground">
                        <span className="font-medium text-foreground">Annual Sports Festival 2026</span>
                        <span>•</span>
                        <span>124 Participants</span>
                    </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4">
                    <div className="relative flex-1 w-full sm:max-w-sm">
                        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Search names or ID..."
                            className="pl-8"
                        />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <Select defaultValue="all">
                            <SelectTrigger className="w-[150px]">
                                <SelectValue placeholder="Department" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Depts</SelectItem>
                                <SelectItem value="cics">CICS</SelectItem>
                                <SelectItem value="cabeihm">CABEIHM</SelectItem>
                                <SelectItem value="cte">CTE</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button variant="outline" size="icon">
                            <Filter className="h-4 w-4" />
                        </Button>
                    </div>
                    <Button className="ml-auto">
                        Export List
                    </Button>
                </div>

                <div className="rounded-xl border border-sidebar-border/70 bg-card overflow-hidden">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Student</TableHead>
                                <TableHead>ID Number</TableHead>
                                <TableHead>Department</TableHead>
                                <TableHead>Reg. Date</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {mockParticipants.map((participant) => (
                                <TableRow key={participant.id}>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <Avatar className="h-8 w-8">
                                                <AvatarImage src={participant.avatar} />
                                                <AvatarFallback>{participant.name.charAt(0)}</AvatarFallback>
                                            </Avatar>
                                            <div className="flex flex-col">
                                                <span className="font-medium">{participant.name}</span>
                                                <span className="text-xs text-muted-foreground">{participant.email}</span>
                                            </div>
                                        </div>
                                    </TableCell>
                                    <TableCell>{participant.studentId}</TableCell>
                                    <TableCell>
                                        <Badge variant="outline">{participant.department}</Badge>
                                    </TableCell>
                                    <TableCell>{participant.regDate}</TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1.5">
                                            {participant.status === 'Attended' ? (
                                                <CheckCircle2 className="h-3.5 w-3.5 text-green-500" />
                                            ) : participant.status === 'Cancelled' ? (
                                                <XCircle className="h-3.5 w-3.5 text-destructive" />
                                            ) : (
                                                <Clock className="h-3.5 w-3.5 text-amber-500" />
                                            )}
                                            <span className={
                                                participant.status === 'Attended' 
                                                    ? 'text-green-600 dark:text-green-400' 
                                                    : participant.status === 'Cancelled'
                                                    ? 'text-destructive'
                                                    : 'text-amber-600 dark:text-amber-400'
                                            }>
                                                {participant.status}
                                            </span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon">
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuLabel>Manage</DropdownMenuLabel>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem>
                                                    <Mail className="mr-2 h-4 w-4" />
                                                    Email Student
                                                </DropdownMenuItem>
                                                <DropdownMenuItem>
                                                    <CheckCircle2 className="mr-2 h-4 w-4" />
                                                    Mark as Attended
                                                </DropdownMenuItem>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem className="text-destructive">
                                                    Remove from Event
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>
        </AppLayout>
    );
}
