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
        last_sent_at: number;
    } | null;
    pendingPasswordChange?: {
        expires_at: number;
        last_sent_at: number;
    } | null;
    settings?: Record<string, unknown>;
}

/**
 * Edit platform settings and follow server-controlled administrator OTP flows.
 *
 * Email changes require current/new mailbox codes; password changes require a
 * current-mailbox code and current password. Pending props expose timing/state,
 * never codes. The controller enforces expiry, attempts, identity binding and
 * logout; browser countdowns and disabled controls are presentation only.
 */
export default function AdminSettings({ admin, pendingEmailChange, pendingPasswordChange }: AdminSettingsProps) {
    const { auth, errors: pageErrors } = usePage().props as {
        auth: { user?: { email?: string } };
        errors?: Record<string, string>;
    };
    const currentEmail = admin?.email ?? auth.user?.email ?? '';

    const [nowSeconds, setNowSeconds] = useState<number>(() => Math.floor(Date.now() / 1000));
    const [passwordCodeRequestError, setPasswordCodeRequestError] = useState<string>('');
    const isOtpStep = Boolean(pendingEmailChange);
    const targetEmail = pendingEmailChange?.email ?? '';
    const isPasswordCodeStep = Boolean(pendingPasswordChange);
    const cooldown = pendingEmailChange ? Math.max(0, 60 - (nowSeconds - pendingEmailChange.last_sent_at)) : 0;
    const passwordCooldown = pendingPasswordChange ? Math.max(0, 60 - (nowSeconds - pendingPasswordChange.last_sent_at)) : 0;

    useEffect(() => {
        const timer = setInterval(() => setNowSeconds(Math.floor(Date.now() / 1000)), 1000);
        return () => clearInterval(timer);
    }, []);

    // ─── 1. Email Request Form ─────────────────────────────
    const emailForm = useForm({
        email: '',
        current_password: '',
    });

    const submitEmailRequest = (e: React.FormEvent) => {
        e.preventDefault();
        emailForm.patch('/admin/settings/email', {
            preserveScroll: true,
            onSuccess: () => {
                emailForm.reset('current_password');
            },
        });
    };

    // ─── 2. OTP Verification Form ──────────────────────────
    const otpForm = useForm({
        current_email_code: '',
        new_email_code: '',
    });

    const submitOtpVerification = (e: React.FormEvent) => {
        e.preventDefault();
        otpForm.post('/admin/settings/email/verify', {
            preserveScroll: true,
            onSuccess: () => {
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
            { preserveScroll: true },
        );
    };

    const handleCancelOtp = () => {
        router.post(
            '/admin/settings/email/cancel',
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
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
        security_code: '',
    });

    const sendPasswordCode = () => {
        router.post('/admin/settings/password/code', { current_password: passwordForm.data.current_password }, {
            preserveScroll: true,
            onSuccess: () => {
                passwordForm.setData('security_code', '');
                setPasswordCodeRequestError('');
            },
            onError: (errors) => setPasswordCodeRequestError(errors.current_password || errors.security_code || 'Unable to send a code.'),
        });
    };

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
                        Protect email and password changes with your current password and verification codes.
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
                                            ? 'Enter the codes sent to your current and new email addresses'
                                            : 'Confirm your password and verify both email addresses'}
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
                                            One code will go to your current email and another to the new address.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="email-current-password" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            Current Password
                                        </Label>
                                        <Input
                                            id="email-current-password"
                                            type="password"
                                            value={emailForm.data.current_password}
                                            onChange={(e) => emailForm.setData('current_password', e.target.value)}
                                            autoComplete="current-password"
                                            className="h-11 rounded-xl bg-muted/30 focus-visible:bg-background"
                                            required
                                        />
                                        <InputError message={emailForm.errors.current_password} />
                                    </div>

                                    <div className="flex items-center gap-3 pt-2">
                                        <Button
                                            type="submit"
                                            className="rounded-xl px-5 gap-2 shadow-xs font-semibold"
                                            disabled={emailForm.processing || !emailForm.data.email || !emailForm.data.current_password || emailForm.data.email === currentEmail}
                                        >
                                            <ShieldCheck className="h-4 w-4" />
                                            <span>{emailForm.processing ? 'Sending Codes...' : 'Send Verification Codes'}</span>
                                        </Button>

                                        {emailForm.recentlySuccessful && (
                                            <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in">
                                                <CheckCircle2 className="h-4 w-4" />
                                            <span>Verification codes sent!</span>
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
                                            Enter the code sent to <strong className="text-foreground font-bold">{currentEmail}</strong> and the separate code sent to <strong className="text-foreground font-bold">{targetEmail}</strong>. Both expire in 10 minutes.
                                        </p>
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="current-email-code" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            Code From Current Email
                                        </Label>
                                        <div className="flex justify-start">
                                            <InputOTP
                                                maxLength={6}
                                                value={otpForm.data.current_email_code}
                                                onChange={(val) => otpForm.setData('current_email_code', val)}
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
                                        {(otpForm.errors.current_email_code || pageErrors?.current_email_code) && (
                                            <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-start gap-2">
                                                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                                                <span>{otpForm.errors.current_email_code || pageErrors?.current_email_code}</span>
                                            </div>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="new-email-code" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            Code From New Email
                                        </Label>
                                        <InputOTP
                                            maxLength={6}
                                            value={otpForm.data.new_email_code}
                                            onChange={(val) => otpForm.setData('new_email_code', val)}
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
                                        <InputError message={otpForm.errors.new_email_code} />
                                    </div>

                                    <div className="flex flex-wrap items-center gap-3 pt-2">
                                        <Button
                                            type="submit"
                                            className="rounded-xl px-5 gap-2 shadow-xs font-semibold"
                                            disabled={otpForm.processing || otpForm.data.current_email_code.length !== 6 || otpForm.data.new_email_code.length !== 6}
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
                                            <span>{cooldown > 0 ? `Resend codes in ${cooldown}s` : 'Resend Codes'}</span>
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
                                        Confirm your current password and the code sent to your current email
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

                                <div className="space-y-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={sendPasswordCode}
                                        disabled={!passwordForm.data.current_password || passwordCooldown > 0}
                                    >
                                        {passwordCooldown > 0 ? `Request another code in ${passwordCooldown}s` : 'Send Code to Current Email'}
                                    </Button>
                                    {passwordCodeRequestError && <InputError message={passwordCodeRequestError} />}
                                </div>

                                {isPasswordCodeStep && (
                                    <div className="space-y-2">
                                        <Label htmlFor="security_code" className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                                            Code From Current Email
                                        </Label>
                                        <Input
                                            id="security_code"
                                            inputMode="numeric"
                                            pattern="[0-9]{6}"
                                            maxLength={6}
                                            value={passwordForm.data.security_code}
                                            onChange={(e) => passwordForm.setData('security_code', e.target.value.replace(/\D/g, ''))}
                                            className="h-11 rounded-xl bg-muted/30 focus-visible:bg-background"
                                            required
                                        />
                                        <InputError message={passwordForm.errors.security_code} />
                                        <p className="text-xs text-muted-foreground">The code expires in 10 minutes. You will sign in again after changing your password.</p>
                                    </div>
                                )}

                                <div className="flex items-center gap-3 pt-2">
                                    <Button
                                        type="submit"
                                        className="rounded-xl px-5 gap-2 shadow-xs font-semibold"
                                        disabled={passwordForm.processing || !isPasswordCodeStep || passwordForm.data.security_code.length !== 6}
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
