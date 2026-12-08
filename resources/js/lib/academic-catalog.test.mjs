import assert from 'node:assert/strict';
import test from 'node:test';
import {
    resolveCollege,
    resolveProgram,
    selectablePrograms,
    groupProgramsByCollege,
    preserveSelection,
    retainSelectedPrograms,
} from './academic-catalog.ts';

const catalog = {
    colleges: [
        {
            id: 1,
            code: 'NEW',
            name: 'New College',
            aliases: ['Former College'],
            is_active: true,
        },
        {
            id: 2,
            code: 'OLD',
            name: 'Retired College',
            aliases: [],
            is_active: false,
        },
    ],
    programs: [
        {
            id: 1,
            code: 'BSNew',
            name: 'New Program',
            aliases: ['Former Program'],
            is_active: true,
            year_levels: ['6th'],
            sections: ['X'],
            colleges: [{ id: 1, is_active: true }],
        },
        {
            id: 2,
            code: 'BSOld',
            name: 'Retired Program',
            aliases: [],
            is_active: false,
            year_levels: ['1st'],
            sections: ['A'],
            colleges: [
                { id: 1, is_active: false },
                { id: 2, is_active: true },
            ],
        },
    ],
};

test('program cards group shared and retired offerings under each college', () => {
    const withSharedProgram = structuredClone(catalog);
    withSharedProgram.programs[0].colleges.push({ id: 2, is_active: false });

    assert.deepEqual(
        groupProgramsByCollege(withSharedProgram, '', 'all').map(
            ({ college, programs }) => [
                college.code,
                programs.map((program) => program.code),
            ],
        ),
        [
            ['NEW', ['BSNew', 'BSOld']],
            ['OLD', ['BSNew', 'BSOld']],
        ],
    );
    assert.deepEqual(
        groupProgramsByCollege(
            withSharedProgram,
            'new program',
            'active',
            2,
        ).map(({ college, programs }) => [
            college.code,
            programs.map((program) => program.code),
        ]),
        [['OLD', ['BSNew']]],
    );
    assert.deepEqual(
        groupProgramsByCollege(withSharedProgram, '', 'inactive').map(
            ({ programs }) => programs.map((program) => program.code),
        ),
        [['BSOld'], ['BSOld']],
    );
});

test('shared programs remain selected when another offering college is still selected', () => {
    const departments = [
        { code: 'CTHBM', programs: [{ code: 'BSOA' }, { code: 'BSHM' }] },
        { code: 'BUHI', programs: [{ code: 'BSOA' }] },
    ];
    assert.deepEqual(
        retainSelectedPrograms(['BSOA', 'BSHM'], departments, ['BUHI']),
        ['BSOA'],
    );
    assert.deepEqual(retainSelectedPrograms(['BSOA'], departments, []), []);
});

test('programs remain manageable after their last college is deleted', () => {
    const afterDeletion = structuredClone(catalog);
    afterDeletion.colleges = [];
    afterDeletion.programs.forEach((program) => {
        program.colleges = [];
    });

    assert.deepEqual(
        groupProgramsByCollege(afterDeletion, '', 'all').map(
            ({ college, programs }) => [
                college,
                programs.map((program) => program.code),
            ],
        ),
        [[null, ['BSNew', 'BSOld']]],
    );
    assert.deepEqual(
        groupProgramsByCollege(afterDeletion, 'new', 'active')[0].programs.map(
            (program) => program.code,
        ),
        ['BSNew'],
    );
    assert.deepEqual(
        groupProgramsByCollege(afterDeletion, 'missing', 'all'),
        [],
    );
    assert.deepEqual(groupProgramsByCollege(afterDeletion, '', 'all', 1), []);
    assert.deepEqual(selectablePrograms(afterDeletion, 'NEW'), []);
});

test('shared programs remain in their surviving college without an unassigned duplicate', () => {
    const afterDeletion = structuredClone(catalog);
    afterDeletion.programs[0].colleges.push({ id: 2, is_active: true });
    afterDeletion.colleges = afterDeletion.colleges.filter(
        (college) => college.id !== 1,
    );
    afterDeletion.programs.forEach((program) => {
        program.colleges = program.colleges.filter(
            (offering) => offering.id !== 1,
        );
    });

    const groups = groupProgramsByCollege(afterDeletion, '', 'all');
    assert.equal(groups.length, 1);
    assert.equal(groups[0].college.id, 2);
    assert.equal(
        groups[0].programs.filter((program) => program.id === 1).length,
        1,
    );
});

test('catalog resolves new codes and historical labels without a fixed enum', () => {
    assert.equal(resolveCollege(catalog, 'new')?.name, 'New College');
    assert.equal(resolveCollege(catalog, 'Former College')?.code, 'NEW');
    assert.equal(resolveCollege(catalog, 'Former College (NEW)')?.code, 'NEW');
    assert.equal(resolveProgram(catalog, 'Former Program')?.code, 'BSNew');
    assert.equal(resolveProgram(catalog, 'bsnew')?.name, 'New Program');
});

test('new selections include only active college program offerings', () => {
    assert.deepEqual(
        selectablePrograms(catalog, 'NEW').map((program) => program.code),
        ['BSNew'],
    );
    assert.deepEqual(selectablePrograms(catalog, 'OLD'), []);
});

test('existing inactive selections remain selectable only in their saved college', () => {
    assert.deepEqual(
        selectablePrograms(catalog, 'NEW', 'NEW', 'BSOld').map(
            (program) => program.code,
        ),
        ['BSNew', 'BSOld'],
    );
    assert.deepEqual(selectablePrograms(catalog, 'OLD', 'NEW', 'BSOld'), []);
    assert.deepEqual(
        selectablePrograms(catalog, 'OLD', 'OLD', 'BSOld').map(
            (program) => program.code,
        ),
        ['BSOld'],
    );
});

test('program metadata supplies configurable years sections and retained legacy values', () => {
    const program = resolveProgram(catalog, 'BSNew');
    assert.deepEqual(program.year_levels, ['6th']);
    assert.deepEqual(program.sections, ['X']);
    assert.deepEqual(preserveSelection(program.year_levels, '7th'), [
        '6th',
        '7th',
    ]);
    assert.deepEqual(preserveSelection(program.sections, 'X'), ['X']);
});
