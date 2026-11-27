import { Link } from '@inertiajs/react';
import { privacyPolicy } from '@/routes';

export function PrivacyPolicyLink() {
    return (
        <Link
            href={privacyPolicy()}
            data-privacy-policy-link
            className="text-sm text-muted-foreground underline underline-offset-4 hover:text-primary"
        >
            Privacy Policy
        </Link>
    );
}
