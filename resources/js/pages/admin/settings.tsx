import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    CheckCircle2,
    Clock,
    KeyRound,
    Lock,
    Mail,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import type { BreadcrumbItem } from '@/types';

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Admin', href: '/admin/dashboard' },
    { title: 'General Settings', href: '/admin/settings' },
];

interface AdminSettingsProps {
    admin?: {
        name: string | null;
        email: string | null;
    };
    pendingEmailChange?: {
        email: string;
        expires_at: number;
    } | null;
    settings?: Record<string, unknown>;
}

export default function AdminSettings({ admin, pendingEmailChange }: AdminSettingsProps) {
    const { auth, errors: pageErrors } = usePage().props as {
        auth: { user?: { email?: string } };
        errors?: Record<string, string>;
    };
    const currentEmail = admin?.email ?? auth.user?.email ?? '';

    // Step state: if pendingEmailChange is present, default to OTP step
    const [isOtpStep, setIsOtpStep] = useState<boolean>(Boolean(pendingEmailChange));
    const [targetEmail, setTargetEmail] = useState<string>(pendingEmailChange?.email ?? '');
    const [cooldown, setCooldown] = useState<number>(0);

    // Sync state when props update
    useEffect(() => {
        if (pendingEmailChange) {
            setIsOtpStep(true);
            setTargetEmail(pendingEmailChange.email);
        }
    }, [pendingEmailChange]);

    // Cooldown countdown timer
    useEffect(() => {
        if (cooldown <= 0) return;
        const timer = setInterval(() => {
            setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(timer);
    }, [cooldown]);

    // ─── 1. Email Request Form ─────────────────────────────
    const emailForm = useForm({
        email: '',
    });

    const submitEmailRequest = (e: React.FormEvent) => {
        e.preventDefault();
        emailForm.patch('/admin/settings/email', {
            preserveScroll: true,
            onSuccess: () => {
                setTargetEmail(emailForm.data.email);
                setIsOtpStep(true);
                setCooldown(60);
            },
        });
    };

    // ─── 2. OTP Verification Form ──────────────────────────
    const otpForm = useForm({
        code: '',
    });

    const submitOtpVerification = (e: React.FormEvent) => {
        e.preventDefault();
        otpForm.post('/admin/settings/email/verify', {
            preserveScroll: true,
            onSuccess: () => {
                setIsOtpStep(false);
                setTargetEmail('');
                otpForm.reset();
                emailForm.reset();
            },
        });
    };

    const handleResendOtp = () => {
        if (cooldown > 0) return;
        router.post(
            '/admin/settings/email/resend',
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setCooldown(60);
                },
            },
        );
    };

    const handleCancelOtp = () => {
        router.post(
            '/admin/settings/email/cancel',
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    setIsOtpStep(false);
                    setTargetEmail('');
                    otpForm.reset();
                },
            },
        );
    };

    // ─── 3. Password Update Form ───────────────────────────
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const newPasswordInput = useRef<HTMLInputElement>(null);

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const submitPassword = (e: React.FormEvent) => {
        e.preventDefault();
        passwordForm.put('/admin/settings/password', {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.reset();
            },
            onError: (errors) => {
                if (errors.password) {
                    passwordForm.reset('password', 'password_confirmation');
                    newPasswordInput.current?.focus();
                }
                if (errors.current_password) {
                    passwordForm.reset('current_password');
                    currentPasswordInput.current?.focus();
                }
            },
        });
    };

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title="General Settings" />

            <div className="p-4 md:p-8 space-y-8 max-w-4xl mx-auto w-full">
                {/* Header */}
                <div className="space-y-1">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
                        General Settings
                    </h2>
                    <p className="text-muted-foreground text-sm">
                        Manage your administrator credentials, email address with OTP verification, and account password.
                    </p>
                </div>

                <div className="space-y-6">
                    {/* 1. Change Administrator Email Card */}
                    <Card className="border-border shadow-2xs rounded-2xl overflow-hidden">
                        <CardHeader className="bg-muted/30 border-b py-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 shrink-0">
                                    <Mail className="h-5 w-5" />
                                </div>
                                <div>
                                    <CardTitle className="text-base font-bold">
                                        Administrator Email
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">
                                        {isOtpStep
                                            ? 'Enter the 6-digit verification code sent to your new email'
                                            : 'Update the primary administrator email address with email verification'}
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-6">
                            {!isOtpStep ? (
                                /* Step 1: Input New Email */
                                <form onSubmit={submitEmailRequest} className="space-y-5 max-w-xl">
                                    <div className="space-y-1.5">
                                        <Label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            Current Email
                                        </Label>
                                        <div className="px-3.5 py-2.5 rounded-xl bg-muted/50 border text-sm font-semibold text-foreground flex items-center justify-between">
                                            <span>{currentEmail}</span>
                                            <span className="text-[10px] text-muted-foreground uppercase tracking-wider font-bold">Active</span>
                                        </div>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="email" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            New Email Address
                                        </Label>
                                        <Input
                                            id="email"
                                            type="email"
                                            value={emailForm.data.email}
                                            maxLength={255}
                                            onChange={(e) => emailForm.setData('email', e.target.value)}
                                            className="h-11 rounded-xl bg-muted/30 focus-visible:bg-background"
                                            placeholder="new-admin@cspc.edu.ph"
                                            required
                                        />
                                        <InputError message={emailForm.errors.email} />
                                        <p className="text-[11px] text-muted-foreground">
                                            A 6-digit one-time verification code (OTP) will be sent to this email to confirm ownership.
                                        </p>
                                    </div>

                                    <div className="flex items-center gap-3 pt-2">
                                        <Button
                                            type="submit"
                                            className="rounded-xl px-5 gap-2 shadow-xs font-semibold"
                                            disabled={emailForm.processing || !emailForm.data.email || emailForm.data.email === currentEmail}
                                        >
                                            <ShieldCheck className="h-4 w-4" />
                                            <span>{emailForm.processing ? 'Sending Code...' : 'Send Verification Code'}</span>
                                        </Button>

                                        {emailForm.recentlySuccessful && (
                                            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in">
                                                <CheckCircle2 className="h-4 w-4" />
                                                <span>Verification code sent!</span>
                                            </p>
                                        )}
                                    </div>
                                </form>
                            ) : (
                                /* Step 2: OTP Verification */
                                <form onSubmit={submitOtpVerification} className="space-y-5 max-w-xl">
                                    <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/20 space-y-1">
                                        <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 font-semibold text-xs">
                                            <Clock className="h-4 w-4" />
                                            <span>Verification code sent</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground">
                                            Please enter the 6-digit code sent to <strong className="text-foreground font-bold">{targetEmail}</strong>. Code expires in 10 minutes.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="otp-code" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            6-Digit Verification Code
                                        </Label>
                                        <div className="flex justify-start">
                                            <InputOTP
                                                maxLength={6}
                                                value={otpForm.data.code}
                                                onChange={(val) => otpForm.setData('code', val)}
                                                disabled={otpForm.processing}
                                            >
                                                <InputOTPGroup>
                                                    <InputOTPSlot index={0} />
                                                    <InputOTPSlot index={1} />
                                                    <InputOTPSlot index={2} />
                                                    <InputOTPSlot index={3} />
                                                    <InputOTPSlot index={4} />
                                                    <InputOTPSlot index={5} />
                                                </InputOTPGroup>
                                            </InputOTP>
                                        </div>
                                        {(otpForm.errors.code || pageErrors?.code) && (
                                            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-start gap-2">
                                                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                                <span>{otpForm.errors.code || pageErrors?.code}</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 pt-2">
                                        <Button
                                            type="submit"
                                            className="rounded-xl px-5 gap-2 shadow-xs font-semibold"
                                            disabled={otpForm.processing || otpForm.data.code.length !== 6}
                                        >
                                            <CheckCircle2 className="h-4 w-4" />
                                            <span>{otpForm.processing ? 'Verifying...' : 'Verify & Update Email'}</span>
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={handleResendOtp}
                                            disabled={cooldown > 0}
                                            className="rounded-xl gap-1.5 text-xs font-semibold"
                                        >
                                            <RefreshCw className="h-3.5 w-3.5" />
                                            <span>{cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend Code'}</span>
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="ghost"
                                            onClick={handleCancelOtp}
                                            className="rounded-xl gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                                        >
                                            <ArrowLeft className="h-3.5 w-3.5" />
                                            <span>Change Email</span>
                                        </Button>
                                    </div>
                                </form>
                            )}
                        </CardContent>
                    </Card>

                    {/* 2. Change Administrator Password Card */}
                    <Card className="border-border shadow-2xs rounded-2xl overflow-hidden">
                        <CardHeader className="bg-muted/30 border-b py-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 shrink-0">
                                    <Lock className="h-5 w-5" />
                                </div>
                                <div>
                                    <CardTitle className="text-base font-bold">
                                        Account Password
                                    </CardTitle>
                                    <CardDescription className="text-xs mt-0.5">
                                        Ensure your administrator account uses a strong, protected password
                                    </CardDescription>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-6">
                            <form onSubmit={submitPassword} className="space-y-5 max-w-xl">
                                <div className="space-y-2">
                                    <Label htmlFor="current_password" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                        Current Password
                                    </Label>
                                    <Input
                                        id="current_password"
                                        ref={currentPasswordInput}
                                        type="password"
                                        value={passwordForm.data.current_password}
                                        onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                        className="h-11 rounded-xl bg-muted/30 focus-visible:bg-background"
                                        placeholder="••••••••••••"
                                        autoComplete="current-password"
                                        required
                                    />
                                    <InputError message={passwordForm.errors.current_password} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                        New Password
                                    </Label>
                                    <Input
                                        id="password"
                                        ref={newPasswordInput}
                                        type="password"
                                        value={passwordForm.data.password}
                                        onChange={(e) => passwordForm.setData('password', e.target.value)}
                                        className="h-11 rounded-xl bg-muted/30 focus-visible:bg-background"
                                        placeholder="Minimum 8 characters"
                                        autoComplete="new-password"
                                        required
                                    />
                                    <InputError message={passwordForm.errors.password} />
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password_confirmation" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                        Confirm New Password
                                    </Label>
                                    <Input
                                        id="password_confirmation"
                                        type="password"
                                        value={passwordForm.data.password_confirmation}
                                        onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                        className="h-11 rounded-xl bg-muted/30 focus-visible:bg-background"
                                        placeholder="Repeat new password"
                                        autoComplete="new-password"
                                        required
                                    />
                                    <InputError message={passwordForm.errors.password_confirmation} />
                                </div>

                                <div className="flex items-center gap-3 pt-2">
                                    <Button
                                        type="submit"
                                        className="rounded-xl px-5 gap-2 shadow-xs font-semibold"
                                        disabled={passwordForm.processing}
                                    >
                                        <KeyRound className="h-4 w-4" />
                                        <span>{passwordForm.processing ? 'Updating...' : 'Update Password'}</span>
                                    </Button>

                                    {passwordForm.recentlySuccessful && (
                                        <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in">
                                            <CheckCircle2 className="h-4 w-4" />
                                            <span>Password updated successfully.</span>
                                        </p>
                                    )}
                                </div>
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppLayout>
    );
}
