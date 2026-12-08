import assert from 'node:assert/strict';
import test from 'node:test';
import { activateFilterCard, scrollToResults } from './scroll-to-results.ts';

test('scroll waits for rendering and resolves the currently mounted results including empty tables', () => {
    const frames = [];
    const calls = [];
    globalThis.window = {
        requestAnimationFrame: (callback) => frames.push(callback),
        matchMedia: () => ({ matches: false }),
    };
    try {
        let target = null;
        scrollToResults(() => target);
        assert.deepEqual(calls, []);
        target = { scrollIntoView: (options) => calls.push(options) };
        frames.shift()();
        assert.deepEqual(calls, [{ behavior: 'smooth', block: 'start' }]);
        scrollToResults(() => target);
        frames.shift()();
        assert.equal(calls.length, 2);
    } finally {
        delete globalThis.window;
    }
});

test('reduced motion scrolls instantly and missing targets are harmless', () => {
    const calls = [];
    globalThis.window = {
        requestAnimationFrame: (callback) => callback(),
        matchMedia: () => ({ matches: true }),
    };
    try {
        scrollToResults(() => ({
            scrollIntoView: (options) => calls.push(options),
        }));
        scrollToResults(() => null);
        assert.deepEqual(calls, [{ behavior: 'instant', block: 'start' }]);
    } finally {
        delete globalThis.window;
    }
});

test('scrolling is safe during server rendering', () => {
    assert.doesNotThrow(() =>
        scrollToResults(() => {
            throw new Error('Unexpected DOM access');
        }),
    );
});

test('summary cards support Enter and Space without scrolling the page on Space', () => {
    for (const key of ['Enter', ' ', 'Escape']) {
        let clicks = 0;
        let prevented = 0;
        activateFilterCard({
            key,
            preventDefault: () => prevented++,
            currentTarget: { click: () => clicks++ },
        });
        assert.equal(clicks, key === 'Escape' ? 0 : 1);
        assert.equal(prevented, clicks);
    }
});
