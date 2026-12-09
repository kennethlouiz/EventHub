import { Head, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    Eye,
    EyeOff,
    KeyRound,
    RefreshCw,
    ShieldAlert,
    X,
    GraduationCap,
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { Turnstile, useTurnstile } from 'react-turnstile';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useDepartmentCatalog } from '@/hooks/use-academic-catalog';

import AuthLayout from '@/layouts/auth-layout';

type RegisterProps = {
    turnstileEnabled: boolean;
    turnstileSiteKey: string | null;
    otpSent?: boolean;
    pendingEmail?: string;
    demoOtp?: string | null;
    departments?: Array<{ code: string; label: string }>;
    errors?: {
        google?: string;
    };
};

/**
 * Stage organization signup, then verify/resend the emailed registration code.
 *
 * Pending registration is server-session state, not an account already created.
 * Resend timing and visible stages reflect server props; validation, expiry and
 * final creation remain in RegisterController.
 */
export default function Register({
    turnstileEnabled,
    turnstileSiteKey,
    otpSent = false,
    pendingEmail = '',
    errors: pageErrors,
}: RegisterProps) {
    const { getAllDepartments } = useDepartmentCatalog();
    const [isOtpStep, setIsOtpStep] = useState<boolean>(Boolean(otpSent));
    const [resendCooldown, setResendCooldown] = useState<number>(0);
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
    const requiresCaptcha = turnstileEnabled && turnstileSiteKey !== null;

    const { data, setData, errors, post, processing } = useForm({
        name: '',
        acronym: '',
        affiliation_type: 'college',
        department: '',
        description: '',
        email: '',
        password: '',
        password_confirmation: '',
        role: 'organization',
        turnstile_token: '',
    });

    const otpForm = useForm({
        email: pendingEmail || '',
        code: '',
    });

    const resendForm = useForm({
        email: pendingEmail || '',
    });

    useEffect(() => {
        if (otpSent && pendingEmail) {
            setIsOtpStep(true);
            otpForm.setData('email', pendingEmail);
            resendForm.setData('email', pendingEmail);
            setResendCooldown(60);
        }
    }, [otpSent, pendingEmail]);

    useEffect(() => {
        if (resendCooldown > 0) {
            const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [resendCooldown]);

    const canContinue = !requiresCaptcha || Boolean(data.turnstile_token);

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/register', {
            onSuccess: () => {
                setIsOtpStep(true);
                otpForm.setData('email', data.email);
                resendForm.setData('email', data.email);
                setResendCooldown(60);
            },
        });
    };

    const handleVerifyOtp = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        otpForm.post('/register/organization/verify-otp');
    };

    const handleResendOtp = () => {
        if (resendCooldown > 0) return;
        resendForm.post('/register/organization/resend-otp', {
            onSuccess: () => setResendCooldown(60),
        });
    };

    const deptList = getAllDepartments();

    const passwordRules = [
        { label: 'At least 8 characters', met: data.password.length >= 8 },
        { label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(data.password) },
        { label: 'One lowercase letter (a-z)', met: /[a-z]/.test(data.password) },
        { label: 'One number (0-9)', met: /[0-9]/.test(data.password) },
        { label: 'One special symbol (!@#$%^&*...)', met: /[^A-Za-z0-9]/.test(data.password) },
    ];
    const metRulesCount = passwordRules.filter((r) => r.met).length;
    const isPasswordStrong = metRulesCount === passwordRules.length;
    const passwordsMatch = Boolean(
        data.password &&
        data.password_confirmation &&
        data.password === data.password_confirmation
    );

    const isOrgReady =
        data.name.trim().length > 0 &&
        (data.affiliation_type === 'institutional' || Boolean(data.department));
    const canSubmit =
        !processing &&
        canContinue &&
        isPasswordStrong &&
        passwordsMatch &&
        data.email.trim().length > 0 &&
        isOrgReady;

    return (
        <AuthLayout
            showPrivacyNotice
            title={isOtpStep ? 'Verify your email' : 'Register Organization'}
            description={
                isOtpStep
                    ? `Enter the 6-digit code sent to ${otpForm.data.email || data.email}`
                    : 'Create an account for your recognized student organization or campus club'
            }
        >
            <Head title={isOtpStep ? 'Verify Email' : 'Register Organization'} />

            {!isOtpStep && (
                <div className="mb-2 flex items-start gap-3 rounded-xl border border-primary/20 bg-primary/5 p-3.5 text-xs text-muted-foreground shadow-xs">
                    <GraduationCap className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                        <p className="font-semibold text-foreground">Are you a CSPC student?</p>
                        <p className="leading-relaxed">
                            Students do not need to register! Just{' '}
                            <TextLink href="/login" className="font-semibold text-primary underline underline-offset-4">
                                sign in with your CSPC Email
                            </TextLink>{' '}
                            to automatically activate your student account.
                        </p>
                    </div>
                </div>
            )}

            <div className="flex flex-col gap-6 w-full min-w-0">
                {isOtpStep ? (
                    /* ─── OTP Verification Step ─── */
                    <form onSubmit={handleVerifyOtp} className="flex flex-col gap-5 w-full min-w-0">
                        <div className="flex flex-col items-center justify-center text-center p-4 rounded-xl bg-muted/40 border border-border">
                            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary mb-3">
                                <KeyRound className="h-6 w-6" />
                            </div>
                            <h3 className="font-semibold text-foreground text-sm">Security Verification Code</h3>
                            <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                                We sent a 6-digit verification code to{' '}
                                <strong className="text-foreground">{otpForm.data.email || data.email}</strong>.
                            </p>
                        </div>

                        <div className="flex flex-col items-center gap-2 w-full min-w-0">
                            <Label htmlFor="code" className="sr-only">Verification Code</Label>
                            <InputOTP
                                id="code"
                                maxLength={6}
                                value={otpForm.data.code}
                                onChange={(val) => otpForm.setData('code', val)}
                                autoFocus
                            >
                                <InputOTPGroup>
                                    {Array.from({ length: 6 }).map((_, index) => (
                                        <InputOTPSlot key={index} index={index} />
                                    ))}
                                </InputOTPGroup>
                            </InputOTP>
                            <InputError message={otpForm.errors.code || resendForm.errors.email} />
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Button
                                type="submit"
                                disabled={otpForm.processing || otpForm.data.code.length < 6}
                                className="w-full"
                            >
                                {otpForm.processing ? 'Verifying...' : 'Verify & Continue'}
                            </Button>

                            <div className="flex items-center justify-between text-xs pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsOtpStep(false)}
                                    className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                    Change details
                                </button>

                                <button
                                    type="button"
                                    onClick={handleResendOtp}
                                    disabled={resendCooldown > 0 || resendForm.processing}
                                    className="inline-flex items-center gap-1 text-primary hover:underline disabled:opacity-50 disabled:no-underline"
                                >
                                    <RefreshCw className={`h-3 w-3 ${resendForm.processing ? 'animate-spin' : ''}`} />
                                    {resendCooldown > 0
                                        ? `Resend code in ${resendCooldown}s`
                                        : 'Resend code'}
                                </button>
                            </div>
                        </div>
                    </form>
                ) : (
                    /* ─── Organization Registration Form Step ─── */
                    <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-full min-w-0">
                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="name">Organization name</Label>
                            <input
                                id="name"
                                type="text"
                                required
                                maxLength={255}
                                value={data.name}
                                onChange={(event) =>
                                    setData('name', event.target.value)
                                }
                                autoComplete="organization"
                                className="w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                placeholder="e.g. CSPC Supreme Student Council"
                            />
                            <InputError message={errors.name} />
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="acronym">
                                Acronym <span className="text-xs text-muted-foreground font-normal">(Short Name)</span>
                            </Label>
                            <input
                                id="acronym"
                                type="text"
                                required
                                maxLength={50}
                                value={data.acronym}
                                onChange={(event) =>
                                    setData('acronym', event.target.value)
                                }
                                className="w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                placeholder="e.g. CSPC - SSC"
                            />
                            <InputError message={errors.acronym} />
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label>Affiliation</Label>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <button
                                    type="button"
                                    onClick={() => setData('affiliation_type', 'college')}
                                    className={`rounded-xl border-2 p-3 text-left text-sm transition-colors ${
                                        data.affiliation_type === 'college'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-border/70 hover:bg-muted/30'
                                    }`}
                                >
                                    <span className="block font-semibold">College-based</span>
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                        Affiliated with a CSPC college or campus.
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setData('affiliation_type', 'institutional');
                                        setData('department', '');
                                    }}
                                    className={`rounded-xl border-2 p-3 text-left text-sm transition-colors ${
                                        data.affiliation_type === 'institutional'
                                            ? 'border-primary bg-primary/10'
                                            : 'border-border/70 hover:bg-muted/30'
                                    }`}
                                >
                                    <span className="block font-semibold">Institutional organization</span>
                                    <span className="mt-1 block text-xs text-muted-foreground">
                                        Campus-wide, not under a college.
                                    </span>
                                </button>
                            </div>
                            <InputError message={errors.affiliation_type} />
                        </div>

                        {data.affiliation_type === 'college' && (
                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="department">College / campus</Label>
                            <Select
                                value={data.department}
                                onValueChange={(value) => setData('department', value)}
                            >
                                <SelectTrigger id="department" className="w-full min-w-0">
                                    <SelectValue placeholder="Select department" />
                                </SelectTrigger>
                                <SelectContent>
                                    {deptList.map((dept) => (
                                        <SelectItem key={dept.code} value={dept.code}>
                                            {dept.code} — {dept.label}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <InputError message={errors.department} />
                        </div>
                        )}

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="description">
                                Description <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                            </Label>
                            <Textarea
                                id="description"
                                value={data.description}
                                onChange={(event) => setData('description', event.target.value)}
                                rows={3}
                                maxLength={2000}
                                className="w-full min-w-0"
                                placeholder="Tell students what your organization is about..."
                            />
                            <InputError message={errors.description} />
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="email">Organization email address</Label>
                            <input
                                id="email"
                                type="email"
                                required
                                maxLength={255}
                                value={data.email}
                                onChange={(event) =>
                                    setData('email', event.target.value)
                                }
                                autoComplete="email"
                                className="w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                placeholder="org@cspc.edu.ph"
                            />
                            <p className="text-xs text-muted-foreground">
                                Use an active email. CSPC Email is recommended. Other email addresses are accepted. A verification OTP will be sent.
                            </p>
                            <InputError message={errors.email} />
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="password">Password</Label>
                            <div className="relative w-full">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    maxLength={128}
                                    value={data.password}
                                    onChange={(event) =>
                                        setData('password', event.target.value)
                                    }
                                    autoComplete="new-password"
                                    className="w-full min-w-0 rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="Create a strong password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                                    tabIndex={-1}
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                            </div>
                            <InputError message={errors.password} />

                            {/* Password Security Meter & Requirements Checklist */}
                            <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-2.5 text-xs mt-1 w-full min-w-0">
                                <div className="space-y-1">
                                    <div className="flex items-center justify-between font-medium">
                                        <span className="text-muted-foreground">Password strength</span>
                                        <span
                                            className={
                                                metRulesCount <= 2
                                                    ? 'text-destructive'
                                                    : metRulesCount <= 4
                                                        ? 'text-amber-500'
                                                        : 'text-emerald-600 dark:text-emerald-400'
                                            }
                                        >
                                            {metRulesCount <= 2
                                                ? 'Weak'
                                                : metRulesCount <= 4
                                                    ? 'Moderate'
                                                    : 'Strong'}
                                        </span>
                                    </div>
                                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden flex gap-1">
                                        {[1, 2, 3, 4, 5].map((step) => (
                                            <div
                                                key={step}
                                                className={`h-full flex-1 rounded-full transition-all duration-300 ${
                                                    metRulesCount >= step
                                                        ? metRulesCount <= 2
                                                            ? 'bg-destructive'
                                                            : metRulesCount <= 4
                                                                ? 'bg-amber-500'
                                                                : 'bg-emerald-500'
                                                        : 'bg-muted-foreground/20'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="space-y-1.5 pt-1 border-t border-border/50">
                                    {passwordRules.map((rule, idx) => (
                                        <div
                                            key={idx}
                                            className={`flex items-center gap-1.5 transition-colors ${
                                                rule.met
                                                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                                    : 'text-muted-foreground'
                                            }`}
                                        >
                                            {rule.met ? (
                                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                            ) : (
                                                <div className="h-3.5 w-3.5 rounded-full border border-muted-foreground/40 shrink-0" />
                                            )}
                                            <span>{rule.label}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="flex flex-col gap-2 w-full min-w-0">
                            <Label htmlFor="password_confirmation">Confirm password</Label>
                            <div className="relative w-full">
                                <input
                                    id="password_confirmation"
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    required
                                    maxLength={128}
                                    value={data.password_confirmation}
                                    onChange={(event) =>
                                        setData('password_confirmation', event.target.value)
                                    }
                                    autoComplete="new-password"
                                    className="w-full min-w-0 rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="Confirm your password"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                                    tabIndex={-1}
                                >
                                    {showConfirmPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                            </div>
                            <InputError message={errors.password_confirmation} />

                            {data.password_confirmation.length > 0 && (
                                <div className="text-[11px] flex items-center gap-1 pt-0.5">
                                    {passwordsMatch ? (
                                        <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                                            <Check className="h-3 w-3" /> Passwords match
                                        </span>
                                    ) : (
                                        <span className="text-destructive flex items-center gap-1 font-medium">
                                            <X className="h-3 w-3" /> Passwords do not match
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        {requiresCaptcha && (
                            <div className="flex flex-col gap-2 w-full min-w-0">
                                <Label>Verification</Label>
                                <div className="w-full flex justify-center overflow-x-auto min-w-0 py-1">
                                    <Turnstile
                                        sitekey={turnstileSiteKey!}
                                        size="flexible"
                                        onVerify={(token) => setData('turnstile_token', token)}
                                        onExpire={() => setData('turnstile_token', '')}
                                    />
                                </div>
                                <InputError message={errors.turnstile_token} />
                            </div>
                        )}

                        {(data.password.length > 0 || data.password_confirmation.length > 0) && (!isPasswordStrong || !passwordsMatch) && (
                            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs">
                                <ShieldAlert className="h-4 w-4 shrink-0" />
                                <span>
                                    {!isPasswordStrong
                                        ? 'Password must satisfy all 5 security requirements above.'
                                        : 'Passwords do not match.'}
                                </span>
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={processing || !canSubmit}
                            className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 shadow-sm"
                        >
                            {processing ? 'Sending verification code...' : 'Send Verification Code'}
                        </button>
                    </form>
                )}

                {/* Google auth error */}
                {pageErrors?.google && (
                    <div className="text-center text-sm text-destructive">
                        {pageErrors.google}
                    </div>
                )}

                {!isOtpStep && (
                    <div className="text-center text-xs text-muted-foreground pt-1 border-t border-border/50">
                        Already have an account?{' '}
                        <TextLink href="/login" tabIndex={9} className="font-semibold text-primary underline underline-offset-4">
                            Sign in
                        </TextLink>
                    </div>
                )}
            </div>
        </AuthLayout>
    );
}
