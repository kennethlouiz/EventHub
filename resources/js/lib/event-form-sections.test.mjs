import assert from 'node:assert/strict';
import test from 'node:test';
import {
    withOfficialCompetitionEntries,
    prepareCompetitionEditPayload,
    createEmptyCustomCategoryEntry,
    createEmptySportEntry,
    createEmptyCulturalEntry,
    prepareCompetitionCreatePayload,
    competitionSetupLabel,
    competitionFormDataPayload,
    stripInactiveFormFields,
} from './event-form-sections.ts';
import { defaultSwissSettings } from './swiss.ts';

function customForm(culturals) {
    return {
        title: 'Chess competition',
        description: '',
        category: 'competition',
        competition_kind: 'custom',
        competition_ruleset: '',
        is_published: true,
        venue: '',
        start_datetime: '2026-11-18T08:00',
        end_datetime: '2026-11-18T23:00',
        registration_deadline: '',
        max_participants: '',
        is_featured: false,
        attendance_required: false,
        has_fee: false,
        fee: '',
        sports: [],
        culturals,
        restrict_departments: false,
        allowed_departments: [],
        allowed_programs: [],
        collaborator_ids: [],
        banner_image: null,
    };
}

test('legacy Free Form Swiss editing preserves its saved format and settings', () => {
    const swiss = {
        ...defaultSwissSettings(),
        max_players: 32,
        win_points: '1.25',
        draw_points: '0.50',
        loss_points: '0.00',
        bye_points: '1.00',
        tie_breakers: ['wins', 'buchholz'],
        time_control: '10 + 5',
        round_schedule: [
            { number: 1, scheduled_at: '2026-11-18T09:00', venue: 'Library' },
        ],
    };
    const draft = {
        ...createEmptyCustomCategoryEntry('Chess'),
        competition_format: 'swiss',
        swiss,
        rules_guidelines: 'Campus rules.',
    };
    const payload = stripInactiveFormFields(customForm([draft])).culturals[0];
    assert.equal(payload.competition_format, 'swiss');
    assert.deepEqual(payload.swiss, swiss);
    assert.equal(payload.rules_guidelines, 'Campus rules.');
    assert.ok(!('max_slots' in payload));
    assert.ok(!('rubrics' in payload));
    assert.equal(draft.max_slots, '10');
    assert.equal(draft.rubrics.length, 3);
});

test('editing Swiss settings keeps category IDs and the revision while omitting display metadata', () => {
    const swiss = {
        ...defaultSwissSettings(),
        max_players: 24,
        revision: 6,
        locked: true,
        state: 'active',
        completed_rounds: 1,
    };
    const payload = stripInactiveFormFields(
        customForm([
            {
                ...createEmptyCustomCategoryEntry('Chess'),
                id: 17,
                competition_format: 'swiss',
                swiss,
            },
        ]),
    ).culturals[0];
    assert.equal(payload.id, 17);
    assert.equal(payload.competition_format, 'swiss');
    assert.equal(payload.swiss.revision, 6);
    assert.equal(payload.swiss.max_players, 24);
    assert.ok(!('locked' in payload.swiss));
    assert.ok(!('state' in payload.swiss));
    assert.ok(!('completed_rounds' in payload.swiss));
});

test('switching a category back to Judged retains rubric submission without stale Swiss settings', () => {
    const payload = stripInactiveFormFields(
        customForm([
            {
                ...createEmptyCustomCategoryEntry('Design'),
                competition_format: 'judged',
                swiss: { ...defaultSwissSettings(), max_players: 32 },
            },
        ]),
    ).culturals[0];
    assert.equal(payload.competition_format, 'judged');
    assert.equal(payload.max_slots, 10);
    assert.equal(payload.rubrics.length, 3);
    assert.equal(payload.rubrics[0].weight, 50);
    assert.ok(!('swiss' in payload));
});

test('mixed and legacy categories preserve their independent formats and existing compatibility', () => {
    const data = customForm([
        {
            ...createEmptyCustomCategoryEntry('Chess'),
            competition_format: 'swiss',
            swiss: { ...defaultSwissSettings(), max_players: 16 },
        },
        {
            ...createEmptyCustomCategoryEntry('Design'),
            competition_format: 'judged',
        },
        createEmptyCustomCategoryEntry('Legacy category'),
    ]);
    const payload = stripInactiveFormFields(data).culturals;
    assert.equal(payload[0].competition_format, 'swiss');
    assert.equal(payload[1].competition_format, 'judged');
    assert.ok(!('swiss' in payload[1]));
    assert.ok(!('competition_format' in payload[2]));
    assert.equal(payload[2].max_slots, 10);
    assert.equal(data.culturals[0].swiss.tie_breakers.length, 3);
});

test('selected Chess creation retains its actual Swiss payload before the page submits', () => {
    const sport = {
        ...createEmptySportEntry('Chess (Open)'),
        bracket_format: 'swiss',
        rules_guidelines: 'Campus rules.',
        swiss: { ...defaultSwissSettings(), max_players: 32, revision: 0 },
    };
    const data = {
        ...customForm([]),
        competition_kind: 'sports',
        sports: [sport],
    };
    const payload = prepareCompetitionCreatePayload(data);
    assert.equal(payload.sports.length, 1);
    assert.equal(payload.sports[0].sport_type, 'Chess (Open)');
    assert.equal(payload.sports[0].format, 'individual');
    assert.equal(payload.sports[0].bracket_format, 'swiss');
    assert.equal(payload.sports[0].swiss.round_count, 7);
    assert.equal(payload.sports[0].swiss.revision, 0);
    assert.equal(payload.sports[0].rules_guidelines, 'Campus rules.');
    assert.ok(!('culturals' in payload));
});
test('selected cultural configuration submits slots rules and weighted criteria', () => {
    const category = {
        ...createEmptyCulturalEntry('Extemporaneous Speaking'),
        id: 5,
        max_slots: '2',
        rules_guidelines: 'Own rules.',
        rubrics: [
            { name: 'Content', weight: '60' },
            { name: 'Delivery', weight: '40' },
        ],
    };
    const payload = prepareCompetitionCreatePayload({
        ...customForm([category]),
        competition_kind: 'cultural',
    });
    assert.equal(payload.culturals[0].id, 5);
    assert.equal(payload.culturals[0].max_slots, 2);
    assert.equal(payload.culturals[0].rubrics[0].weight, 60);
    assert.equal(payload.culturals[0].rules_guidelines, 'Own rules.');
});
test('SIKLAB creation still uses selected templates instead of injecting custom sport records', () => {
    const data = {
        ...customForm([]),
        competition_kind: 'sports',
        competition_ruleset: 'cspc_intramurals_2025',
        selected_sports: ["Chess (Men's)"],
        sports: [createEmptySportEntry('Chess (Open)')],
    };
    const payload = prepareCompetitionCreatePayload(data);
    assert.deepEqual(payload.sports, []);
    assert.ok(!('culturals' in payload));
    assert.deepEqual(payload.selected_sports, ["Chess (Men's)"]);
});
test('the three setup labels derive from the existing kind and ruleset without another mode field', () => {
    assert.equal(
        competitionSetupLabel({
            competition_kind: 'sports',
            competition_ruleset: 'cspc_intramurals_2025',
        }),
        'SIKLAB / Intramurals',
    );
    assert.equal(
        competitionSetupLabel({
            competition_kind: 'sports',
            competition_ruleset: '',
        }),
        'Custom Competition — Sports, Cultural, or Both',
    );
    assert.equal(
        competitionSetupLabel({ competition_kind: 'custom' }),
        'Custom Competition — Free Form',
    );
});

test('multipart Swiss encoding retains empty tie breaks and schedules instead of dropping them', () => {
    const settings = {
        ...defaultSwissSettings(),
        max_players: 16,
        tie_breakers: [],
        round_schedule: [],
        revision: 0,
    };
    const draft = { sports: [{ id: 7, swiss: settings }] };
    const payload = competitionFormDataPayload(draft);
    assert.equal(typeof payload.sports[0].swiss, 'string');
    assert.deepEqual(JSON.parse(payload.sports[0].swiss), settings);
    assert.equal(draft.sports[0].swiss, settings);
});

test('placement payload preserves zero partial overrides and explicit resets', () => {
    const data = {
        ...customForm([
            {
                ...createEmptyCulturalEntry('Pop Solo'),
                placement_points: { champion: '0', participation: '' },
            },
        ]),
        competition_kind: 'sports_and_cultural',
        sports: [
            { ...createEmptySportEntry('Basketball'), placement_points: null },
        ],
    };
    const payload = prepareCompetitionCreatePayload(data);
    assert.deepEqual(payload.culturals[0].placement_points, { champion: '0' });
    assert.equal(payload.sports[0].placement_points, null);
    delete data.culturals[0].placement_points;
    assert.ok(
        !(
            'placement_points' in
            prepareCompetitionEditPayload(data).culturals[0]
        ),
    );
    data.culturals[0].placement_points = { champion: '' };
    assert.equal(
        prepareCompetitionEditPayload(data).culturals[0].placement_points,
        null,
    );
});

test('SIKLAB template entries preserve saved settings IDs and defaults for newly selected activities', () => {
    const data = {
        ...customForm([]),
        competition_kind: 'sports_and_cultural',
        competition_ruleset: 'cspc_intramurals_2025',
        selected_sports: ['Basketball', 'Volleyball'],
        selected_culturals: ['Pop Solo'],
        sports: [
            {
                ...createEmptySportEntry('Basketball'),
                id: 9,
                placement_points: { champion: '0' },
            },
        ],
        culturals: [
            {
                ...createEmptyCulturalEntry('Pop Solo'),
                id: 10,
                placement_points: { champion: '13' },
            },
        ],
    };
    const templates = [
        {
            sport_type: 'Volleyball',
            format: 'team',
            bracket_format: 'single_elimination',
            has_third_place_match: true,
            allow_draws: false,
            match_duration_minutes: 60,
        },
    ];
    const entries = withOfficialCompetitionEntries(data, templates);
    const payload = prepareCompetitionCreatePayload(entries);
    assert.equal(payload.sports[0].id, 9);
    assert.deepEqual(payload.sports[0].placement_points, { champion: '0' });
    assert.equal(payload.sports[1].sport_type, 'Volleyball');
    assert.equal(payload.sports[1].bracket_format, 'single_elimination');
    assert.equal(payload.sports[1].allow_draws, false);
    assert.equal(payload.culturals[0].id, 10);
    assert.deepEqual(payload.culturals[0].placement_points, { champion: '13' });
    assert.deepEqual(
        prepareCompetitionEditPayload(entries).sports,
        payload.sports,
    );
});
