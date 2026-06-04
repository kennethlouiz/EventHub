import { Head, useForm } from '@inertiajs/react';
import { useState, useRef } from 'react';
import ReCAPTCHA from 'react-google-recaptcha';
import InputError from '@/components/input-error';
import TextLink from '@/components/text-link';
import { Label } from '@/components/ui/label';
import AuthLayout from '@/layouts/auth-layout';

const roleOptions = [
    { value: 'student', label: 'Student' },
    { value: 'organization', label: 'Organization' },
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

export default function Register() {
    const [selectedRole, setSelectedRole] = useState<string>('student');
    const captchaRef = useRef<ReCAPTCHA>(null);

    const { data, setData, errors } = useForm({
        role: 'student',
        recaptcha_token: '',
    });

    const handleRoleChange = (role: string) => {
        setSelectedRole(role);
        setData('role', role);
    };

    return (
        <AuthLayout
            title="Create an account"
            description="Select your role and sign up with Google"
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
                <div className="grid gap-6">
                    <div className="grid gap-2">
                        <Label>Verification</Label>
                        <ReCAPTCHA
                            ref={captchaRef}
                            sitekey={import.meta.env.VITE_RECAPTCHA_SITE_KEY}
                            onChange={(token) => setData('recaptcha_token', token ?? '')}
                        />
                        <InputError message={errors.recaptcha_token} />
                    </div>

                    {/* Google Sign-up Button */}
                    <div className="mb-2">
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
                            Sign up with Google as {selectedRole === 'student' ? 'Student' : 'Organization'}
                        </a>
                        {!data.recaptcha_token && (
                            <p className="mt-2 text-center text-xs text-muted-foreground">
                                Please complete the verification above to enable Google registration.
                            </p>
                        )}
                    </div>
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
