import FlashMessageListener from '@/components/flash-message-listener';
import { PrivacyNotice } from '@/components/privacy-notice';
import { PrivacyPolicyLink } from '@/components/privacy-policy-link';
import AuthLayoutTemplate from '@/layouts/auth/auth-simple-layout';

export default function AuthLayout({
    children,
    title,
    description,
    showPrivacyNotice = false,
    ...props
}: {
    children: React.ReactNode;
    title: string;
    description: string;
    showPrivacyNotice?: boolean;
}) {
    return (
        <AuthLayoutTemplate title={title} description={description} {...props}>
            <FlashMessageListener />
            {showPrivacyNotice && <PrivacyNotice />}
            {children}
            {showPrivacyNotice && (
                <div className="text-center">
                    <PrivacyPolicyLink />
                </div>
            )}
        </AuthLayoutTemplate>
    );
}
