import { Head, Link, router, useForm } from '@inertiajs/react';
import { Building2, LogOut } from 'lucide-react';

import { store } from '@/actions/App/Http/Controllers/Organization/ProfileCompletionController';
import { AppearanceToggle } from '@/components/appearance-toggle';
import AvatarUpload from '@/components/avatar-upload';
import InputError from '@/components/input-error';
import { OrganizationAffiliationFields  } from '@/components/organization-affiliation-fields';
import type {OrganizationAffiliationType} from '@/components/organization-affiliation-fields';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { clearEventDraftSession } from '@/lib/event-drafts';
import { logout } from '@/routes';
import { store as avatarStore, destroy as avatarDestroy } from '@/routes/organization/avatar';

interface OrganizationData {
    name: string;
    email: string;
    avatar: string | null;
    avatar_type: string | null;
    acronym: string | null;
    affiliation_type?: 'college' | 'institutional' | null;
    department: string | null;
    description: string | null;
    office_location?: string | null;
}

interface CompleteProfileProps {
    organization: OrganizationData;
    departments: string[];
}

interface CompleteProfileForm {
    name: string;
    acronym: string;
    affiliation_type: OrganizationAffiliationType;
    department: string;
    description: string;
    office_location: string;
}

export default function CompleteOrganizationProfile({ organization, departments }: CompleteProfileProps) {
    const { data, setData, post, processing, errors } = useForm<CompleteProfileForm>({
        name: organization.name ?? '',
        acronym: organization.acronym ?? '',
        affiliation_type: organization.affiliation_type === 'institutional' ? 'institutional' : 'college',
        department: organization.department ?? '',
        description: organization.description ?? '',
        office_location: organization.office_location ?? '',
    });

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
                        <Building2 className="h-6 w-6" />
                    </div>
                    <CardTitle className="text-2xl">Complete your profile</CardTitle>
                    <CardDescription>
                        Before you continue, please fill out your organization details. This is required to use EventHub.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={submit} className="grid gap-5">
                        <div className="flex justify-center">
                            <AvatarUpload
                                currentAvatar={organization.avatar}
                                fallback={organization.name?.substring(0, 1) ?? '?'}
                                uploadUrl={avatarStore.url()}
                                deleteUrl={avatarDestroy.url()}
                                avatarType={organization.avatar_type}
                                className="h-24 w-24"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="email">Email Address</Label>
                            <Input id="email" type="email" value={organization.email} readOnly disabled className="cursor-not-allowed opacity-70" />
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <div className="grid gap-2">
                                <Label htmlFor="name">Organization Name</Label>
                                <Input
                                    id="name"
                                    value={data.name}
                                    maxLength={255}
                                    onChange={(e) => setData('name', e.target.value)}
                                    placeholder="e.g. Computer Science Society"
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="acronym">Acronym</Label>
                                <Input
                                    id="acronym"
                                    value={data.acronym}
                                    maxLength={50}
                                    onChange={(e) => setData('acronym', e.target.value)}
                                    placeholder="e.g. CSS"
                                />
                                <InputError message={errors.acronym} />
                            </div>
                        </div>

                        <OrganizationAffiliationFields
                            affiliationType={data.affiliation_type}
                            department={data.department}
                            departmentCodes={departments}
                            errors={{
                                affiliation_type: errors.affiliation_type,
                                department: errors.department,
                            }}
                            onAffiliationTypeChange={(value) => {
                                setData('affiliation_type', value);
                                if (value === 'institutional') {
                                    setData('department', '');
                                }
                            }}
                            onDepartmentChange={(value) => setData('department', value)}
                        />

                        <div className="grid gap-2">
                            <Label htmlFor="office_location">Office Location / Headquarters (optional)</Label>
                            <Input
                                id="office_location"
                                value={data.office_location}
                                maxLength={255}
                                onChange={(e) => setData('office_location', e.target.value)}
                                placeholder="e.g. Student Center Rm 204, OSAS Hub Desk 3, or Beside CCS Lab 2"
                            />
                            <p className="text-xs text-muted-foreground">
                                Let students know where your office or headquarters is physically located on campus.
                            </p>
                            <InputError message={errors.office_location} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="description">Description (optional)</Label>
                            <Textarea
                                id="description"
                                value={data.description}
                                maxLength={2000}
                                onChange={(e) => setData('description', e.target.value)}
                                placeholder="Tell students what your organization is about..."
                                rows={4}
                            />
                            <InputError message={errors.description} />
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
