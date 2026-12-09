<?php

use App\Models\CulturalEntry;
use App\Models\Event;
use App\Models\Organization;
use App\Models\OrganizationOfficer;
use App\Models\SportEvent;
use App\Models\SportMatch;
use App\Models\SportTeam;
use App\Models\Student;
use App\Support\CspcIntramuralsRules;
use App\Support\OrganizationContext;
use Inertia\Testing\AssertableInertia as Assert;

function siklabSetupPayload(): array
{
    return [
        'title' => 'SIKLAB setup', 'competition_kind' => 'sports_and_cultural',
        'competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025, 'enforce_template_selection' => true,
        'start_datetime' => now()->addDays(2)->toDateTimeString(), 'end_datetime' => now()->addDays(3)->toDateTimeString(),
        'selected_sports' => ["Chess (Men's)", 'E-Games (Call of Duty: Mobile)'],
        'selected_culturals' => ['Photography', 'Academic Contest / Quiz Bowl'],
    ];
}

test('the SIKLAB catalog groups all official templates exactly once in proposal order', function () {
    $catalog = CspcIntramuralsRules::rulesCatalog('/document');
    $categories = collect($catalog['categories']);
    $templates = [...array_column(CspcIntramuralsRules::getOfficialSportsTemplates(), 'sport_type'), ...array_column(CspcIntramuralsRules::getOfficialCulturalTemplates(), 'cultural_type')];
    sort($templates);
    expect($categories->pluck('name')->sort()->values()->all())->toBe($templates)
        ->and($categories->pluck('id')->unique())->toHaveCount(48)
        ->and(array_column($catalog['groups'], 'id'))->toBe(['sports', 'socio_cultural', 'special_events', 'e_games'])
        ->and($categories->groupBy('group_id')->map->count()->all())->toBe(['sports' => 19, 'socio_cultural' => 24, 'special_events' => 3, 'e_games' => 2])
        ->and($categories->where('group_id', 'socio_cultural')->groupBy('subgroup')->map->count()->all())->toBe(['Literary' => 7, 'Musical' => 6, 'Dance' => 6, 'Visual Arts' => 5])
        ->and($categories->first()['name'])->toBe("Basketball (Men's)");
    foreach ($categories as $category) {
        expect($category['source_pages'])->not->toBeEmpty()->and($category['participation'])->toBeString()->not->toBeEmpty();
        foreach ($category['source_pages'] as $page) {
            expect($page)->toBeInt()->toBeBetween(1, 33);
        }
    }
});

test('rules expose criteria quiz rounds placement points and proposal confirmation gaps', function () {
    $catalog = CspcIntramuralsRules::rulesCatalog('/document');
    $categories = collect($catalog['categories'])->keyBy('name');
    expect(array_column($catalog['general_guidelines'], 'number'))->toBe(range(1, 21))
        ->and($catalog['general_guidelines'][12]['text'])->toContain('six hours', '5,000')
        ->and($categories['Photography']['criteria_count'])->toBe(3)->and($categories['Photography']['source_pages'])->toBe([27])
        ->and($categories['Academic Contest / Quiz Bowl']['rounds_count'])->toBe(4)
        ->and($categories['Academic Contest / Quiz Bowl']['group_id'])->toBe('special_events')
        ->and($categories['Essay Writing']['confirmation_required'])->not->toBeNull()
        ->and($categories['Mr. and Ms. Intramurals']['criteria'])->toBe([])
        ->and($categories['E-Games (Call of Duty: Mobile)']['confirmation_required'])->toContain('no event-specific')
        ->and($categories["Chess (Men's)"]['points_table'][0]['points'])->toBe(8);
});

test('official basketball creation and editing use a double elimination bracket', function (string $type) {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $payload = [...siklabSetupPayload(), 'competition_kind' => 'sports', 'selected_sports' => [$type], 'selected_culturals' => []];
    $this->actingAs($organization, 'organization')->get(route('organization.sports.create'))
        ->assertInertia(fn (Assert $page) => $page->where('officialSportsTemplates', function ($templates) use ($type): bool {
            $template = collect($templates)->firstWhere('sport_type', $type);

            return $template['bracket_format'] === 'double_elimination' && $template['has_third_place_match'] === false;
        }));
    $this->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::whereTitle($payload['title'])->firstOrFail();
    $sport = $event->sportEvents()->sole();
    expect($sport->bracket_format)->toBe('double_elimination')->and($sport->has_third_place_match)->toBeFalse();
    $this->get(route('organization.sports.edit', $event))->assertInertia(fn (Assert $page) => $page
        ->where('event.data.sport_events.0.bracket_format', 'double_elimination'));
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    $sport = $event->sportEvents()->sole();

    foreach (SportTeam::factory()->count(4)->for($sport)->create() as $team) {
        foreach (range(1, 5) as $number) {
            $team->memberships()->create(['name' => "Player {$number}"]);
        }
    }
    $this->post(route('organization.events.tournament.generate-fixtures', [$event, $sport]))->assertSessionHasNoErrors();
    expect($sport->matches()->where('phase', SportMatch::PHASE_LOSERS_BRACKET)->count())->toBe(2)
        ->and($sport->matches()->where('phase', SportMatch::PHASE_GRAND_FINAL)->count())->toBe(1)
        ->and($sport->matches()->where('phase', SportMatch::PHASE_THIRD_PLACE)->exists())->toBeFalse();
})->with(["Basketball (Men's)", "Basketball (Women's)"]);

test('basketball data alignment changes empty official categories and preserves saved brackets', function () {
    $event = Event::factory()->sports()->create(['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $empty = SportEvent::factory()->for($event)->create(['sport_type' => "Basketball (Women's)", 'bracket_format' => 'single_elimination', 'has_third_place_match' => true]);
    $saved = SportEvent::factory()->for($event)->create(['sport_type' => "Basketball (Men's)", 'bracket_format' => 'single_elimination', 'has_third_place_match' => true]);
    $match = SportMatch::factory()->for($saved)->inProgress()->create();
    $migration = require database_path('migrations/2026_11_30_101714_align_empty_official_basketball_double_elimination.php');
    $migration->up();

    expect($empty->fresh()->bracket_format)->toBe('double_elimination')
        ->and($empty->fresh()->has_third_place_match)->toBeFalse()
        ->and($saved->fresh()->bracket_format)->toBe('single_elimination')
        ->and($saved->fresh()->has_third_place_match)->toBeTrue()
        ->and($match->fresh()->status)->toBe(SportMatch::STATUS_IN_PROGRESS);
});

test('editing official basketball retains the saved single elimination bracket', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->sports()->for($organization)->create(['competition_ruleset' => Event::RULESET_CSPC_INTRAMURALS_2025]);
    $sport = SportEvent::factory()->for($event)->create(['sport_type' => "Basketball (Men's)", 'bracket_format' => 'single_elimination', 'has_third_place_match' => true]);
    $match = SportMatch::factory()->for($sport)->create();
    $payload = [...siklabSetupPayload(), 'competition_kind' => 'sports', 'selected_sports' => [$sport->sport_type], 'selected_culturals' => [],
        'sports' => [['id' => $sport->id, 'sport_type' => $sport->sport_type, 'format' => $sport->format, 'bracket_format' => 'single_elimination', 'has_third_place_match' => true]]];
    $this->actingAs($organization, 'organization')->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
    expect($sport->fresh()->bracket_format)->toBe('single_elimination')
        ->and($sport->fresh()->has_third_place_match)->toBeTrue()
        ->and($sport->matches()->sole()->id)->toBe($match->id);
});

test('creation and editing receive the additive catalog and protected source URL', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $this->actingAs($organization, 'organization')->get(route('organization.sports.create'))->assertInertia(fn (Assert $page) => $page
        ->has('officialSportsTemplates', 21)->has('officialCulturalTemplates', 27)->has('siklabRulesCatalog.categories', 48)
        ->where('siklabRulesCatalog.title', 'SIKLAB Official Rules')
        ->where('siklabRulesCatalog.source_document_url', route('organization.sports.rules.document')));
    $this->post(route('organization.sports.store'), siklabSetupPayload())->assertSessionHasNoErrors();
    $event = Event::whereTitle('SIKLAB setup')->firstOrFail();
    $this->get(route('organization.sports.edit', $event))->assertInertia(fn (Assert $page) => $page
        ->has('siklabRulesCatalog.categories', 48)->has('event.data.sport_events', 2)->has('event.data.cultural_events', 2));
});

test('the inline approved PDF enforces current workspace membership and competition duty', function () {
    $url = route('organization.sports.rules.document');
    $this->get($url)->assertRedirect(route('login'));
    $organization = Organization::factory()->create(['status' => 'approved']);
    $response = $this->actingAs($organization, 'organization')->get($url)->assertOk()
        ->assertHeader('Content-Type', 'application/pdf')
        ->assertHeader('Content-Disposition', 'inline; filename="SIKLAB-Official-Rules.pdf"')
        ->assertHeader('Content-Length', (string) filesize(base_path('Approved-2025-Intramurals-Proposal.pdf')));
    expect($response->baseResponse->getFile()->getPathname())->toBe(base_path('Approved-2025-Intramurals-Proposal.pdf'));
    expect(file_get_contents($response->baseResponse->getFile()->getPathname(), false, null, 0, 5))->toBe('%PDF-');
    expect($response->baseResponse->headers->hasCacheControlDirective('private'))->toBeTrue()
        ->and($response->baseResponse->headers->hasCacheControlDirective('no-store'))->toBeTrue();
    auth('organization')->logout();
    $this->actingAs(Student::factory()->create(), 'student')->get($url)->assertForbidden();
    $officer = OrganizationOfficer::factory()->withDuties([])->create(['organization_id' => $organization->id]);
    $this->actingAs($officer->student, 'student')->withSession([OrganizationContext::SESSION_KEY => $organization->id])->get($url)->assertForbidden();
    $officer->update(['duties' => ['sports']]);
    $this->get($url)->assertOk();
    $officer->delete();
    $this->get($url)->assertForbidden();
});

test('grouped SIKLAB edits retain saved IDs and provision newly selected activities', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $payload = siklabSetupPayload();
    $this->actingAs($organization, 'organization')->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::whereTitle('SIKLAB setup')->firstOrFail();
    $sport = $event->sportEvents()->whereSportType("Chess (Men's)")->firstOrFail();
    $cultural = $event->culturalEvents()->whereCulturalType('Photography')->firstOrFail();
    $payload['sports'] = [['id' => $sport->id, 'sport_type' => $sport->sport_type, 'format' => $sport->format, 'bracket_format' => $sport->bracket_format]];
    $payload['culturals'] = [['id' => $cultural->id, 'cultural_type' => $cultural->cultural_type]];
    $payload['selected_sports'] = [$sport->sport_type, "Basketball (Women's)"];
    $payload['selected_culturals'] = [$cultural->cultural_type, 'Pop Solo'];
    for ($save = 0; $save < 2; $save++) {
        $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasNoErrors();
        expect($event->sportEvents()->whereSportType($sport->sport_type)->value('id'))->toBe($sport->id)
            ->and($event->culturalEvents()->whereCulturalType('Photography')->value('id'))->toBe($cultural->id);
        $payload['sports'] = $event->sportEvents()->get()->map(fn ($item) => ['id' => $item->id, 'sport_type' => $item->sport_type, 'format' => $item->format, 'bracket_format' => $item->bracket_format])->all();
        $payload['culturals'] = $event->culturalEvents()->get()->map(fn ($item) => ['id' => $item->id, 'cultural_type' => $item->cultural_type])->all();
    }
    expect($event->sportEvents()->count())->toBe(2)->and($event->culturalEvents()->count())->toBe(2);
    $this->actingAs(Organization::factory()->create(['status' => 'approved']), 'organization')->put(route('organization.sports.update', $event), $payload)->assertForbidden();
});

test('deselection of activities with matches or entries returns validation without data loss', function (string $kind) {
    $organization = Organization::factory()->create(['status' => 'approved']);
    $payload = siklabSetupPayload();
    $this->actingAs($organization, 'organization')->post(route('organization.sports.store'), $payload)->assertSessionHasNoErrors();
    $event = Event::whereTitle('SIKLAB setup')->firstOrFail();
    if ($kind === 'sport') {
        $activity = $event->sportEvents()->firstOrFail();
        SportMatch::factory()->create(['sport_event_id' => $activity->id, 'home_team_id' => null, 'away_team_id' => null]);
        $field = 'selected_sports';
    } else {
        $activity = $event->culturalEvents()->firstOrFail();
        CulturalEntry::create(['cultural_event_id' => $activity->id, 'department' => 'CCS', 'contestant_name' => 'Contestant', 'entry_number' => 1]);
        $field = 'selected_culturals';
    }
    $payload['sports'] = [];
    $payload['culturals'] = [];
    $this->put(route('organization.sports.update', $event), $payload)->assertSessionHasErrors($field);
    expect($activity->fresh())->not->toBeNull();
})->with(['sport', 'cultural']);
