import type { PointerEvent } from 'react';

import type {
    ReceiptFieldKey,
    ReceiptFieldLayout,
} from '@/lib/receipt-template';

interface ReceiptFieldDrag {
    mode: 'move' | 'resize';
    field: ReceiptFieldKey;
    pointerId: number;
    startX: number;
    startY: number;
    canvasWidth: number;
    canvasHeight: number;
    fieldHeight: number;
    layout: ReceiptFieldLayout;
}

export interface ReceiptFieldDragRef {
    current: ReceiptFieldDrag | null;
}

export function resizeReceiptFieldWidth(
    layout: ReceiptFieldLayout,
    delta: number,
): number {
    return Math.min(
        100 - layout.x,
        Math.max(1, Math.round((layout.width + delta) * 10) / 10),
    );
}

/**
 * Translate captured pointer movement into percentage canvas layout changes.
 *
 * The owning component supplies a shared drag ref; finish/cancel releases capture.
 * Disabling interaction prevents editing, not server-side template authorization.
 */
export function createReceiptFieldDragHandlers({
    field,
    layout,
    drag,
    onFieldSelect,
    onFieldMove,
    disabled = false,
    mode = 'move',
    onFieldResize,
}: {
    field: ReceiptFieldKey;
    layout: ReceiptFieldLayout;
    drag: ReceiptFieldDragRef;
    onFieldSelect: (field: ReceiptFieldKey) => void;
    onFieldMove?: (
        field: ReceiptFieldKey,
        position: Pick<ReceiptFieldLayout, 'x' | 'y'>,
    ) => void;
    disabled?: boolean;
    mode?: 'move' | 'resize';
    onFieldResize?: (
        field: ReceiptFieldKey,
        values: Pick<ReceiptFieldLayout, 'width'>,
    ) => void;
}) {
    function finish(event: PointerEvent<HTMLButtonElement>) {
        if (
            drag.current?.field !== field ||
            drag.current.pointerId !== event.pointerId
        )
            return;
        drag.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    return {
        onPointerDown(event: PointerEvent<HTMLButtonElement>) {
            if (
                disabled ||
                layout.enabled === false ||
                !(mode === 'resize' ? onFieldResize : onFieldMove) ||
                !event.isPrimary ||
                event.button !== 0 ||
                drag.current
            )
                return;
            const canvas =
                event.currentTarget.parentElement?.getBoundingClientRect();
            if (!canvas || canvas.width <= 0 || canvas.height <= 0) return;
            event.preventDefault();
            event.currentTarget.focus({ preventScroll: true });
            onFieldSelect(field);
            drag.current = {
                mode,
                field,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                canvasWidth: canvas.width,
                canvasHeight: canvas.height,
                fieldHeight: event.currentTarget.getBoundingClientRect().height,
                layout: { ...layout },
            };
            event.currentTarget.setPointerCapture(event.pointerId);
        },
        onPointerMove(event: PointerEvent<HTMLButtonElement>) {
            const current = drag.current;
            if (
                disabled ||
                !current ||
                current.mode !== mode ||
                current.field !== field ||
                current.pointerId !== event.pointerId
            )
                return;
            if (current.mode === 'resize') {
                onFieldResize?.(field, {
                    width: resizeReceiptFieldWidth(
                        current.layout,
                        ((event.clientX - current.startX) /
                            current.canvasWidth) *
                            100,
                    ),
                });
                return;
            }
            if (!onFieldMove) return;
            const round = (value: number) => Math.round(value * 10) / 10;
            const maxX = 100 - current.layout.width;
            const maxY = Math.max(
                0,
                Math.min(
                    99,
                    100 - (current.fieldHeight / current.canvasHeight) * 100,
                ),
            );
            onFieldMove(field, {
                x: Math.min(
                    maxX,
                    Math.max(
                        0,
                        round(
                            current.layout.x +
                                ((event.clientX - current.startX) /
                                    current.canvasWidth) *
                                    100,
                        ),
                    ),
                ),
                y: Math.min(
                    maxY,
                    Math.max(
                        0,
                        round(
                            current.layout.y +
                                ((event.clientY - current.startY) /
                                    current.canvasHeight) *
                                    100,
                        ),
                    ),
                ),
            });
        },
        onPointerUp: finish,
        onPointerCancel: finish,
        onLostPointerCapture: finish,
    };
}
