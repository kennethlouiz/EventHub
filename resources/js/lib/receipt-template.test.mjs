import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

import {
    RECEIPT_FIELDS,
    formatReceiptCurrency,
    formatReceiptDate,
    receiptTemplateValues,
    updateReceiptTemplateField,
    centerReceiptFieldLayout,
    fitReceiptFieldWidth,
} from './receipt-template.ts';

const root = new URL('../', import.meta.url);
registerHooks({
    resolve(specifier, context, next) {
        if (
            specifier.startsWith('@/') ||
            (specifier.startsWith('.') &&
                context.parentURL?.startsWith(root.href))
        ) {
            const base = fileURLToPath(
                specifier.startsWith('@/')
                    ? new URL(specifier.slice(2), root)
                    : new URL(specifier, context.parentURL),
            );
            const resolved = [
                base,
                base + '.tsx',
                base + '.ts',
                base + '/index.ts',
            ].find(
                (candidate) =>
                    existsSync(candidate) && statSync(candidate).isFile(),
            );
            if (resolved) {
                return {
                    url: pathToFileURL(resolved).href,
                    shortCircuit: true,
                };
            }
        }
        return next(specifier, context);
    },
    load(url, context, next) {
        if (url === new URL('components/ui/dialog.tsx', root).href) {
            return {
                format: 'module',
                shortCircuit: true,
                source: `
                    import { createElement } from 'react';
                    export function Dialog({ open, children }) { return open ? children : null; }
                    export function DialogContent(props) { return createElement('section', { ...props, role: 'dialog' }); }
                    export function DialogHeader(props) { return createElement('header', props); }
                    export function DialogTitle(props) { return createElement('h2', props); }
                    export function DialogDescription(props) { return createElement('p', props); }
                `,
            };
        }
        if (
            url === new URL('layouts/app-layout.tsx', root).href ||
            url ===
                new URL('layouts/organization/event-workspace-layout.tsx', root)
                    .href
        ) {
            return {
                format: 'module',
                shortCircuit: true,
                source: 'export default function Layout({ children }) { return children; }',
            };
        }
        if (url.startsWith(root.href) && /\.tsx?$/.test(url)) {
            return {
                format: 'module',
                shortCircuit: true,
                source: ts.transpileModule(
                    readFileSync(fileURLToPath(url), 'utf8'),
                    {
                        compilerOptions: {
                            module: ts.ModuleKind.ESNext,
                            target: ts.ScriptTarget.ES2022,
                            jsx: ts.JsxEmit.ReactJSX,
                        },
                    },
                ).outputText,
            };
        }
        return next(url, context);
    },
});

const { ReceiptPreview } =
    await import('../components/receipts/receipt-preview.tsx');
const { ReceiptTemplateCanvas } =
    await import('../components/receipts/receipt-template-canvas.tsx');
const { createReceiptFieldDragHandlers } =
    await import('./receipt-template-drag.ts');
const { ReceiptFieldList } =
    await import('../components/receipts/receipt-field-list.tsx');

function findElement(tree, predicate) {
    if (!tree || typeof tree !== 'object') return undefined;
    if (predicate(tree)) return tree;
    for (const child of [tree.props?.children].flat(Infinity)) {
        const found = findElement(child, predicate);
        if (found) return found;
    }
}

function receipt(overrides = {}) {
    return {
        id: 1,
        receipt_number: 'EH-000001',
        fee: 250,
        paid_at: '2026-11-15T18:00:00Z',
        registered_at: '2026-11-14T00:00:00Z',
        event: {
            title: 'Student Summit',
            organization: { name: 'Science Society' },
            start_datetime: '2026-11-14T00:00:00Z',
            venue: 'CSPC Hall',
        },
        ...overrides,
    };
}

function template() {
    return {
        image_url: '/storage/receipt-templates/organization.png',
        width: 1000,
        height: 1400,
        fields: Object.fromEntries(
            RECEIPT_FIELDS.map(({ key }, index) => [
                key,
                {
                    x: 12,
                    y: 10 + index * 8,
                    width: 72,
                    font_size: 20,
                    color: '#123456',
                    align: 'center',
                },
            ]),
        ),
    };
}

function preview(data) {
    return renderToStaticMarkup(
        createElement(ReceiptPreview, {
            receipt: data,
            studentName: 'Live Student',
            studentNumber: '2026-0001',
            department: 'CCS',
        }),
    );
}

test('receipt values format Philippine peso amounts and use the Manila payment date', () => {
    const values = receiptTemplateValues(
        receipt(),
        'Student',
        '2026-0001',
        'CCS',
    );
    assert.equal(values.paid_at, 'November 16, 2026');
    assert.equal(values.amount, formatReceiptCurrency(250));
    assert.match(values.amount, /250\.00/);
    assert.equal(values.event_title, 'Student Summit');
    assert.equal(values.organization_name, 'Science Society');
    assert.equal(Object.keys(values).length, 8);
    assert.equal(formatReceiptDate(null), 'Not available');
    assert.equal(formatReceiptDate('invalid-date'), 'Not available');
});

test('payer snapshots take precedence even when optional snapshot fields are null', () => {
    const data = receipt({
        payer: {
            name: 'Original Payer',
            student_number: null,
            department: null,
        },
    });
    const values = receiptTemplateValues(
        data,
        'Changed Name',
        '9999',
        'Other College',
    );
    assert.equal(values.student_name, 'Original Payer');
    assert.equal(values.student_number, 'Not provided');
    assert.equal(values.department, 'Not provided');
    const markup = preview(data);
    assert.match(markup, /Original Payer/);
    assert.doesNotMatch(markup, /Live Student|2026-0001|CCS/);
});

test('standard receipt remains the fallback when no image template is configured', () => {
    const markup = preview(receipt());
    assert.match(markup, /Event Registration Fee Receipt/);
    assert.match(markup, /Event registration fee/);
    assert.match(markup, /Total amount paid/);
    assert.match(markup, /Science Society/);
    assert.match(markup, /Live Student/);
    assert.doesNotMatch(markup, /receipt-template-canvas/);
});

test('custom receipts render only the image canvas with scaled and escaped field overlays', () => {
    const markup = preview(
        receipt({
            template: template(),
            payer: {
                name: '<script>alert(1)</script>',
                student_number: 'Original Number',
                department: 'Original College',
            },
        }),
    );
    assert.match(markup, /receipt-template-canvas/);
    assert.match(markup, /aspect-ratio:1000 \/ 1400/);
    assert.match(markup, /container-type:inline-size/);
    assert.match(
        markup,
        /left:12%;top:10%;width:72%;font-size:2cqw;color:#123456;text-align:center/,
    );
    assert.match(markup, /print-color-adjust:exact/);
    assert.match(
        markup,
        /src="\/storage\/receipt-templates\/organization.png"/,
    );
    assert.match(markup, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
    assert.match(markup, /Original Number/);
    assert.match(markup, /Original College/);
    assert.match(markup, /November 16, 2026/);
    assert.doesNotMatch(markup, /<script>|Total amount paid|<table/);
    assert.equal((markup.match(/data-receipt-field=/g) ?? []).length, 8);
});

test('the template editor can select fields without adding controls to printed receipts', () => {
    const data = template();
    const values = receiptTemplateValues(
        receipt(),
        'Preview Student',
        '2026-0001',
        'CCS',
    );
    const editor = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, {
            template: data,
            values,
            selectedField: 'amount',
            onFieldSelect() {},
        }),
    );
    assert.equal((editor.match(/<button/g) ?? []).length, 8);
    assert.equal((editor.match(/aria-pressed="true"/g) ?? []).length, 1);
    assert.match(editor, /Select amount paid field/);
    const issued = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, { template: data, values }),
    );
    assert.doesNotMatch(issued, /<button|aria-pressed|outline-blue/);
});

async function renderReceiptPage(Component, props, role = 'organization') {
    const { createInertiaApp } = await import('@inertiajs/react');
    return createInertiaApp({
        page: {
            component: 'test/receipt',
            url: '/organization/receipt-template',
            version: null,
            props: {
                ...props,
                auth: {
                    user: {
                        id: 1,
                        role,
                        name: 'Current Organization',
                        department: 'CCS',
                    },
                },
                flash: {},
            },
        },
        resolve: () => Component,
        render: renderToStaticMarkup,
        setup: ({ App, props: appProps }) => createElement(App, appProps),
    });
}

test('template editor previews the default event receipt and can save without an upload', async () => {
    const { default: Editor } =
        await import('../pages/organization/receipt-template.tsx');
    const rendered = await renderReceiptPage(Editor, {
        template: null,
        event: { data: { ...receipt().event, id: 116, fee: 375 } },
        mode: 'default',
        previewPaidAt: receipt().paid_at,
        defaultFields: template().fields,
        organizationName: 'Science Society',
    });
    assert.match(rendered.body, /Default EventHub receipt/);
    assert.match(rendered.body, /Registration\/Event Fee Receipt/);
    assert.doesNotMatch(rendered.body, /Goods Receipt|receipt-mode-goods/);
    assert.match(rendered.body, /Student Summit/);
    assert.match(rendered.body, /375\.00/);
    assert.doesNotMatch(rendered.body, /type="file"/);
    const save = rendered.body.match(
        /<button[^>]*>[^<]*(?:<svg[\s\S]*?<\/svg>)?[^<]*Save receipt settings<\/button>/,
    )?.[0];
    assert.ok(save);
    assert.doesNotMatch(save, /\sdisabled(?:=|\s|>)/);
    assert.doesNotMatch(rendered.body, /id="receipt-field"/);
});

test('template editor previews its event image and offers positioning controls and layout choices', async () => {
    const { default: Editor } =
        await import('../pages/organization/receipt-template.tsx');
    const rendered = await renderReceiptPage(Editor, {
        template: template(),
        event: { data: { ...receipt().event, id: 116, fee: 375 } },
        mode: 'custom',
        previewPaidAt: receipt().paid_at,
        defaultFields: template().fields,
        organizationName: 'Science Society',
    });
    assert.match(rendered.body, /Default EventHub receipt/);
    assert.match(rendered.body, /Uploaded image template/);
    assert.ok(rendered.body.includes('accept="image/png,image/jpeg"'));
    assert.match(rendered.body, /Student Summit/);
    assert.match(rendered.body, /375\.00/);
    assert.match(rendered.body, /Horizontal position/);
    assert.match(rendered.body, /Vertical position/);
    assert.match(rendered.body, /Center horizontally/);
    assert.ok(rendered.body.includes('Width (%)'));
    assert.match(rendered.body, /Text color/);
    assert.match(rendered.body, /Maria Dela Cruz/);
    assert.equal(
        (rendered.body.match(/aria-label="Configure [^"]+ field"/g) ?? [])
            .length,
        8,
    );
});

test('default choice previews the Registration/Event Fee receipt even when an image design is saved', async () => {
    const { default: Editor } =
        await import('../pages/organization/receipt-template.tsx');
    const rendered = await renderReceiptPage(Editor, {
        event: { data: { ...receipt().event, id: 116, fee: 375 } },
        mode: 'default',
        previewPaidAt: receipt().paid_at,
        template: template(),
        defaultFields: template().fields,
        organizationName: 'Science Society',
    });
    const markup = rendered.body.replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/g,
        '',
    );
    assert.match(markup, /Registration\/Event Fee Receipt/);
    assert.doesNotMatch(
        markup,
        /receipt-template-canvas|type="file"|Fields to show/,
    );
    assert.match(markup, /uploaded template stays available/);
    assert.match(
        markup,
        /<input\b(?=[^>]*id="receipt-mode-default")(?=[^>]*checked="")[^>]*>/,
    );
});

test('the default Registration/Event Fee receipt uses the same layout in settings and print', async () => {
    const { default: Editor } =
        await import('../pages/organization/receipt-template.tsx');
    const { default: PrintableReceipt } =
        await import('../pages/student/receipt.tsx');
    const data = receipt({
        layout: 'default',
        layout_version: 2,
        fee: 375,
        payer: {
            name: 'Maria Dela Cruz',
            student_number: '2026-0001',
            department: 'College of Computer Studies',
        },
    });
    const settings = await renderReceiptPage(Editor, {
        event: { data: { ...data.event, id: 116, fee: data.fee } },
        mode: 'default',
        previewPaidAt: data.paid_at,
        template: template(),
        defaultFields: template().fields,
        organizationName: 'Science Society',
    });
    const printable = await renderReceiptPage(
        PrintableReceipt,
        { receipt: { data } },
        'student',
    );
    const getReceiptArticle = (markup) =>
        markup.match(
            /<article class="receipt-preview [\s\S]*?<\/article>/,
        )?.[0];
    const previewArticle = getReceiptArticle(settings.body);
    assert.ok(previewArticle);
    assert.equal(previewArticle, getReceiptArticle(printable.body));
    assert.match(previewArticle, /<h1[^>]*>Registration\/Event Fee Receipt<\/h1>/);
    assert.match(previewArticle, /Science Society[\s\S]*EH-000001/);
    assert.match(previewArticle, /Maria Dela Cruz[\s\S]*Student Summit/);
    assert.match(previewArticle, /Total amount paid[\s\S]*375\.00/);
    assert.match(settings.body, /id="receipt-mode-default"[^>]*checked=""/);
    assert.doesNotMatch(settings.body, /Goods Receipt|receipt-mode-goods/);
    assert.doesNotMatch(settings.body, /type="file"/);
    assert.match(printable.body, /@page\s*\{\s*size: A4 portrait/);
});

test('historical Goods and earlier default receipts retain their issued titles', () => {
    assert.match(preview(receipt({ layout: 'goods' })), /Goods Receipt/);
    assert.match(preview(receipt({ layout: 'default' })), /Event Registration Fee Receipt/);
});

test('custom choice without an image requests an image upload and cannot be saved', async () => {
    const { default: Editor } =
        await import('../pages/organization/receipt-template.tsx');
    const rendered = await renderReceiptPage(Editor, {
        event: { data: { ...receipt().event, id: 116, fee: 375 } },
        mode: 'custom',
        previewPaidAt: receipt().paid_at,
        template: null,
        defaultFields: template().fields,
        organizationName: 'Science Society',
    });
    const markup = rendered.body.replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/g,
        '',
    );
    assert.match(markup, /accept="image\/png,image\/jpeg"/);
    assert.match(markup, /Upload a blank receipt image/);
    assert.doesNotMatch(markup, /Event Registration Fee Receipt/);
    assert.match(markup, /<button[^>]*type="submit"[^>]*disabled=""/);
});

test('organization receipt displays the student payer and a participants return link with printable image sizing', async () => {
    const { default: Page } = await import('../pages/student/receipt.tsx');
    const data = receipt({
        template: template(),
        payer: {
            name: 'Paid Student',
            student_number: '2026-0077',
            department: 'CEA',
        },
    });
    const rendered = await renderReceiptPage(Page, {
        receipt: { data },
        payer: data.payer,
        backUrl: '/organization/events/1/participants',
    });
    assert.match(rendered.body, /Paid Student/);
    assert.match(rendered.body, /2026-0077/);
    const visibleMarkup = rendered.body.replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/g,
        '',
    );
    assert.doesNotMatch(visibleMarkup, /Current Organization/);
    assert.match(rendered.body, /Back to participants/);
    assert.match(rendered.body, /A4 portrait/);
    assert.match(rendered.body, /receipt-template-canvas/);
});

test('event receipt preview confines long receipts to a keyboard-scrollable viewport with visible controls', async () => {
    const { ReceiptPreviewDialog } =
        await import('../components/receipts/receipt-preview-dialog.tsx');
    const rendered = await renderReceiptPage(
        ReceiptPreviewDialog,
        {
            receipt: receipt({
                event: {
                    ...receipt().event,
                    title: 'Long event name '.repeat(20),
                },
            }),
            open: true,
            onOpenChange() {},
            studentName: 'Sample Student',
            studentNumber: '2026-0001',
            department: 'CCS',
        },
        'student',
    );
    const markup = rendered.body.replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/g,
        '',
    );
    assert.match(markup, /max-h-\[calc\(100dvh-2rem\)\]/);
    assert.match(markup, /flex-col gap-0 overflow-hidden/);
    assert.match(
        markup,
        /role="region" aria-label="Receipt details" tabindex="0"[^>]*min-h-0 flex-1 overflow-y-auto/,
    );
    const heading = markup.slice(
        markup.indexOf('<header'),
        markup.indexOf('</header>'),
    );
    assert.match(heading, /Receipt Preview/);
    assert.doesNotMatch(heading, /sr-only/);
    const actions = markup.slice(markup.indexOf('</article>'));
    assert.match(actions, /shrink-0/);
    assert.match(actions, /Close/);
    assert.match(actions, /Open \/ Print/);
    assert.match(actions, /href="\/student\/receipts\/1"/);
});

test('tall custom image receipts share the bounded preview and keep printing outside its scrolling area', async () => {
    const { ReceiptPreviewDialog } =
        await import('../components/receipts/receipt-preview-dialog.tsx');
    const rendered = await renderReceiptPage(
        ReceiptPreviewDialog,
        {
            receipt: receipt({ template: { ...template(), height: 6000 } }),
            open: true,
            onOpenChange() {},
            studentName: 'Sample Student',
            studentNumber: null,
            department: null,
        },
        'student',
    );
    assert.match(rendered.body, /aspect-ratio:1000 \/ 6000/);
    assert.match(rendered.body, /overflow-y-auto overscroll-contain/);
    const actions = rendered.body.slice(rendered.body.indexOf('</article>'));
    assert.match(actions, /Open \/ Print/);
    assert.doesNotMatch(actions, /role="region"/);
});

test('receipt sliders clamp positions without shrinking fields or modifying other fields', () => {
    const fields = template().fields;
    const before = structuredClone(fields);
    const shifted = updateReceiptTemplateField(fields, 'receipt_number', {
        x: 90,
        y: 120,
    });
    assert.equal(shifted.receipt_number.x, 28);
    assert.equal(shifted.receipt_number.y, 99);
    assert.equal(shifted.receipt_number.width, 72);
    assert.strictEqual(shifted.student_name, fields.student_name);
    assert.deepEqual(fields, before);

    const left = updateReceiptTemplateField(fields, 'receipt_number', {
        x: -20,
        y: -20,
    });
    assert.equal(left.receipt_number.x, 0);
    assert.equal(left.receipt_number.y, 0);
    assert.equal(
        updateReceiptTemplateField(fields, 'amount', { width: 1000 }).amount
            .width,
        88,
    );
    assert.equal(
        updateReceiptTemplateField(fields, 'amount', { width: -5 }).amount
            .width,
        1,
    );
    assert.equal(
        updateReceiptTemplateField(fields, 'amount', { font_size: 3 }).amount
            .font_size,
        8,
    );
    assert.equal(
        updateReceiptTemplateField(fields, 'amount', { font_size: 80 }).amount
            .font_size,
        40,
    );
    assert.equal(
        updateReceiptTemplateField(fields, 'amount', { font_size: 22.7 }).amount
            .font_size,
        23,
    );
    assert.equal(
        updateReceiptTemplateField(fields, 'amount', { x: NaN }).amount.x,
        fields.amount.x,
    );
});

test('centering moves the selected field box and text while preserving its width and styling', () => {
    const layout = template().fields.amount;
    const centered = centerReceiptFieldLayout(layout);
    assert.deepEqual(centered, { ...layout, x: 14, align: 'center' });
    assert.equal(layout.x, 12);
    assert.equal(centerReceiptFieldLayout({ ...layout, width: 100 }).x, 0);
    assert.equal(centerReceiptFieldLayout({ ...layout, width: 27.5 }).x, 36.3);
    const fields = template().fields;
    const updated = updateReceiptTemplateField(fields, 'amount', centered);
    assert.deepEqual(updated.amount, centered);
    assert.strictEqual(updated.paid_at, fields.paid_at);
});

test('existing saved fractional coordinates retain their rendering when another property changes', () => {
    const data = template();
    data.fields.student_name = {
        ...data.fields.student_name,
        x: 12.45,
        y: 20.37,
        width: 43.27,
    };
    const fields = updateReceiptTemplateField(data.fields, 'student_name', {
        color: '#000000',
    });
    assert.equal(fields.student_name.x, 12.45);
    assert.equal(fields.student_name.y, 20.37);
    assert.equal(fields.student_name.width, 43.27);
    const html = preview(receipt({ template: { ...data, fields } }));
    assert.match(html, /left:12\.45%;top:20\.37%;width:43\.27%/);
});

test('certificate-style controls show the selected values and their handlers update only that selection', async () => {
    const { ReceiptFieldControls } =
        await import('../components/receipts/receipt-field-controls.tsx');
    let fields = template().fields;
    fields.paid_at = {
        ...fields.paid_at,
        x: 40,
        y: 70,
        width: 30,
        font_size: 18,
    };
    let selected = 'receipt_number';
    const onChange = (values) => {
        fields = updateReceiptTemplateField(fields, selected, values);
    };
    function findElement(tree, predicate) {
        if (!tree || typeof tree !== 'object') return undefined;
        if (predicate(tree)) return tree;
        for (const child of [tree.props?.children].flat(Infinity)) {
            const found = findElement(child, predicate);
            if (found) return found;
        }
    }
    const controls = () =>
        ReceiptFieldControls({ layout: fields[selected], onChange });
    let tree = controls();
    const x = findElement(tree, (element) => element.props?.id === 'receipt-x');
    assert.equal(x.props.type, 'range');
    assert.equal(x.props.max, 28);
    x.props.onChange({ target: { value: '25.5' } });
    assert.equal(fields.receipt_number.x, 25.5);
    assert.equal(fields.paid_at.x, 40);
    selected = 'paid_at';
    tree = controls();
    const y = findElement(tree, (element) => element.props?.id === 'receipt-y');
    assert.equal(y.props.value, 70);
    y.props.onChange({ target: { value: '55.5' } });
    assert.equal(fields.paid_at.y, 55.5);
    assert.equal(fields.receipt_number.y, 26);
    tree = controls();
    const center = findElement(
        tree,
        (element) => element.props?.children === 'Center horizontally',
    );
    assert.equal(center.props.type, 'button');
    center.props.onClick();
    assert.equal(fields.paid_at.x, 35);
    assert.equal(fields.paid_at.width, 30);
    assert.equal(fields.paid_at.align, 'center');
    assert.equal(fields.paid_at.y, 55.5);

    const html = renderToStaticMarkup(
        createElement(ReceiptFieldControls, {
            layout: fields.paid_at,
            onChange,
            disabled: true,
        }),
    );
    assert.match(html, /<fieldset[^>]*disabled=""/);
    assert.equal((html.match(/type="range"/g) ?? []).length, 2);
    assert.match(html, /Horizontal position \(35% from left\)/);
    assert.match(
        html,
        /<input\b(?=[^>]*id="receipt-font_size")(?=[^>]*type="number")[^>]*>/,
    );
});

test('field visibility hides overlays from editor and issued receipts while legacy fields stay visible', () => {
    const data = template();
    data.fields.organization_name.enabled = false;
    data.fields.department.enabled = false;
    const values = receiptTemplateValues(
        receipt(),
        'Sample Payer',
        '1234',
        'Sample College',
    );
    const issued = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, { template: data, values }),
    );
    assert.equal((issued.match(/data-receipt-field=/g) ?? []).length, 6);
    assert.doesNotMatch(
        issued,
        /data-receipt-field="organization_name"|data-receipt-field="department"/,
    );
    assert.match(issued, /data-receipt-field="receipt_number"/);
    assert.doesNotMatch(issued, /<button|touch-none|cursor-grab/);
    const editor = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, {
            template: data,
            values,
            onFieldSelect() {},
            onFieldMove() {},
        }),
    );
    assert.equal((editor.match(/<button/g) ?? []).length, 6);
    assert.doesNotMatch(
        editor,
        /Select organization name field|Select department field/,
    );
    for (const field of Object.values(data.fields)) field.enabled = false;
    const empty = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, { template: data, values }),
    );
    assert.match(empty, /<img/);
    assert.doesNotMatch(empty, /data-receipt-field|<button/);
});

test('field checklist toggles any field without losing placement or changing another field', () => {
    let fields = template().fields;
    let selected = 'amount';
    const before = structuredClone(fields.organization_name);
    const list = () =>
        ReceiptFieldList({
            fields,
            selected,
            onSelect(field) {
                selected = field;
            },
            onToggle(field, enabled) {
                fields = updateReceiptTemplateField(fields, field, { enabled });
            },
        });
    let tree = list();
    const checkbox = findElement(
        tree,
        (node) => node.props?.['aria-label'] === 'Show organization name',
    );
    assert.equal(checkbox.props.checked, true);
    checkbox.props.onCheckedChange(false);
    assert.deepEqual(fields.organization_name, { ...before, enabled: false });
    assert.equal(fields.amount.enabled, undefined);
    tree = list();
    const configure = findElement(
        tree,
        (node) =>
            node.props?.['aria-label'] === 'Configure organization name field',
    );
    configure.props.onClick();
    assert.equal(selected, 'organization_name');
    const hidden = findElement(
        tree,
        (node) => node.props?.['aria-label'] === 'Show organization name',
    );
    assert.equal(hidden.props.checked, false);
    hidden.props.onCheckedChange(true);
    assert.deepEqual(fields.organization_name, { ...before, enabled: true });
});

test('editor exposes visibility checkboxes and disables adjustments for a hidden selection', async () => {
    const { default: Page } =
        await import('../pages/organization/receipt-template.tsx');
    const data = template();
    data.fields.student_name.enabled = false;
    const rendered = await renderReceiptPage(Page, {
        template: data,
        event: { data: { ...receipt().event, id: 116, fee: 375 } },
        mode: 'custom',
        previewPaidAt: receipt().paid_at,
        defaultFields: template().fields,
        organizationName: 'Sample Organization',
    });
    const markup = rendered.body.replace(
        /<script\b[^>]*>[\s\S]*?<\/script>/g,
        '',
    );
    assert.equal((markup.match(/role="checkbox"/g) ?? []).length, 8);
    assert.match(markup, /This field is hidden/);
    assert.match(
        markup,
        /<fieldset[^>]*disabled=""><legend[^>]*>Selected receipt field placement/,
    );
    assert.doesNotMatch(markup, /Select student name field/);
    assert.match(markup, /drag its text in the preview/);
});

function dragHarness({
    canvasWidth = 500,
    canvasHeight = 700,
    fieldHeight = 28,
    layout = template().fields.receipt_number,
    disabled = false,
    mode = 'move',
} = {}) {
    const drag = { current: null };
    const positions = [];
    const selections = [];
    const sizes = [];
    let captured = null;
    let focused = false;
    const target = {
        parentElement: {
            getBoundingClientRect: () => ({
                width: canvasWidth,
                height: canvasHeight,
            }),
        },
        getBoundingClientRect: () => ({ height: fieldHeight }),
        focus() {
            focused = true;
        },
        setPointerCapture(id) {
            captured = id;
        },
        hasPointerCapture: (id) => captured === id,
        releasePointerCapture() {
            captured = null;
        },
    };
    const event = (values = {}) => ({
        currentTarget: target,
        clientX: 150,
        clientY: 220,
        pointerId: 1,
        button: 0,
        isPrimary: true,
        preventDefault() {},
        ...values,
    });
    const handlers = createReceiptFieldDragHandlers({
        field: 'receipt_number',
        layout,
        drag,
        disabled,
        mode,
        onFieldSelect: (field) => selections.push(field),
        onFieldMove: (field, position) =>
            positions.push({ field, ...position }),
        onFieldResize: (field, size) => sizes.push({ field, ...size }),
    });
    return {
        drag,
        positions,
        sizes,
        selections,
        handlers,
        event,
        captured: () => captured,
        focused: () => focused,
    };
}

test('dragging preserves the grab offset and converts movement to image percentages at different preview sizes', () => {
    for (const scale of [0.5, 1, 2]) {
        const h = dragHarness({
            canvasWidth: 500 * scale,
            canvasHeight: 700 * scale,
            fieldHeight: 28 * scale,
        });
        h.handlers.onPointerDown(h.event());
        assert.deepEqual(h.selections, ['receipt_number']);
        assert.equal(h.captured(), 1);
        assert.equal(h.focused(), true);
        assert.equal(h.positions.length, 0);
        h.handlers.onPointerMove(
            h.event({ clientX: 150 + 50 * scale, clientY: 220 + 70 * scale }),
        );
        assert.deepEqual(h.positions.at(-1), {
            field: 'receipt_number',
            x: 22,
            y: 36,
        });
        h.handlers.onPointerMove(
            h.event({ clientX: 150 + 100 * scale, clientY: 220 + 140 * scale }),
        );
        assert.deepEqual(h.positions.at(-1), {
            field: 'receipt_number',
            x: 28,
            y: 46,
        });
        const fields = template().fields;
        const { field, x, y } = h.positions.at(-1);
        const updated = updateReceiptTemplateField(fields, field, { x, y });
        assert.strictEqual(updated.amount, fields.amount);
        assert.equal(updated.receipt_number.width, 72);
        h.handlers.onPointerUp(h.event());
        assert.equal(h.drag.current, null);
        assert.equal(h.captured(), null);
        h.handlers.onPointerMove(h.event({ clientX: 999 }));
        assert.equal(h.positions.length, 2);
    }
});

test('drag bounds keep the measured field inside the receipt without changing untouched fractional coordinates', () => {
    const layout = {
        ...template().fields.receipt_number,
        x: 12.45,
        y: 20.37,
        width: 40,
    };
    const h = dragHarness({
        canvasWidth: 200,
        canvasHeight: 100,
        fieldHeight: 30,
        layout,
    });
    h.handlers.onPointerDown(h.event());
    assert.equal(h.drag.current.layout.x, 12.45);
    assert.equal(h.positions.length, 0);
    h.handlers.onPointerMove(h.event({ clientX: 9999, clientY: 9999 }));
    assert.deepEqual(h.positions.at(-1), {
        field: 'receipt_number',
        x: 60,
        y: 70,
    });
    h.handlers.onPointerMove(h.event({ clientX: -9999, clientY: -9999 }));
    assert.deepEqual(h.positions.at(-1), {
        field: 'receipt_number',
        x: 0,
        y: 0,
    });
    const tall = dragHarness({ canvasHeight: 100, fieldHeight: 200 });
    tall.handlers.onPointerDown(tall.event());
    tall.handlers.onPointerMove(tall.event({ clientY: 9999 }));
    assert.equal(tall.positions.at(-1).y, 0);
});

test('drag cancellation and lost capture retain the last position and ignore other pointers', () => {
    for (const end of ['onPointerCancel', 'onLostPointerCapture']) {
        const h = dragHarness();
        h.handlers.onPointerDown(h.event());
        h.handlers.onPointerMove(h.event({ pointerId: 2, clientX: 9999 }));
        h.handlers.onPointerUp(h.event({ pointerId: 2 }));
        assert.equal(h.positions.length, 0);
        assert.notEqual(h.drag.current, null);
        h.handlers.onPointerMove(h.event({ clientX: 160 }));
        assert.equal(h.positions.at(-1).x, 14);
        h.handlers[end](h.event());
        assert.equal(h.drag.current, null);
        h.handlers.onPointerMove(h.event({ clientX: 9999 }));
        assert.equal(h.positions.length, 1);
    }
});

test('hidden disabled secondary and unmeasurable fields cannot start a drag', () => {
    for (const [options, pointer] of [
        [{ disabled: true }, {}],
        [
            { layout: { ...template().fields.receipt_number, enabled: false } },
            {},
        ],
        [{}, { button: 2 }],
        [{}, { isPrimary: false }],
        [{ canvasWidth: 0 }, {}],
    ]) {
        const h = dragHarness(options);
        h.handlers.onPointerDown(h.event(pointer));
        h.handlers.onPointerMove(h.event({ clientX: 9999 }));
        assert.equal(h.drag.current, null);
        assert.equal(h.positions.length, 0);
        assert.equal(h.selections.length, 0);
    }
});

test('fit to text shortens the box without moving its aligned text and stays inside the image', () => {
    const layout = { ...template().fields.student_name, x: 8, width: 84 };
    assert.deepEqual(fitReceiptFieldWidth({ ...layout, align: 'left' }, 20), {
        x: 8,
        width: 20,
    });
    assert.deepEqual(fitReceiptFieldWidth({ ...layout, align: 'center' }, 20), {
        x: 40,
        width: 20,
    });
    assert.deepEqual(fitReceiptFieldWidth({ ...layout, align: 'right' }, 20), {
        x: 72,
        width: 20,
    });
    assert.deepEqual(fitReceiptFieldWidth(layout, 150), { x: 0, width: 100 });
    assert.equal(fitReceiptFieldWidth(layout, 20.31).width, 20.4);
    assert.equal(fitReceiptFieldWidth(layout, 0.1).width, 1);
    assert.deepEqual(fitReceiptFieldWidth(layout, NaN), { x: 8, width: 84 });
    const fields = template().fields;
    fields.receipt_number = { ...layout, x: 70, width: 20, align: 'right' };
    const fit = fitReceiptFieldWidth(fields.receipt_number, 60);
    const updated = updateReceiptTemplateField(fields, 'receipt_number', fit);
    assert.equal(updated.receipt_number.width, 60);
    assert.equal(updated.receipt_number.x, 30);
    assert.strictEqual(updated.amount, fields.amount);
});

test('the width handle resizes independently of movement at different canvas sizes and clamps at both edges', () => {
    const layout = {
        ...template().fields.student_name,
        x: 8,
        y: 20.37,
        width: 84,
    };
    for (const scale of [0.5, 1, 2]) {
        const h = dragHarness({
            layout,
            mode: 'resize',
            canvasWidth: 1000 * scale,
        });
        h.handlers.onPointerDown(h.event());
        h.handlers.onPointerMove(h.event({ clientX: 150 - 640 * scale }));
        assert.deepEqual(h.sizes.at(-1), {
            field: 'receipt_number',
            width: 20,
        });
        assert.equal(h.positions.length, 0);
        h.handlers.onPointerMove(h.event({ clientX: -99999 }));
        assert.equal(h.sizes.at(-1).width, 1);
        h.handlers.onPointerMove(h.event({ clientX: 99999 }));
        assert.equal(h.sizes.at(-1).width, 92);
        const fields = template().fields;
        fields.receipt_number = layout;
        const updated = updateReceiptTemplateField(fields, 'receipt_number', {
            width: 20,
        });
        assert.equal(updated.receipt_number.x, 8);
        assert.equal(updated.receipt_number.y, 20.37);
        assert.strictEqual(updated.amount, fields.amount);
        h.handlers.onPointerUp(h.event());
        h.handlers.onPointerMove(h.event({ clientX: 99999 }));
        assert.equal(h.sizes.length, 3);
    }
});

test('resize cancellation preserves the last width and hidden or disabled fields cannot resize', () => {
    for (const end of ['onPointerCancel', 'onLostPointerCapture']) {
        const h = dragHarness({ mode: 'resize' });
        h.handlers.onPointerDown(h.event());
        h.handlers.onPointerMove(h.event({ pointerId: 2, clientX: 1 }));
        assert.equal(h.sizes.length, 0);
        h.handlers.onPointerMove(h.event({ clientX: 100 }));
        assert.equal(h.sizes.at(-1).width, 62);
        h.handlers[end](h.event());
        assert.equal(h.drag.current, null);
        assert.equal(h.captured(), null);
        h.handlers.onPointerMove(h.event({ clientX: 1 }));
        assert.equal(h.sizes.length, 1);
    }
    for (const options of [
        { disabled: true },
        { layout: { ...template().fields.receipt_number, enabled: false } },
    ]) {
        const h = dragHarness({ mode: 'resize', ...options });
        h.handlers.onPointerDown(h.event());
        h.handlers.onPointerMove(h.event({ clientX: 1 }));
        assert.equal(h.sizes.length, 0);
    }
});

test('width controls appear only on the selected editable field and never on issued receipts', () => {
    const data = template();
    const values = receiptTemplateValues(
        receipt(),
        'Sample Payer',
        '1234',
        'CCS',
    );
    const props = {
        template: data,
        values,
        selectedField: 'student_name',
        onFieldSelect() {},
        onFieldMove() {},
        onFieldResize() {},
    };
    const editor = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, props),
    );
    assert.equal(
        (editor.match(/aria-label="Resize [^"]+ width"/g) ?? []).length,
        1,
    );
    assert.match(editor, /Fit to text/);
    assert.match(editor, /blue handle/);
    const issued = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, { template: data, values }),
    );
    assert.doesNotMatch(
        issued,
        /Fit to text|Resize|ew-resize|blue handle|data-receipt-editor-field/,
    );
    data.fields.student_name.enabled = false;
    const hidden = renderToStaticMarkup(
        createElement(ReceiptTemplateCanvas, props),
    );
    assert.doesNotMatch(hidden, /aria-label="Resize/);
});
