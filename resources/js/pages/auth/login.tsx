import { Head, useForm } from '@inertiajs/react';
import {
    Eye,
    EyeOff,
    Info,
} from 'lucide-react';
import { useState } from 'react';
import { Turnstile, useTurnstile } from 'react-turnstile';
import { toast } from 'sonner';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

type Props = {
    status?: string;
    canRegister: boolean;
    canResetPassword?: boolean;
    turnstileEnabled: boolean;
    turnstileSiteKey: string | null;
    errors?: {
        google?: string;
    };
};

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

/**
 * Submit password credentials/Turnstile or begin institutional Google sign-in.
 *
 * Server redirects select the guard and any two-factor challenge. Page/field
 * errors remain server-owned; button visibility is not an authorization boundary.
 */
export default function Login({ canRegister, canResetPassword = true, turnstileEnabled, turnstileSiteKey, errors: pageErrors }: Props) {
    const turnstile = useTurnstile();
    const [showPassword, setShowPassword] = useState(false);

    const redirectParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('redirect') : null;
    const googleRedirectUrl = redirectParam
        ? `/auth/google/student/redirect?redirect=${encodeURIComponent(redirectParam)}`
        : '/auth/google/student/redirect';

    const { data, setData, errors, post, processing } = useForm({
        email: '',
        password: '',
        remember: false,
        turnstile_token: '',
    });

    const isStudentEmailEntered = data.email.trim().toLowerCase().includes('@my.cspc.edu.ph');

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        post('/login', {
            onError: (formErrors) => {
                if (formErrors.email || formErrors.password || formErrors.turnstile_token) {
                    toast.error('Login failed. Please check your credentials.');
                }

                setData('password', '');
                setData('turnstile_token', '');
                turnstile?.reset();
            },
        });
    };

    const requiresCaptcha = turnstileEnabled && turnstileSiteKey !== null;
    const canSubmit = !requiresCaptcha || Boolean(data.turnstile_token);

    return (
        <AuthLayout
            showPrivacyNotice
            title="Sign In to EventHub"
            description="Sign in using your valid credentials"
        >
            <Head title="Log in" />

            <div className="flex flex-col gap-4 w-full min-w-0">
                {/* ─── 1. INPUT FIELDS ─── */}
                <form onSubmit={handleSubmit} autoComplete="off" className="flex flex-col gap-3 w-full min-w-0">
                    <div className="flex flex-col gap-1.5 w-full min-w-0">
                        <Label htmlFor="email" className="text-xs">Email Address</Label>
                        <input
                            id="email"
                            type="email"
                            required
                            maxLength={255}
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            autoComplete="username"
                            className="w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            placeholder="organization@cspc.edu.ph"
                        />
                        <InputError message={errors.email} />

                        {/* Real-time Student Email Hint */}
                        {isStudentEmailEntered && (
                            <div className="flex items-center gap-1.5 p-2 rounded-md bg-blue-500/10 border border-blue-500/20 text-blue-700 dark:text-blue-300 text-xs">
                                <Info className="h-3.5 w-3.5 shrink-0" />
                                <span className="text-[11px]">
                                    Student email detected — please use <strong>Continue with CSPC Email</strong> below.
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5 w-full min-w-0">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="password" className="text-xs">Password</Label>
                            {canResetPassword && (
                                <TextLink
                                    href="/forgot-password"
                                    className="text-xs text-muted-foreground hover:text-foreground no-underline hover:underline"
                                    tabIndex={4}
                                >
                                    Forgot password?
                                </TextLink>
                            )}
                        </div>
                        <div className="relative">
                            <input
                                id="password"
                                type={showPassword ? 'text' : 'password'}
                                required
                                maxLength={128}
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                autoComplete="current-password"
                                className="w-full min-w-0 rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                placeholder="••••••••"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword(!showPassword)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                            </button>
                        </div>
                        <InputError message={errors.password} />
                    </div>

                    <button
                        type="submit"
                        disabled={processing || !canSubmit}
                        className="w-full rounded-md bg-primary text-primary-foreground px-4 py-2 text-sm font-medium transition-colors hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
                    >
                        {processing ? 'Signing in...' : 'Sign in'}
                    </button>
                </form>

                {/* ─── DIVIDER ─── */}
                <div className="relative flex items-center justify-center my-0.5">
                    <div className="w-full border-t border-border" />
                    <span className="absolute bg-background px-2 text-[11px] uppercase tracking-wider text-muted-foreground">
                        or
                    </span>
                </div>

                {/* ─── 2. GOOGLE LOGIN ─── */}
                <div className="flex flex-col gap-1.5 w-full min-w-0">
                    <a
                        href={canSubmit ? googleRedirectUrl : '#'}
                        onClick={(e) => !canSubmit && e.preventDefault()}
                        className={`inline-flex min-h-11 w-full items-center justify-center gap-2.5 rounded-md border border-border bg-background px-4 py-2.5 text-sm font-medium transition-colors shadow-xs ${canSubmit
                            ? 'hover:bg-accent hover:border-primary/40 active:scale-[0.99]'
                            : 'cursor-not-allowed opacity-50'
                            }`}
                    >
                        <GoogleIcon className="h-4 w-4 shrink-0" />
                        <span>Continue with CSPC Email</span>
                    </a>
                    <p className="text-center text-[11px] text-muted-foreground">
                        For students with <strong>@my.cspc.edu.ph</strong> accounts
                    </p>
                </div>

                {/* ─── 3. TURNSTILE ─── */}
                {requiresCaptcha && (
                    <div className="flex flex-col items-center justify-center gap-1.5 w-full min-w-0 pt-0.5">
                        <div className="w-full flex justify-center overflow-x-auto min-w-0">
                            <Turnstile
                                sitekey={turnstileSiteKey!}
                                size="flexible"
                                onVerify={(token) => setData('turnstile_token', token)}
                                onExpire={() => setData('turnstile_token', '')}
                            />
                        </div>
                        {!canSubmit && (
                            <p className="text-center text-[11px] text-muted-foreground">
                                Complete security check to enable sign-in.
                            </p>
                        )}
                        <InputError message={errors.turnstile_token} />
                    </div>
                )}

                {/* Google auth error */}
                {pageErrors?.google && (
                    <div className="rounded-md border border-destructive/20 bg-destructive/10 p-2 text-center text-xs text-destructive">
                        {pageErrors.google}
                    </div>
                )}

                {/* Registration link for campus organizations */}
                {canRegister && (
                    <div className="text-center text-xs text-muted-foreground pt-1 border-t border-border/50">
                       Have a student club or organization?{' '}
                        <TextLink href="/register" tabIndex={5} className="font-semibold text-primary underline underline-offset-4">
                            Register Organization
                        </TextLink>
                    </div>
                )}
            </div>
        </AuthLayout>
    );
}
