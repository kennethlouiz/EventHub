import { Head, Link, useForm } from '@inertiajs/react';
import { GraduationCap, LogOut } from 'lucide-react';

import { store } from '@/actions/App/Http/Controllers/Student/ProfileCompletionController';
import { AppearanceToggle } from '@/components/appearance-toggle';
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
import { logout } from '@/routes';

interface StudentData {
    name: string;
    email: string;
    student_number: string | null;
    department: string | null;
    course: string | null;
    year_level: string | null;
    section: string | null;
}

interface CompleteProfileProps {
    student: StudentData;
    yearLevels: string[];
}

const DEPARTMENTS = [
    'College of Engineering and Architecture (CEA)',
    'College of Computer Studies (CCS)',
    'College of Health Sciences (CHS)',
    'College of Tourism, Hospitality and Business Managament (CTHBM)',
    'College of Technological and Developmental Education (CTDE)',
    'College of Arts and Sciences (CAS)',
    'Buhi Campus',
];

const PROGRAMS_BY_DEPARTMENT: Record<string, string[]> = {
    'College of Engineering and Architecture (CEA)': [
        'Bachelor of Science in Civil Engineering',
        'Bachelor of Science in Electrical Engineering',
        'Bachelor of Science in Electronics Engineering',
        'Bachelor of Science in Mechanical Engineering',
        'Bachelor of Science in Architecture',
        'Bachelor of Science in Computer Engineering',
    ],
    'College of Computer Studies (CCS)': [
        'Bachelor of Science in Information Technology',
        'Bachelor of Science in Computer Science',
        'Bachelor of Library and Information Science',
        'Bachelor of Science in Information Systems',
    ],
    'College of Health Sciences (CHS)': [
        'Bachelor of Science in Nursing',
        'Bachelor of Science in Midwifery',
    ],
    'College of Tourism, Hospitality and Business Managament (CTHBM)': [
        'Bachelor of Science in Office Administration',
        'Bachelor of Science in Hospitality Management',
        'Bachelor of Science in Entrepreneurship',
        'Bachelor of Science in Tourism Management',
        'Bachelor of Science in Business Administration major in Financial Management',
    ],
    'College of Technological and Developmental Education (CTDE)': [
        'Bachelor of Technical-Vocational Teacher Education, major in: Food Service Management',
        'Bachelor of Technical-Vocational Teacher Education, major in: Electronics Technology',
        'Bachelor of Technical-Vocational Teacher Education, major in: Fish Processing',
        'Bachelor of Special Needs Education',
        'Bachelor of Physical Education',
        'Bachelor of Culture and Arts Education',
    ],
    'College of Arts and Sciences (CAS)': [
        'Bachelor in Human Services',
        'Bachelor of Arts in English Language Studies',
        'Bachelor of Science in Development Communication',
        'Bachelor of Public Administration',
        'Bachelor of Science in Mathematics',
        'Bachelor of Science in Applied Mathematics',
    ],
    'Buhi Campus': [
        'Bachelor of Science in Office Administration',
        'Bachelor of Early Childhood Education',
    ],
};

const PROGRAM_SECTION_RULES: Record<string, string> = {
    'Bachelor of Science in Nursing': 'N',
    'Bachelor of Science in Information Technology': 'H',
};

const DEFAULT_SECTION_MAX = 'D';

function buildSectionOptions(program: string): string[] {
    const maxLetter = PROGRAM_SECTION_RULES[program] ?? DEFAULT_SECTION_MAX;
    const startCode = 'A'.charCodeAt(0);
    const endCode = maxLetter.charCodeAt(0);
    const sections: string[] = [];

    for (let code = startCode; code <= endCode; code += 1) {
        sections.push(String.fromCharCode(code));
    }

    return sections;
}

export default function CompleteStudentProfile({ student, yearLevels }: CompleteProfileProps) {
    const { data, setData, post, processing, errors } = useForm({
        name: student.name ?? '',
        student_number: student.student_number ?? '',
        department: student.department ?? '',
        course: student.course ?? '',
        year_level: student.year_level ?? '',
        section: student.section ?? '',
    });

    const programs = data.department ? PROGRAMS_BY_DEPARTMENT[data.department] ?? [] : [];
    const sections = data.course ? buildSectionOptions(data.course) : [];

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post(store.url());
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
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input id="email" type="email" value={student.email} readOnly disabled className="cursor-not-allowed opacity-70" />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="name">Full Name</Label>
                            <Input id="name" value={data.name} onChange={(e) => setData('name', e.target.value)} placeholder="Juan Dela Cruz" />
                            <InputError message={errors.name} />
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="student_number">Student Number</Label>
                                <Input
                                    id="student_number"
                                    value={data.student_number}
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
                                        {DEPARTMENTS.map((dept) => (
                                            <SelectItem key={dept} value={dept}>
                                                {dept}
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
                                            <SelectItem key={program} value={program}>
                                                {program}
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
                                        {yearLevels.map((level) => (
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
                                <Link href={logout()} as="button" className="text-muted-foreground">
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
