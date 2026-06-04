<?php

namespace Database\Seeders;

use App\Models\Attendance;
use App\Models\Certificate;
use App\Models\EvaluationAnswer;
use App\Models\EvaluationForm;
use App\Models\EvaluationQuestion;
use App\Models\EvaluationResponse;
use App\Models\Event;
use App\Models\EventRegistration;
use App\Models\Organization;
use App\Models\SportEvent;
use App\Models\SportTeam;
use App\Models\Student;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class EventSeeder extends Seeder
{
    public function run(): void
    {
        $organizations = Organization::all();
        $students = Student::all();

        if ($organizations->isEmpty() || $students->isEmpty()) {
            $this->command->warn('Skipping EventSeeder: no organizations or students found. Run DatabaseSeeder first.');

            return;
        }

        // Seed completed events with full lifecycle data
        $completedEvents = Event::factory()
            ->count(5)
            ->completed()
            ->recycle($organizations)
            ->create();

        foreach ($completedEvents as $event) {
            $registered = $students->random(min(10, $students->count()));

            // Registrations
            foreach ($registered as $student) {
                EventRegistration::factory()->create([
                    'event_id' => $event->id,
                    'student_id' => $student->id,
                    'status' => 'registered',
                ]);
            }

            // Attendance (80% of registered students attended)
            $attended = $registered->random(max(1, (int) ($registered->count() * 0.8)));
            foreach ($attended as $student) {
                Attendance::factory()->create([
                    'event_id' => $event->id,
                    'student_id' => $student->id,
                ]);
            }

            // Evaluation form with questions
            $form = EvaluationForm::factory()->create(['event_id' => $event->id]);

            $questions = collect([
                EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'order' => 1]),
                EvaluationQuestion::factory()->rating()->create(['evaluation_form_id' => $form->id, 'order' => 2]),
                EvaluationQuestion::factory()->text()->create(['evaluation_form_id' => $form->id, 'order' => 3]),
            ]);

            // Responses from attended students
            foreach ($attended as $student) {
                $response = EvaluationResponse::factory()->create([
                    'evaluation_form_id' => $form->id,
                    'student_id' => $student->id,
                ]);

                foreach ($questions as $question) {
                    EvaluationAnswer::factory()->create([
                        'evaluation_response_id' => $response->id,
                        'evaluation_question_id' => $question->id,
                        'answer_text' => $question->type === 'text' ? fake()->sentence() : null,
                        'answer_rating' => $question->type === 'rating' ? fake()->numberBetween(3, 5) : null,
                    ]);
                }
            }

            // Certificates for attended students
            foreach ($attended as $student) {
                Certificate::factory()->create([
                    'event_id' => $event->id,
                    'student_id' => $student->id,
                    'certificate_code' => strtoupper(Str::random(12)),
                ]);
            }
        }

        // Seed upcoming published events
        Event::factory()
            ->count(5)
            ->published()
            ->recycle($organizations)
            ->create();

        // Seed one sports event with teams
        $sportsEvent = Event::factory()
            ->sports()
            ->published()
            ->recycle($organizations)
            ->create();

        $sportEvent = SportEvent::factory()->team()->create(['event_id' => $sportsEvent->id]);

        SportTeam::factory()
            ->count(4)
            ->create(['sport_event_id' => $sportEvent->id]);
    }
}
