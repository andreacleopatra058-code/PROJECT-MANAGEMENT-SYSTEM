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
        Schema::create('user_roles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')
                ->constrained('users', 'user_id')
                ->cascadeOnDelete();
            $table->foreignId('role_id')
                ->constrained('roles', 'role_id')
                ->cascadeOnDelete();
            $table->timestamp('assigned_at')->useCurrent()->nullable();
            $table->integer('assigned_by')->nullable();
            $table->string('status', 25);
            $table->timestamp('assigned_to')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->integer('revoked_by')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_roles');
    }
};
