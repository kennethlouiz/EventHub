<?php

use App\Models\CulturalEntry;
use App\Models\CulturalEvent;
use App\Models\Event;
use App\Models\Organization;
use App\Support\DeclaredTeamRosterService;

test('auto-adds declared teams as cultural entries with TBD contestant placeholder', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'sports_and_cultural',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS', 'department' => 'CCS'],
        ['name' => 'College of Arts and Sciences', 'code' => 'CAS', 'department' => 'CAS'],
        ['name' => 'College of Engineering and Architecture', 'code' => 'CEA', 'department' => 'CEA'],
        ['name' => 'Buhi Campus', 'code' => 'BUHI', 'department' => 'BUHI'],
    ]);

    $culturalEvent = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
    ]);

    DeclaredTeamRosterService::provisionEntriesForCulturalEvent($culturalEvent);

    // Verify all 4 declared teams exist as CulturalEntries with TBD contestant name
    expect($culturalEvent->entries()->count())->toBe(4);

    $entries = $culturalEvent->entries()->get();
    foreach ($entries as $entry) {
        expect($entry->contestant_name)->toBe('TBD');
        expect($entry->competition_team_id)->not->toBeNull();
        expect($entry->materials_submitted)->toBeFalse();
        expect($entry->rank)->toBeNull();
        expect($entry->final_score)->toBeNull();
    }
});

test('organization loading cultural show page auto-provisions declared teams as TBD entries in inertia response', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'cultural',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies (CCS)', 'code' => 'CCS', 'department' => 'CCS'],
        ['name' => 'College of Arts and Sciences (CAS)', 'code' => 'CAS', 'department' => 'CAS'],
        ['name' => 'Buhi Campus', 'code' => 'BUHI', 'department' => 'BUHI'],
    ]);

    $culturalEvent = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Radio Drama',
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.cultural.show', [$event, $culturalEvent]))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/cultural-scoring')
            ->has('culturalEvent.entries', 3)
            ->where('culturalEvent.entries.0.contestant_name', 'TBD')
            ->where('culturalEvent.entries.0.competition_team_name', 'Buhi Campus')
            ->where('culturalEvent.entries.1.contestant_name', 'TBD')
            ->where('culturalEvent.entries.1.competition_team_name', 'College of Arts and Sciences (CAS)')
            ->where('culturalEvent.entries.2.contestant_name', 'TBD')
            ->where('culturalEvent.entries.2.competition_team_name', 'College of Computer Studies (CCS)')
        );
});

test('organization can assign a contestant to a TBD entry slot', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'cultural',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS', 'department' => 'CCS'],
    ]);

    $culturalEvent = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Vocal Duet',
    ]);

    DeclaredTeamRosterService::provisionEntriesForCulturalEvent($culturalEvent);
    $entry = $culturalEvent->entries()->first();
    expect($entry->contestant_name)->toBe('TBD');

    // Assign confirmed contestant name
    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $culturalEvent]), [
            'id' => $entry->id,
            'department' => 'CCS',
            'contestant_name' => 'Juan Dela Cruz & Maria Clara',
            'materials_submitted' => true,
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($entry->fresh()->contestant_name)->toBe('Juan Dela Cruz & Maria Clara');
    expect($entry->fresh()->materials_submitted)->toBeTrue();
    expect($entry->fresh()->competition_team_id)->toBe($event->competitionTeams()->first()->id);
});

test('organization can leave contestant name blank to default to TBD', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'cultural',
        'status' => 'published',
    ]);

    $culturalEvent = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Philippine Folk Dance',
    ]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.entries.store', [$event, $culturalEvent]), [
            'department' => 'CEA',
            'contestant_name' => '',
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    $entry = CulturalEntry::where('cultural_event_id', $culturalEvent->id)->first();
    expect($entry)->not->toBeNull();
    expect($entry->contestant_name)->toBe('TBD');
});

test('finalizing confirmed participants keeps absent TBD entries unranked', function () {
    $organization = Organization::factory()->create(['status' => 'approved']);

    $event = Event::factory()->create([
        'organization_id' => $organization->id,
        'category' => 'competition',
        'competition_kind' => 'cultural',
        'status' => 'published',
    ]);

    $event->syncDeclaredTeams([
        ['name' => 'College of Computer Studies', 'code' => 'CCS', 'department' => 'CCS'],
        ['name' => 'College of Engineering and Architecture', 'code' => 'CEA', 'department' => 'CEA'],
        ['name' => 'Buhi Campus', 'code' => 'BUHI', 'department' => 'BUHI'],
    ]);

    $culturalEvent = CulturalEvent::factory()->create([
        'event_id' => $event->id,
        'cultural_type' => 'Pop Solo',
    ]);

    DeclaredTeamRosterService::provisionEntriesForCulturalEvent($culturalEvent);
    expect($culturalEvent->entries()->count())->toBe(3);

    $ccsEntry = $culturalEvent->entries()->where('department', 'CCS')->first();
    $ceaEntry = $culturalEvent->entries()->where('department', 'CEA')->first();
    $buhiEntry = $culturalEvent->entries()->where('department', 'BUHI')->first();

    // CCS and CEA receive scores, BUHI remains TBD with no score
    $ccsEntry->update([
        'contestant_name' => 'Alice (CCS)',
        'final_score' => 94.5,
        'participation_status' => CulturalEntry::PARTICIPATED,
    ]);

    $ceaEntry->update([
        'contestant_name' => 'Bob (CEA)',
        'final_score' => 89.0,
        'participation_status' => CulturalEntry::PARTICIPATED,
    ]);

    $buhiEntry->update(['participation_status' => CulturalEntry::DID_NOT_PARTICIPATE]);

    $this->actingAs($organization, 'organization')
        ->post(route('organization.events.cultural.finalize', [$event, $culturalEvent]), ['podium_entry_ids' => [$ccsEntry->id, $ceaEntry->id]])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    // CCS should be 1st, CEA should be 2nd
    expect($ccsEntry->fresh()->rank)->toBe(1);
    expect($ceaEntry->fresh()->rank)->toBe(2);

    // BUHI (unscored TBD slot) should remain rank null
    expect($buhiEntry->fresh()->rank)->toBeNull();
});
