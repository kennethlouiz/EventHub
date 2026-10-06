import { Form, Head } from '@inertiajs/react';
import { Check, Eye, EyeOff, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import AuthLayout from '@/layouts/auth-layout';
import { update } from '@/routes/password';

type Props = {
    token: string;
    email: string;
};

export default function ResetPassword({ token, email }: Props) {
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);

    const passwordRules = [
        { label: 'At least 8 characters', met: password.length >= 8 },
        { label: 'One uppercase letter (A-Z)', met: /[A-Z]/.test(password) },
        { label: 'One lowercase letter (a-z)', met: /[a-z]/.test(password) },
        { label: 'One number (0-9)', met: /[0-9]/.test(password) },
        { label: 'One special symbol (!@#$%^&*...)', met: /[^A-Za-z0-9]/.test(password) },
    ];
    const metRulesCount = passwordRules.filter((r) => r.met).length;
    const isPasswordStrong = metRulesCount === passwordRules.length;
    const passwordsMatch = Boolean(
        password &&
        passwordConfirmation &&
        password === passwordConfirmation
    );

    return (
        <AuthLayout
            title="Reset password"
            description="Please enter your new secured password below"
        >
            <Head title="Reset password" />

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email, password, password_confirmation: passwordConfirmation })}
                resetOnSuccess={['password', 'password_confirmation']}
            >
                {({ processing, errors }) => (
                    <div className="grid gap-6">
                        <div className="grid gap-2">
                            <Label htmlFor="email">Email</Label>
                            <Input
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                                value={email}
                                className="mt-1 block w-full"
                                readOnly
                            />
                            <InputError
                                message={errors.email}
                                className="mt-2"
                            />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="password">Password</Label>
                            <div className="relative">
                                <Input
                                    id="password"
                                    type={showPassword ? 'text' : 'password'}
                                    name="password"
                                    maxLength={128}
                                    autoComplete="new-password"
                                    className="mt-1 block w-full pr-10"
                                    autoFocus
                                    placeholder="Enter new password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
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

                            {/* Password Security Requirements Checklist */}
                            <div className="rounded-xl border border-border/70 bg-muted/40 p-3 space-y-2.5 text-xs mt-1">
                                <div className="space-y-1">
                                    <div className="flex justify-between items-center text-[11px]">
                                        <span className="text-muted-foreground font-medium flex items-center gap-1">
                                            <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                                            Password Security Requirements:
                                        </span>
                                        <span
                                            className={`font-semibold ${
                                                password.length === 0
                                                    ? 'text-muted-foreground'
                                                    : metRulesCount <= 2
                                                      ? 'text-destructive'
                                                      : metRulesCount <= 4
                                                        ? 'text-amber-500'
                                                        : 'text-emerald-600 dark:text-emerald-400'
                                            }`}
                                        >
                                            {password.length === 0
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
                                <Input
                                    id="password_confirmation"
                                    type={showConfirmPassword ? 'text' : 'password'}
                                    name="password_confirmation"
                                    maxLength={128}
                                    autoComplete="new-password"
                                    className="mt-1 block w-full pr-10"
                                    placeholder="Re-enter new password"
                                    value={passwordConfirmation}
                                    onChange={(e) => setPasswordConfirmation(e.target.value)}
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
                            <InputError
                                message={errors.password_confirmation}
                                className="mt-2"
                            />

                            {passwordConfirmation.length > 0 && (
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

                        {(password.length > 0 || passwordConfirmation.length > 0) && (!isPasswordStrong || !passwordsMatch) && (
                            <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs">
                                <ShieldAlert className="h-4 w-4 shrink-0" />
                                <span>
                                    {!isPasswordStrong
                                        ? 'Password must satisfy all 5 security requirements above.'
                                        : 'Passwords do not match.'}
                                </span>
                            </div>
                        )}

                        <Button
                            type="submit"
                            className="mt-4 w-full"
                            disabled={processing || !isPasswordStrong || !passwordsMatch}
                            data-test="reset-password-button"
                        >
                            {processing && <Spinner />}
                            Reset password
                        </Button>
                    </div>
                )}
            </Form>
        </AuthLayout>
    );
}

