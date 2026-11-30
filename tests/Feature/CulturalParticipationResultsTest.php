<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\Organization;
use Illuminate\Support\Facades\DB;

function culturalParticipationFixture(int $participants = 4): array
{
    $organization = Organization::factory()->create(['status' => 'approved']);
    $event = Event::factory()->completed()->cultural()->for($organization)->create();
    $category = CulturalEvent::factory()->for($event)->create(['cultural_type' => 'Mr. & Ms. CSPC', 'placement_points' => ['champion' => 20, 'first_runner_up' => 15, 'second_runner_up' => 10, 'third_runner_up' => 8, 'fourth_runner_up' => 6, 'participation' => 2]]);
    $entries = collect();
    foreach (range(1, max(1, $participants)) as $number) {
        if ($participants === 0) {
            break;
        }
        $entries->push($category->entries()->create(['department' => 'TEAM-'.$number, 'contestant_name' => 'Entry '.$number]));
    }

    test()->actingAs($organization, 'organization');

    return [$organization, $event, $category, $entries];
}

test('direct podium confirmation awards top three and participation without judge scores', function () {
    [, $event, $category, $entries] = culturalParticipationFixture(5);
    foreach ($entries as $entry) {
        $this->patch(route('organization.events.cultural.participation.update', [$event, $category, $entry]), [
            'participation_status' => CulturalEntry::PARTICIPATED,
        ])->assertSessionHasNoErrors();
    }
    $absent = $entries->last();
    $this->patch(route('organization.events.cultural.participation.update', [$event, $category, $absent]), [
        'participation_status' => CulturalEntry::DID_NOT_PARTICIPATE,
    ])->assertSessionHasNoErrors();

    $podium = [$entries[2]->id, $entries[0]->id, $entries[1]->id];
    $this->post(route('organization.events.cultural.finalize', [$event, $category]), ['podium_entry_ids' => $podium])
        ->assertSessionHasNoErrors();

    $category->refresh();
    expect($category->isFinalized())->toBeTrue();
    foreach ($podium as $index => $id) {
        expect(CulturalEntry::findOrFail($id)->rank)->toBe($index + 1);
    }
    expect($entries[3]->fresh()->rank)->toBeNull()
        ->and($entries[3]->fresh()->resultPoints($category))->toBe(2)
        ->and($entries[3]->fresh()->resultLabel($category))->toBe('Participation')
        ->and($absent->fresh()->resultPoints($category))->toBe(0)
        ->and($absent->fresh()->resultLabel($category))->toBe('Did not participate')
        ->and($entries[0]->fresh()->resultPoints($category))->toBe(15)
        ->and($category->entries()->whereNotNull('final_score')->count())->toBe(0);
});

test('finalization requires confirmed entries and a distinct eligible podium', function () {
    [, $event, $category, $entries] = culturalParticipationFixture();
    $finalize = route('organization.events.cultural.finalize', [$event, $category]);
    $this->post($finalize, ['podium_entry_ids' => $entries->take(3)->pluck('id')->all()])->assertSessionHasErrors('participation_status');

    foreach ($entries as $entry) {
        $entry->update(['participation_status' => CulturalEntry::PARTICIPATED]);
    }
    $entries->last()->update(['participation_status' => CulturalEntry::DID_NOT_PARTICIPATE]);
    $this->post($finalize, ['podium_entry_ids' => [$entries[0]->id, $entries[0]->id, $entries[1]->id]])->assertSessionHasErrors('podium_entry_ids.0');
    $this->post($finalize, ['podium_entry_ids' => [$entries[0]->id, $entries[1]->id]])->assertSessionHasErrors('podium_entry_ids');
    $this->post($finalize, ['podium_entry_ids' => [$entries[0]->id, $entries[1]->id, $entries[3]->id]])->assertSessionHasErrors('podium_entry_ids');

    $other = CulturalEvent::factory()->for($event)->create();
    $outsider = $other->entries()->create(['department' => 'OTHER', 'contestant_name' => 'Other entry', 'participation_status' => CulturalEntry::PARTICIPATED]);
    $this->post($finalize, ['podium_entry_ids' => [$entries[0]->id, $entries[1]->id, $outsider->id]])->assertSessionHasErrors('podium_entry_ids');
    expect($category->fresh()->isFinalized())->toBeFalse();
});

test('categories finalize with the available number of participants', function (int $count) {
    [, $event, $category, $entries] = culturalParticipationFixture(3);
    foreach ($entries as $index => $entry) {
        $entry->update(['participation_status' => $index < $count ? CulturalEntry::PARTICIPATED : CulturalEntry::DID_NOT_PARTICIPATE]);
    }
    $this->post(route('organization.events.cultural.finalize', [$event, $category]), ['podium_entry_ids' => $entries->take($count)->pluck('id')->all()])
        ->assertSessionHasNoErrors();
    expect($category->fresh()->isFinalized())->toBeTrue()
        ->and($category->entries()->whereNotNull('rank')->count())->toBe($count);
})->with([0, 1, 2, 3]);

test('participation and roster changes reopen results while eligible draft places remain', function () {
    [, $event, $category, $entries] = culturalParticipationFixture(2);
    $entries->each(fn (CulturalEntry $entry) => $entry->update(['participation_status' => CulturalEntry::PARTICIPATED]));
    $url = route('organization.events.cultural.finalize', [$event, $category]);
    $this->post($url, ['podium_entry_ids' => $entries->pluck('id')->all()])->assertSessionHasNoErrors();
    $this->patch(route('organization.events.cultural.participation.update', [$event, $category, $entries[1]]), ['participation_status' => CulturalEntry::DID_NOT_PARTICIPATE])
        ->assertSessionHasNoErrors();

    expect($category->fresh()->isFinalized())->toBeFalse()
        ->and($entries[0]->fresh()->rank)->toBe(1)
        ->and($entries[0]->fresh()->resultPoints($category->fresh()))->toBe(0)
        ->and($entries[1]->fresh()->rank)->toBeNull();
    $this->post($url, ['podium_entry_ids' => [$entries[0]->id]])->assertSessionHasNoErrors();
    $category->entries()->create(['department' => 'NEW', 'contestant_name' => 'New entrant']);
    expect($category->fresh()->isFinalized())->toBeFalse();
});

test('participation changes require ownership and matching category and exclude Swiss', function () {
    [$organization, $event, $category, $entries] = culturalParticipationFixture(1);
    $url = route('organization.events.cultural.participation.update', [$event, $category, $entries[0]]);
    $this->actingAs(Organization::factory()->create(['status' => 'approved']), 'organization')
        ->patch($url, ['participation_status' => CulturalEntry::PARTICIPATED])->assertForbidden();
    $other = CulturalEvent::factory()->for($event)->create();
    $this->actingAs($organization, 'organization')
        ->patch(route('organization.events.cultural.participation.update', [$event, $other, $entries[0]]), ['participation_status' => CulturalEntry::PARTICIPATED])->assertNotFound();
    $category->update(['competition_format' => 'swiss']);
    $this->patch($url, ['participation_status' => CulturalEntry::PARTICIPATED])->assertNotFound();
});

test('migration preserves existing podiums and converts lower ranks to participation', function () {
    [, $event, $category] = culturalParticipationFixture(0);
    $migration = require database_path('migrations/2026_11_30_081325_add_participation_results_to_cultural_competitions.php');
    $migration->down();
    $now = now();
    foreach (range(1, 5) as $rank) {
        DB::table('cultural_entries')->insert(['cultural_event_id' => $category->id, 'department' => 'LEGACY-'.$rank, 'contestant_name' => 'Legacy '.$rank, 'rank' => $rank, 'final_score' => 100 - $rank, 'created_at' => $now, 'updated_at' => $now]);
    }
    DB::table('cultural_entries')->insert(['cultural_event_id' => $category->id, 'department' => 'PENDING', 'contestant_name' => 'TBD', 'rank' => null, 'created_at' => $now, 'updated_at' => $now]);
    $migration->up();

    expect($category->fresh()->isFinalized())->toBeTrue()
        ->and($category->entries()->whereNotNull('rank')->count())->toBe(3)
        ->and($category->entries()->where('participation_status', CulturalEntry::PARTICIPATED)->count())->toBe(5)
        ->and($category->entries()->where('department', 'PENDING')->sole()->participation_status)->toBe(CulturalEntry::PARTICIPATION_PENDING)
        ->and($category->entries()->where('department', 'LEGACY-4')->sole()->resultPoints($category->fresh()))->toBe(2);
});
