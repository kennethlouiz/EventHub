import { useState } from 'react';

import { image } from '@/actions/App/Http/Controllers/Student/CertificateController';
import type { CertificateResource } from '@/types';

export function StudentCertificateImage({
    certificate,
}: {
    certificate: CertificateResource;
}) {
    const [unavailable, setUnavailable] = useState(false);

    if (unavailable) {
        return (
            <p className="p-8 text-center text-sm text-muted-foreground" role="status">
                Certificate image is unavailable. Please try again.
            </p>
        );
    }

    return (
        <img
            src={image.url(certificate.id)}
            alt={certificate.event_title ? 'Certificate for ' + certificate.event_title : 'Certificate of Participation'}
            className="mx-auto max-h-[70vh] max-w-full object-contain"
            onError={() => setUnavailable(true)}
        />
    );
}
