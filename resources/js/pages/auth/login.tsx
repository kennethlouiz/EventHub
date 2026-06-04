import { Head, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { useRef } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

type Props = {
    status?: string;
    canRegister: boolean;
    recaptchaSiteKey: string;
    errors?: {
        google?: string;
    };
};

const roles = [
    { value: 'student', label: 'Student' },
    { value: 'organization', label: 'Organization' },
    { value: 'admin', label: 'Admin' },
] as const;

function GoogleIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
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

export default function Login({ status, canRegister, recaptchaSiteKey, errors: pageErrors }: Props) {
    const [selectedRole, setSelectedRole] = useState<string>('student');
    const captchaRef = useRef<ReCAPTCHA>(null);

    const { data, setData, errors, post, processing } = useForm({
        email: '',
        password: '',
        remember: false,
        role: 'student',
        recaptcha_token: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        post('/login', {
            onError: (errors) => {
                if (errors.email || errors.password || errors.recaptcha_token) {
                    toast.error('Login failed. Please check your credentials.');
                }

                setData('password', '');
                setData('recaptcha_token', '');
                captchaRef.current?.reset();
            },
        });
    };

    const roleLabel = selectedRole === 'student' ? 'Student' : selectedRole === 'organization' ? 'Organization' : 'Admin';

    const handleRoleChange = (role: string) => {
        setSelectedRole(role);
        setData('role', role);
        setData('recaptcha_token', '');
        captchaRef.current?.reset();
    };

    return (
        <AuthLayout
            title="Log in to your account"
            description="Select your role and sign in"
        >
            <Head title="Log in" />

            {/* Role Selector Tabs */}
            <div className="mb-4 flex rounded-lg border bg-muted/50 p-1">
                {roles.map((role) => (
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
                {/* Email / Password Sign-in (all roles) */}
                <form onSubmit={handleSubmit} autoComplete="off" className="grid gap-4">
                    <div className="grid gap-2">
                        <Label>Verification</Label>
                        <ReCAPTCHA
                            ref={captchaRef}
                            sitekey={recaptchaSiteKey}
                            onChange={(token) => setData('recaptcha_token', token ?? '')}
                        />
                        <InputError message={errors.recaptcha_token} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="email">Email Address</Label>
                        <input
                            id="email"
                            type="email"
                            required
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            autoComplete="off"
                            className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="you@example.com"
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="password">Password</Label>
                        <input
                            id="password"
                            type="password"
                            required
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            autoComplete="new-password"
                            className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="••••••••"
                        />
                        <InputError message={errors.password} />
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            id="remember"
                            type="checkbox"
                            checked={data.remember}
                            onChange={(e) => setData('remember', e.target.checked)}
                            className="rounded border border-input"
                        />
                        <Label htmlFor="remember" className="text-sm font-normal cursor-pointer">
                            Remember me
                        </Label>
                    </div>

                    <button
                        type="submit"
                        disabled={processing || !data.recaptcha_token}
                        className="w-full rounded-md bg-primary text-primary-foreground px-4 py-2.5 text-sm font-medium transition-colors hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {processing ? 'Signing in...' : `Sign in as ${roleLabel}`}
                    </button>
                </form>

                {/* Google Sign-in (students & organizations only) */}
                {selectedRole !== 'admin' && (
                    <div className="grid gap-4">
                        <div className="relative flex items-center">
                            <div className="flex-grow border-t border-border" />
                            <span className="mx-3 text-xs uppercase text-muted-foreground">Or</span>
                            <div className="flex-grow border-t border-border" />
                        </div>

                        <div>
                            <a
                                href={data.recaptcha_token ? `/auth/google/${selectedRole}/redirect` : '#'}
                                onClick={(e) => !data.recaptcha_token && e.preventDefault()}
                                className={`inline-flex w-full items-center justify-center gap-3 rounded-md border bg-background px-4 py-2.5 text-sm font-medium transition-colors ${
                                    data.recaptcha_token
                                        ? 'hover:bg-accent'
                                        : 'cursor-not-allowed opacity-50'
                                }`}
                            >
                                <GoogleIcon className="h-5 w-5" />
                                Sign in with Google as {roleLabel}
                            </a>
                            {!data.recaptcha_token && (
                                <p className="mt-2 text-center text-xs text-muted-foreground">
                                    Complete the verification above to enable Google sign-in.
                                </p>
                            )}
                        </div>
                    </div>
                )}

                {/* Google auth error */}
                {pageErrors?.google && (
                    <div className="text-center text-sm text-destructive">
                        {pageErrors.google}
                    </div>
                )}

                {canRegister && (
                    <div className="text-center text-sm text-muted-foreground">
                        Don't have an account?{' '}
                        <TextLink href="/register" tabIndex={5}>
                            Sign up
                        </TextLink>
                    </div>
                )}
            </div>

            {/* {status && (
                <div className="mt-4 text-center text-sm font-medium text-green-600">
                    {status}
                </div>
            )} */}
        </AuthLayout>
    );
}
