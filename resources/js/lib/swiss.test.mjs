import assert from 'node:assert/strict';
import test from 'node:test';
import {
    defaultSwissSettings,
    focusSwissError,
    moveSwissItem,
    swissResults,
    swissTieLabels,
} from './swiss.ts';

test('new Swiss categories have seven rounds, decimal scoring, and ordered tie-breaks', () => {
    const settings = defaultSwissSettings();
    assert.equal(settings.round_count, 7);
    assert.equal(settings.max_players, '');
    assert.equal(settings.draw_points, '0.5');
    assert.deepEqual(settings.tie_breakers, [
        'buchholz',
        'sonneborn_berger',
        'wins',
    ]);
});
test('moving a seed or tie-break preserves membership and does not mutate the saved order', () => {
    const original = ['buchholz', 'sonneborn_berger', 'wins'];
    assert.deepEqual(moveSwissItem(original, 2, -1), [
        'buchholz',
        'wins',
        'sonneborn_berger',
    ]);
    assert.deepEqual(original, ['buchholz', 'sonneborn_berger', 'wins']);
    assert.deepEqual(moveSwissItem(original, 0, -1), original);
});
test('draft settings are independent for each category and supported result labels are complete', () => {
    const first = defaultSwissSettings();
    first.tie_breakers.pop();
    assert.equal(defaultSwissSettings().tie_breakers.length, 3);
    assert.deepEqual(Object.keys(swissTieLabels), [
        'buchholz',
        'sonneborn_berger',
        'wins',
    ]);
    assert.equal(Object.keys(swissResults).length, 7);
    assert.ok(swissResults.white_forfeit_win);
    assert.ok(swissResults.double_forfeit);
});

test('validation focus finds the closest visible group and respects reduced motion', () => {
    const previous = {
        document: globalThis.document,
        requestAnimationFrame: globalThis.requestAnimationFrame,
        matchMedia: globalThis.matchMedia,
    };
    let scroll;
    let focused = false;
    const group = {
        scrollIntoView: (options) => {
            scroll = options;
        },
        focus: () => {
            focused = true;
        },
    };
    globalThis.document = {
        getElementsByName: () => [],
        getElementById: (id) =>
            id === 'culturals.0.swiss.tie_breakers' ? group : null,
    };
    globalThis.requestAnimationFrame = (callback) => callback();
    globalThis.matchMedia = () => ({ matches: true });
    try {
        focusSwissError({
            'culturals.0.swiss.tie_breakers.0': 'Invalid tie-break',
        });
        assert.equal(focused, true);
        assert.equal(scroll.behavior, 'instant');
        assert.equal(scroll.block, 'center');
    } finally {
        Object.assign(globalThis, previous);
    }
});
