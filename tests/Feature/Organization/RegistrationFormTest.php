<?php

use App\Models\Event;
use App\Models\Organization;
use App\Models\RegistrationQuestion;

test('organization can view registration form page for own event', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'question_text' => 'What is your team name?',
        'order' => 0,
    ]);

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.registration-form.edit', $event))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('organization/events/registration-form')
            ->where('event.data.id', $event->id)
            ->has('questions.data', 1)
            ->where('questions.data.0.question_text', 'What is your team name?')
        );
});

test('organization cannot view registration form for another organization event', function () {
    $organization = Organization::factory()->create();
    $otherEvent = Event::factory()->create();

    $this->actingAs($organization, 'organization')
        ->get(route('organization.events.registration-form.edit', $otherEvent))
        ->assertForbidden();
});

test('organization can sync registration questions', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $existing = RegistrationQuestion::factory()->text()->create([
        'event_id' => $event->id,
        'question_text' => 'Old question',
        'order' => 0,
    ]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [
                [
                    'id' => $existing->id,
                    'question_text' => 'Updated team name?',
                    'type' => 'text',
                    'options' => [],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'id' => null,
                    'question_text' => 'Preferred slot?',
                    'type' => 'multiple_choice',
                    'options' => ['Morning', 'Afternoon'],
                    'is_required' => false,
                    'order' => 1,
                ],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($event->registrationQuestions()->count())->toBe(2);

    $this->assertDatabaseHas('registration_questions', [
        'id' => $existing->id,
        'question_text' => 'Updated team name?',
        'type' => 'text',
        'is_required' => true,
    ]);

    $this->assertDatabaseHas('registration_questions', [
        'event_id' => $event->id,
        'question_text' => 'Preferred slot?',
        'type' => 'multiple_choice',
        'is_required' => false,
    ]);
});

test('organization can clear all registration questions', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    RegistrationQuestion::factory()->count(2)->create(['event_id' => $event->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [],
        ])
        ->assertRedirect();

    expect($event->registrationQuestions()->count())->toBe(0);
});

test('multiple choice questions require at least two options', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [
                [
                    'question_text' => 'Pick one',
                    'type' => 'multiple_choice',
                    'options' => ['Only one'],
                    'is_required' => true,
                    'order' => 0,
                ],
            ],
        ])
        ->assertSessionHasErrors('questions.0.options');
});

test('organization can sync dropdown and checkbox questions', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [
                [
                    'id' => null,
                    'question_text' => 'What is your year level?',
                    'type' => 'dropdown',
                    'options' => ['1st Year', '2nd Year', '3rd Year', '4th Year'],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'id' => null,
                    'question_text' => 'Which topics interest you?',
                    'type' => 'checkbox',
                    'options' => ['Web Development', 'AI / ML', 'Cybersecurity'],
                    'is_required' => false,
                    'order' => 1,
                ],
            ],
        ])
        ->assertRedirect()
        ->assertSessionHas('toast_success');

    expect($event->registrationQuestions()->count())->toBe(2);

    $this->assertDatabaseHas('registration_questions', [
        'event_id' => $event->id,
        'question_text' => 'What is your year level?',
        'type' => 'dropdown',
        'is_required' => true,
    ]);

    $this->assertDatabaseHas('registration_questions', [
        'event_id' => $event->id,
        'question_text' => 'Which topics interest you?',
        'type' => 'checkbox',
        'is_required' => false,
    ]);
});

test('dropdown and checkbox questions require at least two options', function () {
    $organization = Organization::factory()->create();
    $event = Event::factory()->create(['organization_id' => $organization->id]);

    $this->actingAs($organization, 'organization')
        ->put(route('organization.events.registration-form.update', $event), [
            'questions' => [
                [
                    'question_text' => 'Dropdown question',
                    'type' => 'dropdown',
                    'options' => ['Single Option'],
                    'is_required' => true,
                    'order' => 0,
                ],
                [
                    'question_text' => 'Checkbox question',
                    'type' => 'checkbox',
                    'options' => ['Single Option'],
                    'is_required' => true,
                    'order' => 1,
                ],
            ],
        ])
        ->assertSessionHasErrors(['questions.0.options', 'questions.1.options']);
});
