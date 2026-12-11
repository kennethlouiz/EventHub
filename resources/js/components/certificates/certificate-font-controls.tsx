import { usePage } from '@inertiajs/react';

import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

type FontField =
    | 'certificate_name_font_family'
    | 'certificate_body_font_family';

export function CertificateFontControls({
    nameFont,
    bodyFont,
    customTemplate,
    errors,
    onChange,
}: {
    nameFont: string;
    bodyFont: string;
    customTemplate: boolean;
    errors: Partial<Record<FontField, string>>;
    onChange: (field: FontField, value: string) => void;
}) {
    const fonts = usePage().props.certificateFonts as Array<{
        value: string;
        label: string;
    }>;
    return (
        <div className="grid gap-3 sm:grid-cols-2">
            {(
                [
                    'certificate_name_font_family',
                    'certificate_body_font_family',
                ] as const
            ).map((field) => (
                <div key={field} className="min-w-0 space-y-2">
                    <Label htmlFor={field}>
                        {field === 'certificate_name_font_family'
                            ? 'Recipient font'
                            : 'Main text font'}
                    </Label>
                    <Select
                        value={
                            field === 'certificate_name_font_family'
                                ? nameFont
                                : bodyFont
                        }
                        disabled={
                            field === 'certificate_body_font_family' &&
                            customTemplate
                        }
                        onValueChange={(value) => onChange(field, value)}
                    >
                        <SelectTrigger id={field} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {fonts.map(({ value, label }) => (
                                <SelectItem key={value} value={value}>
                                    {label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <InputError message={errors[field]} />
                </div>
            ))}
            {customTemplate && (
                <p className="text-xs text-muted-foreground sm:col-span-2">
                    The uploaded background keeps its original text. Recipient
                    font applies to the student's name.
                </p>
            )}
        </div>
    );
}
