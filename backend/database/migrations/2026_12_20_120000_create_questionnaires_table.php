<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Private questionnaires: a link (/q/{token}) + a code, sent to someone so
 * they tick what they want built. Answers are saved as they go; on sending,
 * they become a Markdown brief read in the admin.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('questionnaires', function (Blueprint $table) {
            $table->id();
            $table->string('token', 64)->unique();
            $table->string('code_hash');
            // Key of App\Support\Questionnaires\QuestionnaireTemplates.
            $table->string('template', 40);
            // Who it is for ("René"), shown in the admin and in the brief.
            $table->string('recipient', 80);
            $table->json('answers')->nullable();
            $table->longText('brief')->nullable();
            $table->timestamp('opened_at')->nullable();
            $table->timestamp('submitted_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('questionnaires');
    }
};
