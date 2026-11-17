import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { RECEIPT_FIELDS } from '@/lib/receipt-template';
import type {
    ReceiptFieldKey,
    ReceiptFieldLayout,
} from '@/lib/receipt-template';

export function ReceiptFieldList({
    fields,
    selected,
    onSelect,
    onToggle,
    disabled = false,
}: {
    fields: Record<ReceiptFieldKey, ReceiptFieldLayout>;
    selected: ReceiptFieldKey;
    onSelect: (field: ReceiptFieldKey) => void;
    onToggle: (field: ReceiptFieldKey, enabled: boolean) => void;
    disabled?: boolean;
}) {
    return (
        <fieldset disabled={disabled} className="space-y-1">
            <legend className="mb-2 text-sm font-medium">Fields to show</legend>
            {RECEIPT_FIELDS.map(({ key, label }) => (
                <div
                    key={key}
                    className={`flex items-center gap-3 rounded-md px-2 ${selected === key ? 'bg-accent' : ''}`}
                >
                    <Checkbox
                        aria-label={`Show ${label.toLowerCase()}`}
                        checked={fields[key].enabled !== false}
                        disabled={disabled}
                        onCheckedChange={(checked) =>
                            onToggle(key, checked === true)
                        }
                    />
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={disabled}
                        className="min-w-0 flex-1 justify-start px-0 font-normal"
                        aria-label={`Configure ${label.toLowerCase()} field`}
                        aria-pressed={selected === key}
                        onClick={() => onSelect(key)}
                    >
                        {label}
                        {fields[key].enabled === false && (
                            <span className="ml-auto text-xs text-muted-foreground">
                                Hidden
                            </span>
                        )}
                    </Button>
                </div>
            ))}
        </fieldset>
    );
}
