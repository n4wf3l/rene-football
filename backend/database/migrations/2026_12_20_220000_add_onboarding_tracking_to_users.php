<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What the superadmin sees on the Members page: whether a new member has
 * chosen their own password, and whether they joined the agency Telegram
 * channel with their personal invitation link (reported by the bot webhook).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->timestamp('password_changed_at')->nullable()->after('must_change_password');
            $table->string('telegram_invite_link')->nullable()->after('password_changed_at');
            $table->timestamp('telegram_invited_at')->nullable()->after('telegram_invite_link');
            $table->timestamp('telegram_joined_at')->nullable()->after('telegram_invited_at');
            $table->timestamp('telegram_left_at')->nullable()->after('telegram_joined_at');
            $table->bigInteger('telegram_user_id')->nullable()->index()->after('telegram_left_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['telegram_user_id']);
            $table->dropColumn([
                'password_changed_at', 'telegram_invite_link', 'telegram_invited_at',
                'telegram_joined_at', 'telegram_left_at', 'telegram_user_id',
            ]);
        });
    }
};
