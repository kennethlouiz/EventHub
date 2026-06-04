import AuthLayoutTemplate from '@/layouts/auth/auth-simple-layout';
import FlashMessageListener from '@/components/flash-message-listener';

export default function AuthLayout({
    children,
    title,
    description,
    ...props
}: {
    children: React.ReactNode;
    title: string;
    description: string;
}) {
    return (
        <AuthLayoutTemplate title={title} description={description} {...props}>
            <FlashMessageListener />
            {children}
        </AuthLayoutTemplate>
    );
}
