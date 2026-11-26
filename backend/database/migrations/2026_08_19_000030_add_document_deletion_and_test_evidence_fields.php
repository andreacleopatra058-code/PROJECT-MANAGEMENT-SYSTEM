<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('project_documents', function (Blueprint $table) {
            $table->softDeletes();
            $table->foreignId('deleted_by')->nullable()->constrained('users', 'user_id')->nullOnDelete();
        });
        Schema::table('requirement_tests', function (Blueprint $table) {
            $table->string('evidence_name')->nullable();
            $table->string('evidence_mime')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('requirement_tests', fn (Blueprint $table) => $table->dropColumn(['evidence_name', 'evidence_mime']));
        Schema::table('project_documents', function (Blueprint $table) {
            $table->dropConstrainedForeignId('deleted_by');
            $table->dropSoftDeletes();
        });
    }
};
