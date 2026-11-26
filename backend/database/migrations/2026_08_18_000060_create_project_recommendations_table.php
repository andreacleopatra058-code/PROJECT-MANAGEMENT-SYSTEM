<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_recommendations', function (Blueprint $table) {
            $table->id('project_recommendation_id');
            $table->foreignId('project_id')->constrained('projects', 'project_id')->cascadeOnDelete();
            $table->string('category');
            $table->text('comments')->nullable();
            $table->string('decision')->default('pending');
            $table->foreignId('pca_id')->constrained('users', 'user_id');
            $table->timestamp('decided_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_recommendations');
    }
};
