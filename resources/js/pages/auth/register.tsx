import { Head, useForm } from '@inertiajs/react';
import { useState, useRef } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

type RegisterProps = {
    recaptchaEnabled: boolean;
    recaptchaSiteKey: string | null;
};

const roleOptions = [
    { value: 'student', label: 'Student' },
    { value: 'organization', label: 'Organization' },
] as const;

function GoogleIcon({ className }: { className?: string }) {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
        >
            <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
                fill="#4285F4"
            />
            <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
            />
            <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
            />
            <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
            />
        </svg>
    );
}

export default function Register({
    recaptchaEnabled,
    recaptchaSiteKey,
}: RegisterProps) {
    const [selectedRole, setSelectedRole] = useState<string>('student');
    const captchaRef = useRef<ReCAPTCHA>(null);
    const requiresRecaptcha = recaptchaEnabled && recaptchaSiteKey !== null;

    const { data, setData, errors, post, processing } = useForm({
        name: '',
        acronym: '',
        email: '',
        password: '',
        password_confirmation: '',
        role: 'student',
        recaptcha_token: '',
    });

    const handleRoleChange = (role: string) => {
        setSelectedRole(role);
        setData('role', role);
    };

    const canContinue = !requiresRecaptcha || Boolean(data.recaptcha_token);

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/register');
    };

    return (
        <AuthLayout
            title="Create an account"
            description={
                selectedRole === 'organization'
                    ? 'Enter your organization details to create an account'
                    : 'Enter your student details to create an account'
            }
        >
            <Head title="Register" />

            {/* Role Selector Tabs */}
            <div className="mb-4 flex rounded-lg border bg-muted/50 p-1">
                {roleOptions.map((role) => (
                    <button
                        key={role.value}
                        type="button"
                        onClick={() => handleRoleChange(role.value)}
                        className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-all ${
                            selectedRole === role.value
                                ? 'bg-background text-foreground shadow-sm'
                                : 'text-muted-foreground hover:text-foreground'
                        }`}
                    >
                        {role.label}
                    </button>
                ))}
            </div>

            <div className="flex flex-col gap-6">
                <form onSubmit={handleSubmit} className="grid gap-4">
                    {selectedRole === 'organization' ? (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="name">Organization name</Label>
                                <input
                                    id="name"
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(event) =>
                                        setData('name', event.target.value)
                                    }
                                    autoComplete="organization"
                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="e.g. College of Computer Studies - Student Council"
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="acronym">
                                    Acronym <span className="text-xs text-muted-foreground font-normal">(Short Name)</span>
                                </Label>
                                <input
                                    id="acronym"
                                    type="text"
                                    value={data.acronym}
                                    onChange={(event) =>
                                        setData('acronym', event.target.value)
                                    }
                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="e.g. CCS-SC"
                                />
                                <InputError message={errors.acronym} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">Organization email address</Label>
                                <input
                                    id="email"
                                    type="email"
                                    required
                                    value={data.email}
                                    onChange={(event) =>
                                        setData('email', event.target.value)
                                    }
                                    autoComplete="email"
                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="org@my.cspc.edu.ph"
                                />
                                <InputError message={errors.email} />
                            </div>
                        </>
                    ) : (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="name">Full name</Label>
                                <input
                                    id="name"
                                    type="text"
                                    required
                                    value={data.name}
                                    onChange={(event) =>
                                        setData('name', event.target.value)
                                    }
                                    autoComplete="name"
                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="Your full name"
                                />
                                <InputError message={errors.name} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="email">Email address</Label>
                                <input
                                    id="email"
                                    type="email"
                                    required
                                    value={data.email}
                                    onChange={(event) =>
                                        setData('email', event.target.value)
                                    }
                                    autoComplete="email"
                                    className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="you@example.com"
                                />
                                <InputError message={errors.email} />
                            </div>
                        </>
                    )}

                    <div className="grid gap-2">
                        <Label htmlFor="password">Password</Label>
                        <input
                            id="password"
                            type="password"
                            required
                            value={data.password}
                            onChange={(event) =>
                                setData('password', event.target.value)
                            }
                            autoComplete="new-password"
                            className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            placeholder="••••••••"
                        />
                        <InputError message={errors.password} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="password_confirmation">
                            Confirm password
                        </Label>
                        <input
                            id="password_confirmation"
                            type="password"
                            required
                            value={data.password_confirmation}
                            onChange={(event) =>
                                setData(
                                    'password_confirmation',
                                    event.target.value,
                                )
                            }
                            autoComplete="new-password"
                            className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                            placeholder="••••••••"
                        />
                        <InputError message={errors.password_confirmation} />
                    </div>

                    {requiresRecaptcha && (
                        <div className="grid gap-2">
                            <Label>Verification</Label>
                            <ReCAPTCHA
                                ref={captchaRef}
                                sitekey={recaptchaSiteKey}
                                onChange={(token) =>
                                    setData('recaptcha_token', token ?? '')
                                }
                            />
                            <InputError message={errors.recaptcha_token} />
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={processing || !canContinue}
                        className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {processing ? 'Creating account...' : 'Create account'}
                    </button>
                </form>

                <div className="relative flex items-center">
                    <div className="flex-grow border-t border-border" />
                    <span className="mx-3 text-xs text-muted-foreground uppercase">
                        Or
                    </span>
                    <div className="flex-grow border-t border-border" />
                </div>

                <div>
                    <a
                        href={
                            canContinue
                                ? `/auth/google/${selectedRole}/redirect`
                                : '#'
                        }
                        onClick={(e) => !canContinue && e.preventDefault()}
                        className={`inline-flex w-full items-center justify-center gap-3 rounded-md border bg-background px-4 py-2.5 text-sm font-medium transition-colors ${
                            canContinue
                                ? 'hover:bg-accent'
                                : 'cursor-not-allowed opacity-50'
                        }`}
                    >
                        <GoogleIcon className="h-5 w-5" />
                        Sign up with Google as{' '}
                        {selectedRole === 'student'
                            ? 'Student'
                            : 'Organization'}
                    </a>
                    {requiresRecaptcha && !data.recaptcha_token && (
                        <p className="mt-2 text-center text-xs text-muted-foreground">
                            Complete the verification above to enable Google
                            registration.
                        </p>
                    )}
                </div>

                <div className="text-center text-sm text-muted-foreground">
                    Already have an account?{' '}
                    <TextLink href="/login" tabIndex={9}>
                        Log in
                    </TextLink>
                </div>
            </div>
        </AuthLayout>
    );
}
