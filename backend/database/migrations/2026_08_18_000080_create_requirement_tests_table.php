<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('requirement_tests', function (Blueprint $table) {
            $table->id('requirement_test_id');
            $table->foreignId('project_requirement_id')->constrained('project_requirements', 'project_requirement_id')->cascadeOnDelete();
            $table->string('type');
            $table->string('result');
            $table->text('comments')->nullable();
            $table->string('evidence_path')->nullable();
            $table->foreignId('tested_by')->constrained('users', 'user_id');
            $table->date('tested_at');
            $table->timestamp('finalized_at')->nullable();
            $table->foreignId('finalized_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('requirement_tests');
    }
};
