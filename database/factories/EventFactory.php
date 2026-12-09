<?php

namespace Database\Factories;

use App\Models\Event;
use App\Models\Organization;
use App\Support\Venues;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Event>
 */
class EventFactory extends Factory
{
    protected $model = Event::class;

    private static array $categories = ['academic', 'seminar', 'workshop'];

    private static array $statuses = ['draft', 'published', 'ongoing', 'completed', 'cancelled'];

    /**
     * Default to a future, verified/published event without running proposal approval.
     * Status states alone do not normalize verification state; use explicit times
     * and attributes for lifecycle boundaries, and completed() for a past event window.
     */
    public function definition(): array
    {
        $start = fake()->dateTimeBetween('+1 week', '+3 months');
        $end = (clone $start)->modify('+'.fake()->numberBetween(2, 8).' hours');
        $deadline = (clone $start)->modify('-3 days');

        $category = fake()->randomElement(self::$categories);

        return [
            'organization_id' => Organization::factory(),
            'title' => fake()->sentence(4),
            'description' => fake()->paragraphs(2, true),
            'banner_image' => null,
            'category' => $category,
            'competition_kind' => $category === 'competition'
                ? fake()->randomElement(['sports', 'cultural', 'sports_and_cultural'])
                : null,
            'venue' => fake()->randomElement(Venues::OPTIONS),
            'location_url' => null,
            'start_datetime' => $start,
            'end_datetime' => $end,
            'registration_deadline' => $deadline,
            'max_participants' => fake()->optional(0.7)->numberBetween(30, 500),
            'status' => 'published',
            'verification_status' => 'verified',
            'is_featured' => fake()->boolean(20),
            'attendance_required' => true,
            'fee' => fake()->optional(0.2)->randomFloat(2, 50, 500),
        ];
    }

    public function draft(): static
    {
        return $this->state(fn () => ['status' => 'draft']);
    }

    public function published(): static
    {
        return $this->state(fn () => ['status' => 'published']);
    }

    public function completed(): static
    {
        return $this->state(function () {
            $start = fake()->dateTimeBetween('-3 months', '-1 week');
            $end = (clone $start)->modify('+4 hours');

            return [
                'status' => 'completed',
                'start_datetime' => $start,
                'end_datetime' => $end,
                'registration_deadline' => (clone $start)->modify('-3 days'),
            ];
        });
    }

    public function sports(): static
    {
        return $this->state(fn () => [
            'category' => 'competition',
            'competition_kind' => 'sports',
        ]);
    }

    public function cultural(): static
    {
        return $this->state(fn () => [
            'category' => 'competition',
            'competition_kind' => 'cultural',
        ]);
    }

    public function competition(string $kind = 'sports'): static
    {
        return $this->state(fn () => [
            'category' => 'competition',
            'competition_kind' => $kind,
            'registration_deadline' => null,
        ]);
    }

    public function featured(): static
    {
        return $this->state(fn () => ['is_featured' => true]);
    }
}
