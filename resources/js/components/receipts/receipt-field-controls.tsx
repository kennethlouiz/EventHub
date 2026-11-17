import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { centerReceiptFieldLayout } from '@/lib/receipt-template';
import type { ReceiptFieldLayout } from '@/lib/receipt-template';

export function ReceiptFieldControls({
    layout,
    onChange,
    errors = {},
    disabled = false,
}: {
    layout: ReceiptFieldLayout;
    onChange: (values: Partial<ReceiptFieldLayout>) => void;
    errors?: Partial<Record<keyof ReceiptFieldLayout, string>>;
    disabled?: boolean;
}) {
    return (
        <fieldset className="space-y-4" disabled={disabled}>
            <legend className="sr-only">
                Selected receipt field placement
            </legend>
            <div className="space-y-2">
                <Label htmlFor="receipt-y">
                    Vertical position ({layout.y}% from top)
                </Label>
                <Input
                    id="receipt-y"
                    type="range"
                    min={0}
                    max={99}
                    step={0.1}
                    value={layout.y}
                    aria-valuetext={`${layout.y}% from top`}
                    onChange={(event) =>
                        onChange({ y: Number(event.target.value) })
                    }
                />
                <InputError message={errors.y} />
            </div>
            <div className="space-y-2">
                <Label htmlFor="receipt-x">
                    Horizontal position ({layout.x}% from left)
                </Label>
                <Input
                    id="receipt-x"
                    type="range"
                    min={0}
                    max={100 - layout.width}
                    step={0.1}
                    value={layout.x}
                    aria-valuetext={`${layout.x}% from left`}
                    onChange={(event) =>
                        onChange({ x: Number(event.target.value) })
                    }
                />
                <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="h-auto p-0 text-xs"
                    onClick={() => onChange(centerReceiptFieldLayout(layout))}
                >
                    Center horizontally
                </Button>
                <InputError message={errors.x} />
            </div>
            <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                    <Label htmlFor="receipt-font_size">Font size</Label>
                    <Input
                        id="receipt-font_size"
                        type="number"
                        min={8}
                        max={40}
                        step={1}
                        value={layout.font_size}
                        onChange={(event) =>
                            onChange({ font_size: Number(event.target.value) })
                        }
                    />
                    <InputError message={errors.font_size} />
                </div>
                <div className="space-y-2">
                    <Label htmlFor="receipt-width">Width (%)</Label>
                    <Input
                        id="receipt-width"
                        type="number"
                        min={1}
                        max={100 - layout.x}
                        step={0.1}
                        value={layout.width}
                        onChange={(event) =>
                            onChange({ width: Number(event.target.value) })
                        }
                    />
                    <InputError message={errors.width} />
                </div>
            </div>
        </fieldset>
    );
}
