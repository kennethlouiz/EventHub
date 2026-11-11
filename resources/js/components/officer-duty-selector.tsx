import { Check, LayoutDashboard, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import type { DutyOption } from '@/types';

export default function OfficerDutySelector({
    options,
    value,
    onChange,
    disabled = false,
}: {
    options: DutyOption[];
    value: string[];
    onChange: (duties: string[]) => void;
    disabled?: boolean;
}) {
    return (
        <section className="min-w-0 space-y-4" aria-label="Access permissions">
            <div className="space-y-1">
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldCheck className="size-4 text-primary" /> Access
                    permissions
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                    Choose the tabs this officer can use for your organization’s
                    events.
                </p>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-primary/25 bg-primary/5 p-3">
                <LayoutDashboard className="mt-0.5 size-4 shrink-0 text-primary" />
                <div className="flex-1 text-sm">
                    <p className="font-semibold">
                        Overview{' '}
                        <span className="ml-1 text-xs font-normal text-primary">
                            Always included
                        </span>
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                        Available to every officer. Browse events and view their
                        details.
                    </p>
                </div>
                <Check className="size-4 text-primary" aria-label="Included" />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                    {value.length} optional{' '}
                    {value.length === 1 ? 'duty' : 'duties'} selected
                </span>
                <div className="flex gap-1">
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        disabled={disabled}
                        onClick={() =>
                            onChange(options.map((option) => option.id))
                        }
                    >
                        Select all
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        disabled={disabled || value.length === 0}
                        onClick={() => onChange([])}
                    >
                        Clear optional duties
                    </Button>
                </div>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
                {options.map((option) => {
                    const checked = value.includes(option.id);
                    return (
                        <label
                            key={option.id}
                            className={cn(
                                'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors focus-within:ring-2 focus-within:ring-ring',
                                checked
                                    ? 'border-primary/50 bg-primary/5'
                                    : 'border-border bg-background/40 hover:bg-muted/40',
                                disabled && 'cursor-default opacity-60',
                            )}
                        >
                            <Checkbox
                                checked={checked}
                                disabled={disabled}
                                onCheckedChange={() =>
                                    onChange(
                                        checked
                                            ? value.filter(
                                                  (duty) => duty !== option.id,
                                              )
                                            : [...value, option.id],
                                    )
                                }
                                className="mt-0.5"
                            />
                            <span className="min-w-0">
                                <span className="block text-sm font-medium">
                                    {option.label}
                                </span>
                                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                                    {option.description}
                                </span>
                            </span>
                        </label>
                    );
                })}
            </div>
        </section>
    );
}
