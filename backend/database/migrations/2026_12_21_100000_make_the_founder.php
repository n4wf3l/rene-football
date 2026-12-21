<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Gives the founder role (full access, the only one to read the contact
 * messages) to René's production account. The repository is public, so the
 * address is matched by its SHA-256 (lower-cased) instead of being written
 * here. Does nothing where the account doesn't exist (local, tests).
 * The maintenance bootstrap reports how many founders exist after the deploy.
 */
return new class extends Migration
{
    private const FOUNDER_EMAIL_SHA256 = 'ce1b37bc83f0289095412723776eeecbc5f19a7c28e5673009b64b6aa82d8c57';

    public function up(): void
    {
        DB::table('users')->select(['id', 'email'])->orderBy('id')->each(function ($user) {
            if (hash('sha256', strtolower(trim((string) $user->email))) === self::FOUNDER_EMAIL_SHA256) {
                DB::table('users')->where('id', $user->id)->update(['role' => 'fondateur', 'is_admin' => true]);
            }
        });
    }

    public function down(): void
    {
        // Leaves the role as it is: an account is never demoted silently.
    }
};
