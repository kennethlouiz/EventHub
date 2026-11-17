import { Fragment, useRef } from 'react';
import type { CSSProperties } from 'react';

import { Button } from '@/components/ui/button';
import { RECEIPT_FIELDS, fitReceiptFieldWidth } from '@/lib/receipt-template';
import type {
    ReceiptFieldKey,
    ReceiptFieldLayout,
    ReceiptTemplate,
} from '@/lib/receipt-template';
import {
    createReceiptFieldDragHandlers,
    resizeReceiptFieldWidth,
} from '@/lib/receipt-template-drag';
import type { ReceiptFieldDragRef } from '@/lib/receipt-template-drag';

export function ReceiptTemplateCanvas({
    template,
    values,
    selectedField,
    onFieldSelect,
    onFieldMove,
    onFieldResize,
    disabled = false,
}: {
    template: ReceiptTemplate;
    values: Record<ReceiptFieldKey, string>;
    selectedField?: ReceiptFieldKey;
    onFieldSelect?: (field: ReceiptFieldKey) => void;
    onFieldMove?: (
        field: ReceiptFieldKey,
        position: Pick<ReceiptFieldLayout, 'x' | 'y'>,
    ) => void;
    disabled?: boolean;
    onFieldResize?: (
        field: ReceiptFieldKey,
        values:
            | Pick<ReceiptFieldLayout, 'x' | 'width'>
            | Pick<ReceiptFieldLayout, 'width'>,
    ) => void;
}) {
    const drag = useRef<ReceiptFieldDragRef['current']>(null);
    const canvas = useRef<HTMLDivElement>(null);
    const selected = selectedField ? template.fields[selectedField] : null;
    function dragHandlers(
        field: ReceiptFieldKey,
        mode: 'move' | 'resize' = 'move',
    ) {
        return createReceiptFieldDragHandlers({
            field,
            layout: template.fields[field],
            drag,
            onFieldSelect: (key) => onFieldSelect?.(key),
            onFieldMove,
            onFieldResize,
            mode,
            disabled,
        });
    }

    function fitToText() {
        if (
            !canvas.current ||
            !selectedField ||
            !selected ||
            selected.enabled === false ||
            disabled ||
            !onFieldResize
        )
            return;
        const element = canvas.current.querySelector<HTMLButtonElement>(
            `[data-receipt-editor-field="${selectedField}"]`,
        );
        const canvasWidth = canvas.current.getBoundingClientRect().width;
        if (!element || canvasWidth <= 0) return;
        const computed = window.getComputedStyle(element);
        const measure = document.createElement('span');
        measure.textContent = values[selectedField];
        Object.assign(measure.style, {
            position: 'fixed',
            visibility: 'hidden',
            whiteSpace: 'pre',
            font:
                computed.font ||
                `${computed.fontWeight} ${computed.fontSize} ${computed.fontFamily}`,
            letterSpacing: computed.letterSpacing,
        });
        document.body.appendChild(measure);
        const width =
            measure.getBoundingClientRect().width +
            parseFloat(computed.fontSize) * 0.2;
        measure.remove();
        onFieldResize(
            selectedField,
            fitReceiptFieldWidth(selected, (width / canvasWidth) * 100),
        );
    }
    return (
        <>
            {onFieldSelect && onFieldResize && selected && (
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <p className="text-muted-foreground">
                        Drag text to move it. Drag the blue handle to change its
                        width.
                    </p>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={fitToText}
                        disabled={disabled || selected.enabled === false}
                    >
                        Fit to text
                    </Button>
                </div>
            )}
            <div
                ref={canvas}
                className="receipt-template-canvas relative w-full overflow-hidden bg-white text-black"
                role="group"
                aria-label="Event registration fee receipt"
                style={{
                    aspectRatio: `${template.width} / ${template.height}`,
                    containerType: 'inline-size',
                    printColorAdjust: 'exact',
                    WebkitPrintColorAdjust: 'exact',
                }}
            >
                <img
                    src={template.image_url}
                    alt="Organization receipt template"
                    width={template.width}
                    height={template.height}
                    className="absolute inset-0 block h-full w-full"
                    draggable={false}
                />
                {RECEIPT_FIELDS.map(({ key, label }) => {
                    const field = template.fields[key];
                    if (field.enabled === false) return null;
                    const style: CSSProperties = {
                        position: 'absolute',
                        left: `${field.x}%`,
                        top: `${field.y}%`,
                        width: `${field.width}%`,
                        fontSize: `${field.font_size / 10}cqw`,
                        color: field.color,
                        textAlign: field.align,
                        lineHeight: 1.2,
                        overflowWrap: 'anywhere',
                        whiteSpace: 'pre-wrap',
                        zIndex:
                            onFieldSelect && selectedField === key
                                ? 1
                                : undefined,
                    };

                    return onFieldSelect ? (
                        <Fragment key={key}>
                            <button
                                data-receipt-editor-field={key}
                                type="button"
                                aria-label={`Select ${label.toLowerCase()} field`}
                                aria-pressed={selectedField === key}
                                disabled={disabled}
                                onPointerDown={(event) =>
                                    dragHandlers(key).onPointerDown(event)
                                }
                                onPointerMove={(event) =>
                                    dragHandlers(key).onPointerMove(event)
                                }
                                onPointerUp={(event) =>
                                    dragHandlers(key).onPointerUp(event)
                                }
                                onPointerCancel={(event) =>
                                    dragHandlers(key).onPointerCancel(event)
                                }
                                onLostPointerCapture={(event) =>
                                    dragHandlers(key).onLostPointerCapture(
                                        event,
                                    )
                                }
                                onClick={() => onFieldSelect(key)}
                                className={`touch-none border-0 bg-transparent p-0 outline-offset-2 select-none disabled:cursor-default ${onFieldMove ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'} ${selectedField === key ? 'outline-2 outline-blue-600' : 'hover:outline-1 hover:outline-blue-400'}`}
                                style={style}
                            >
                                {values[key]}
                            </button>
                            {selectedField === key && onFieldResize && (
                                <button
                                    type="button"
                                    aria-label={`Resize ${label.toLowerCase()} field width`}
                                    title="Drag to resize; arrow keys adjust width"
                                    disabled={disabled}
                                    className="absolute z-10 size-4 touch-none rounded-sm border-2 border-white bg-blue-600 shadow-sm outline-offset-2 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-default"
                                    style={{
                                        left: `${field.x + field.width}%`,
                                        top: `calc(${field.y}% + ${(field.font_size / 10) * 0.6}cqw)`,
                                        transform: 'translate(-100%, -50%)',
                                        cursor: 'ew-resize',
                                    }}
                                    onPointerDown={(event) =>
                                        dragHandlers(
                                            key,
                                            'resize',
                                        ).onPointerDown(event)
                                    }
                                    onPointerMove={(event) =>
                                        dragHandlers(
                                            key,
                                            'resize',
                                        ).onPointerMove(event)
                                    }
                                    onPointerUp={(event) =>
                                        dragHandlers(key, 'resize').onPointerUp(
                                            event,
                                        )
                                    }
                                    onPointerCancel={(event) =>
                                        dragHandlers(
                                            key,
                                            'resize',
                                        ).onPointerCancel(event)
                                    }
                                    onLostPointerCapture={(event) =>
                                        dragHandlers(
                                            key,
                                            'resize',
                                        ).onLostPointerCapture(event)
                                    }
                                    onKeyDown={(event) => {
                                        if (
                                            event.key !== 'ArrowLeft' &&
                                            event.key !== 'ArrowRight'
                                        )
                                            return;
                                        event.preventDefault();
                                        onFieldResize(key, {
                                            width: resizeReceiptFieldWidth(
                                                field,
                                                (event.key === 'ArrowRight'
                                                    ? 1
                                                    : -1) *
                                                    (event.shiftKey ? 1 : 0.1),
                                            ),
                                        });
                                    }}
                                />
                            )}
                        </Fragment>
                    ) : (
                        <span key={key} data-receipt-field={key} style={style}>
                            {values[key]}
                        </span>
                    );
                })}
            </div>
            {onFieldSelect && onFieldResize && (
                <p className="mt-2 text-xs text-muted-foreground">
                    Fit to text uses the sample value. Longer receipt values may
                    wrap.
                </p>
            )}
        </>
    );
}
