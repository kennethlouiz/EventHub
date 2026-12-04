import { Head, Link, router, useForm } from '@inertiajs/react';
import { GraduationCap, LogOut } from 'lucide-react';
import { store } from '@/actions/App/Http/Controllers/Student/ProfileCompletionController';
import { AppearanceToggle } from '@/components/appearance-toggle';
import AvatarUpload from '@/components/avatar-upload';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useAcademicCatalog, useDepartmentCatalog } from '@/hooks/use-academic-catalog';
import { resolveCollege, resolveProgram, selectablePrograms, preserveSelection } from '@/lib/academic-catalog';
import { clearEventDraftSession } from '@/lib/event-drafts';
import { logout } from '@/routes';
import { store as avatarStore, destroy as avatarDestroy } from '@/routes/student/avatar';

interface StudentData {
    name: string;
    email: string;
    avatar: string | null;
    avatar_type: string | null;
    student_number: string | null;
    department: string | null;
    course: string | null;
    year_level: string | null;
    section: string | null;
}

interface CompleteProfileProps {
    student: StudentData;
}

export default function CompleteStudentProfile({ student }: CompleteProfileProps) {
    const catalog = useAcademicCatalog();
    const { getAllDepartments } = useDepartmentCatalog();
    const currentCollege = resolveCollege(catalog, student.department);
    const currentProgram = resolveProgram(catalog, student.course);
    const { data, setData, post, processing, errors } = useForm({
        student_number: student.student_number ?? '',
        department: currentCollege?.code ?? student.department ?? '',
        course: currentProgram?.code ?? student.course ?? '',
        year_level: student.year_level ?? '',
        section: student.section ?? '',
    });

    const departments = getAllDepartments(false, student.department);
    const programs = selectablePrograms(catalog, data.department, student.department, student.course);
    const selectedProgram = resolveProgram(catalog, data.course);
    const isCurrentProgram = data.department === currentCollege?.code && data.course === currentProgram?.code;
    const availableYearLevels = preserveSelection(selectedProgram?.year_levels ?? [], isCurrentProgram ? student.year_level : null);
    const sections = preserveSelection(selectedProgram?.sections ?? [], isCurrentProgram ? student.section : null);

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url());
    };

    const handleLogout = () => {
        try {
            clearEventDraftSession();
            sessionStorage.clear();
            localStorage.setItem('eventhub_session_logged_out', String(Date.now()));
            router.clearHistory();
        } catch {
            // Ignore storage errors
        }
    };

    return (
        <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 overflow-hidden bg-background p-6 md:p-10">
            <Head title="Complete your profile" />

            <div className="absolute inset-0 z-0 select-none pointer-events-none">
                <img src="/cspc-bg.jpg" alt="CSPC Background" className="h-full w-full object-cover scale-105" />
                <div className="absolute inset-0 bg-background/85 backdrop-blur-sm lg:backdrop-blur-md" />
            </div>

            <div className="absolute top-6 right-6 z-10">
                <AppearanceToggle className="bg-background/50 backdrop-blur-xs border border-border/50" />
            </div>

            <Card className="relative z-10 w-full max-w-2xl border-border/50 bg-background/70 shadow-2xl backdrop-blur-lg">
                <CardHeader className="space-y-3 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <GraduationCap className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-2xl">Complete your profile</CardTitle>
                    <CardDescription>
                        Before you continue, please fill out your academic details. This is required to use EventHub.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={submit} className="grid gap-5">
                        <div className="flex justify-center">
                            <AvatarUpload
                                currentAvatar={student.avatar}
                                fallback={student.name?.substring(0, 1) ?? '?'}
                                uploadUrl={avatarStore.url()}
                                deleteUrl={avatarDestroy.url()}
                                avatarType={student.avatar_type}
                                className="h-24 w-24"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input id="email" type="email" value={student.email} readOnly disabled className="cursor-not-allowed opacity-70" />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="name">Full Name</Label>
                            <Input id="name" type="text" value={student.name} readOnly disabled className="cursor-not-allowed opacity-70" />
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="student_number">Student Number</Label>
                                <Input
                                    id="student_number"
                                    value={data.student_number}
                                    maxLength={50}
                                    onChange={(e) => setData('student_number', e.target.value)}
                                    placeholder="2########"
                                />
                                <InputError message={errors.student_number} />
                            </div>
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="department">Department</Label>
                                <Select
                                    value={data.department}
                                    onValueChange={(value) => {
                                        setData('department', value);
                                        setData('course', '');
                                        setData('year_level', '');
                                        setData('section', '');
                                    }}
                                >
                                    <SelectTrigger id="department" className="w-full truncate">
                                        <SelectValue placeholder="Select" className="truncate" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {departments.map((dept) => (
                                            <SelectItem key={dept.code} value={dept.code}>
                                                {dept.label}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.department} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="course">Program (Course)</Label>
                                <Select
                                    value={data.course}
                                    onValueChange={(value) => {
                                        setData('course', value);
                                        setData('year_level', '');
                                        setData('section', '');
                                    }}
                                    disabled={!data.department}
                                >
                                    <SelectTrigger id="course" className="w-full truncate">
                                        <SelectValue
                                            placeholder={data.department ? 'Select program' : 'Select department first'}
                                            className="truncate"
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {programs.map((program) => (
                                            <SelectItem key={program.code} value={program.code}>
                                                {program.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.course} />
                            </div>
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="year_level">Year Level</Label>
                                <Select
                                    value={data.year_level}
                                    onValueChange={(value) => {
                                        setData('year_level', value);
                                        setData('section', '');
                                    }}
                                    disabled={!data.course}
                                >
                                    <SelectTrigger id="year_level" className="w-full truncate">
                                        <SelectValue placeholder={data.course ? 'Select' : 'Select program first'} className="truncate" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {availableYearLevels.map((level) => (
                                            <SelectItem key={level} value={level}>
                                                {level} Year
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.year_level} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="section">Section</Label>
                                <Select
                                    value={data.section}
                                    onValueChange={(value) => setData('section', value)}
                                    disabled={!data.year_level}
                                >
                                    <SelectTrigger id="section" className="w-full truncate">
                                        <SelectValue placeholder={data.year_level ? 'Select' : 'Select year level first'} className="truncate" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {sections.map((section) => (
                                            <SelectItem key={section} value={section}>
                                                {section}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.section} />
                            </div>
                        </div>

                        <div className="mt-2 flex items-center justify-between gap-3">
                            <Button type="button" variant="ghost" size="sm" asChild>
                                <Link
                                    href={logout()}
                                    as="button"
                                    replace
                                    onClick={handleLogout}
                                    className="text-muted-foreground"
                                >
                                    <LogOut className="mr-1.5 h-4 w-4" />
                                    Log out
                                </Link>
                            </Button>
                            <Button type="submit" disabled={processing}>
                                {processing ? 'Saving...' : 'Save and continue'}
                            </Button>
                        </div>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
