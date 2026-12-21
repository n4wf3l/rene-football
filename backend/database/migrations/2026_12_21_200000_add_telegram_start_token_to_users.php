<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Personal link to the bot (t.me/<bot>?start=<token>), like the DKFC
 * project: the member presses Start, the bot links their private chat
 * (stored in telegram_user_id) and sends them the agency alerts.
 * The token is cleared once used, so a forwarded email can't be reused.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('telegram_start_token', 64)->nullable()->unique()->after('telegram_invite_link');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['telegram_start_token']);
            $table->dropColumn('telegram_start_token');
        });
    }
};
