<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Article translations: { "en": { "title", "excerpt", "content" }, "de": …, … }.
 * The public API serves the visitor's language when it exists and falls back
 * to the text written in the admin otherwise.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->json('translations')->nullable()->after('content');
        });
    }

    public function down(): void
    {
        Schema::table('articles', function (Blueprint $table) {
            $table->dropColumn('translations');
        });
    }
};
