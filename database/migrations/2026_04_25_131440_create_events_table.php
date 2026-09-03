<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('organization_id')->constrained('organizations')->cascadeOnDelete();
            $table->string('title');
            $table->text('description')->nullable();
            $table->string('banner_image')->nullable();
            $table->string('category')->default('academic'); // academic, cultural, sports, seminar, etc.
            $table->string('venue')->nullable();
            $table->string('location_url')->nullable();
            $table->dateTime('start_datetime');
            $table->dateTime('end_datetime');
            $table->dateTime('registration_deadline')->nullable();
            $table->unsignedInteger('max_participants')->nullable();
            $table->string('status')->default('draft'); // draft, published, ongoing, completed, cancelled
            $table->boolean('is_featured')->default(false);
            $table->timestamps();

            $table->index('organization_id');
            $table->index('status');
            $table->index('start_datetime');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('events');
    }
};
