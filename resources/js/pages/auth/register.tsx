import { Head, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    CheckCircle2,
    Eye,
    EyeOff,
    KeyRound,
    Mail,
    RefreshCw,
    ShieldAlert,
    ShieldCheck,
    X,
} from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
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
import { getAllDepartments } from '@/config/department-colors';
import AuthLayout from '@/layouts/auth-layout';

type RegisterProps = {
    recaptchaEnabled: boolean;
    recaptchaSiteKey: string | null;
    otpSent?: boolean;
    pendingEmail?: string;
    demoOtp?: string | null;
    departments?: Array<{ code: string; label: string }>;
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
    otpSent = false,
    pendingEmail = '',
    departments = [],
}: RegisterProps) {
    const [selectedRole, setSelectedRole] = useState<string>('student');
    const [isOtpStep, setIsOtpStep] = useState<boolean>(Boolean(otpSent));
    const [resendCooldown, setResendCooldown] = useState<number>(0);
    const [showPassword, setShowPassword] = useState<boolean>(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState<boolean>(false);
    const captchaRef = useRef<ReCAPTCHA>(null);
    const requiresRecaptcha = recaptchaEnabled && recaptchaSiteKey !== null;

    const { data, setData, errors, post, processing } = useForm({
        name: '',
        acronym: '',
        department: '',
        description: '',
        email: '',
        password: '',
        password_confirmation: '',
        role: 'student',
        recaptcha_token: '',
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

    const handleRoleChange = (role: string) => {
        setSelectedRole(role);
        setData('role', role);
        setIsOtpStep(false);
    };

    const canContinue = !requiresRecaptcha || Boolean(data.recaptcha_token);

    const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/register', {
            onSuccess: () => {
                if (selectedRole === 'organization') {
                    setIsOtpStep(true);
                    otpForm.setData('email', data.email);
                    resendForm.setData('email', data.email);
                    setResendCooldown(60);
                }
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

    const deptList = departments && departments.length > 0
        ? departments
        : getAllDepartments().map((d) => ({ code: d.code, label: d.label }));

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

    const isOrgReady = selectedRole !== 'organization' || (Boolean(data.department) && data.name.trim().length > 0);
    const canSubmit =
        !processing &&
        canContinue &&
        isPasswordStrong &&
        passwordsMatch &&
        data.email.trim().length > 0 &&
        isOrgReady;

    return (
        <AuthLayout
            title={isOtpStep ? 'Verify your email' : 'Create an account'}
            description={
                isOtpStep
                    ? `Enter the 6-digit code sent to ${otpForm.data.email || data.email}`
                    : selectedRole === 'organization'
                        ? 'Enter your organization details to create an account'
                        : 'Enter your student details to create an account'
            }
        >
            <Head title={isOtpStep ? 'Verify Email' : 'Register'} />

            {!isOtpStep && (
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
            )}

            <div className="flex flex-col gap-6">
                {isOtpStep ? (
                    /* ─── OTP Verification Step ─── */
                    <form onSubmit={handleVerifyOtp} className="grid gap-5">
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

                        <div className="flex flex-col items-center gap-2">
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

                        <div className="flex flex-col gap-2">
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
                    /* ─── Registration Form Step ─── */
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
                                        placeholder="e.g. Junior Philippine Computer Society"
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
                                        required
                                        value={data.acronym}
                                        onChange={(event) =>
                                            setData('acronym', event.target.value)
                                        }
                                        className="rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                        placeholder="e.g. JPCS"
                                    />
                                    <InputError message={errors.acronym} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="department">Department</Label>
                                    <Select
                                        value={data.department}
                                        onValueChange={(value) => setData('department', value)}
                                    >
                                        <SelectTrigger id="department" className="w-full">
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

                                <div className="grid gap-2">
                                    <Label htmlFor="description">
                                        Description <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                                    </Label>
                                    <Textarea
                                        id="description"
                                        value={data.description}
                                        onChange={(event) => setData('description', event.target.value)}
                                        rows={3}
                                        placeholder="Tell students what your organization is about..."
                                    />
                                    <InputError message={errors.description} />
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
                                        placeholder="org@cspc.edu.ph"
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        Accepts institutional accounts (@cspc.edu.ph or @my.cspc.edu.ph). A verification OTP will be sent.
                                    </p>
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
                                    <Label htmlFor="email">Student email address</Label>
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
                                        placeholder="student@my.cspc.edu.ph"
                                    />
                                    <InputError message={errors.email} />
                                </div>
                            </>
                        )}

                        <div className="grid gap-2">
                            <Label htmlFor="password">Password</Label>
                            <div className="relative">
                                <input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    value={data.password}
                                    onChange={(event) =>
                                        setData('password', event.target.value)
                                    }
                                    autoComplete="new-password"
                                    className="w-full rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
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
                            <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-2.5 text-xs mt-1">
                                <div className="space-y-1">
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-muted-foreground font-medium flex items-center gap-1">
                                            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                                            Password Security Requirements:
                                        </span>
                                        <span
                                            className={`font-semibold ${
                                                data.password.length === 0
                                                    ? 'text-muted-foreground'
                                                    : metRulesCount <= 2
                                                      ? 'text-destructive'
                                                      : metRulesCount <= 4
                                                        ? 'text-amber-500'
                                                        : 'text-emerald-600 dark:text-emerald-400'
                                            }`}
                                        >
                                            {data.password.length === 0
                                                ? 'Strict Security Required'
                                                : metRulesCount <= 2
                                                  ? 'Weak'
                                                  : metRulesCount <= 4
                                                    ? 'Moderate'
                                                    : 'Strong & Secured'}
                                        </span>
                                    </div>
                                    <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden flex gap-1">
                                        {[1, 2, 3, 4, 5].map((level) => (
                                            <div
                                                key={level}
                                                className={`h-full flex-1 rounded-full transition-all ${
                                                    metRulesCount >= level
                                                        ? metRulesCount <= 2
                                                            ? 'bg-destructive'
                                                            : metRulesCount <= 4
                                                              ? 'bg-amber-500'
                                                              : 'bg-emerald-500'
                                                        : 'bg-border'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-0.5">
                                    {passwordRules.map((rule, idx) => (
                                        <div
                                            key={idx}
                                            className={`flex items-center gap-1.5 text-[11px] transition-colors ${
                                                rule.met
                                                    ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                                    : 'text-muted-foreground'
                                            }`}
                                        >
                                            {rule.met ? (
                                                <Check className="h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                            ) : (
                                                <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/40 ml-0.5 mr-1 shrink-0" />
                                            )}
                                            <span>{rule.label}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password_confirmation">
                                Confirm password
                            </Label>
                            <div className="relative">
                                <input
                                    id="password_confirmation"
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    required
                                    value={data.password_confirmation}
                                    onChange={(event) =>
                                        setData(
                                            'password_confirmation',
                                            event.target.value,
                                        )
                                    }
                                    autoComplete="new-password"
                                    className="w-full rounded-md border border-input bg-background pl-3 pr-10 py-2 text-sm placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                                    placeholder="Re-enter password"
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
                            {processing
                                ? selectedRole === 'organization'
                                    ? 'Sending verification code...'
                                    : 'Creating account...'
                                : selectedRole === 'organization'
                                    ? 'Send Verification Code'
                                    : 'Create account'}
                        </button>
                    </form>
                )}

                {/* Google Sign-up (Exclusively for students only) */}
                {!isOtpStep && selectedRole === 'student' && (
                    <>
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
                                        ? '/auth/google/student/redirect'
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
                                Sign up with Google as Student
                            </a>
                            {requiresRecaptcha && !data.recaptcha_token && (
                                <p className="mt-2 text-center text-xs text-muted-foreground">
                                    Complete the verification above to enable Google
                                    registration.
                                </p>
                            )}
                        </div>
                    </>
                )}

                {!isOtpStep && (
                    <div className="text-center text-sm text-muted-foreground">
                        Already have an account?{' '}
                        <TextLink href="/login" tabIndex={9}>
                            Log in
                        </TextLink>
                    </div>
                )}
            </div>
        </AuthLayout>
    );
}
