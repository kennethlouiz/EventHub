<?php

namespace Database\Factories;

use App\Models\Admin;
use App\Models\Organization;
use App\Models\OrganizationUpdateRequest;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<OrganizationUpdateRequest>
 */
class OrganizationUpdateRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'organization_id' => Organization::factory(),
            'name' => fake()->company(),
            'acronym' => fake()->lexify('???'),
            'affiliation_type' => Organization::AFFILIATION_COLLEGE,
            'department' => 'CCS',
            'old_name' => fake()->company(),
            'old_acronym' => fake()->lexify('???'),
            'old_affiliation_type' => Organization::AFFILIATION_COLLEGE,
            'old_department' => 'CCS',
            'status' => OrganizationUpdateRequest::STATUS_PENDING,
            'admin_notes' => null,
            'reviewed_by' => null,
            'reviewed_at' => null,
        ];
    }

    public function approved(): static
    {
        return $this->state(fn () => [
            'status' => OrganizationUpdateRequest::STATUS_APPROVED,
            'reviewed_by' => Admin::factory(),
            'reviewed_at' => now(),
        ]);
    }

    public function rejected(?string $notes = 'Details do not match university records.'): static
    {
        return $this->state(fn () => [
            'status' => OrganizationUpdateRequest::STATUS_REJECTED,
            'admin_notes' => $notes,
            'reviewed_by' => Admin::factory(),
            'reviewed_at' => now(),
        ]);
    }

    public function cancelled(): static
    {
        return $this->state(fn () => [
            'status' => OrganizationUpdateRequest::STATUS_CANCELLED,
        ]);
    }
}
