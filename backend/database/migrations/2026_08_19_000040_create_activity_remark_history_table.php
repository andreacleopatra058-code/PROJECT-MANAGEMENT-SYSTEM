<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('activity_remark_history', function (Blueprint $table) {
            $table->id('activity_remark_history_id');
            $table->foreignId('plan_activity_id')->constrained('plan_activities', 'plan_activity_id')->cascadeOnDelete();
            $table->text('remarks');
            $table->foreignId('created_by')->constrained('users', 'user_id');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('activity_remark_history');
    }
};
