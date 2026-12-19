<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Paid support ("accompagnement") for young players and their families.
 *
 *  - support_plans: the three formulas (Standard / Premium / Elite) shown on
 *    /accompagnement. They are created hidden and empty: the agency fills in
 *    prices and services in the admin, then switches each one on.
 *  - support_applications: the sign-up requests sent from the public form,
 *    reviewed in the admin (new -> reviewing -> accepted / declined).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('support_plans', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();
            $table->string('name', 80);
            $table->string('tagline', 160)->nullable();
            $table->text('description')->nullable();
            $table->decimal('price_amount', 8, 2)->nullable();
            // month | season | year | once
            $table->string('price_period', 16)->default('month');
            $table->boolean('price_on_request')->default(false);
            $table->json('features')->nullable();
            $table->boolean('is_highlighted')->default(false);
            $table->boolean('is_active')->default(false);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->timestamps();
        });

        Schema::create('support_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('support_plan_id')->nullable()->constrained('support_plans')->nullOnDelete();
            // Snapshot: the plan may be renamed or deleted later.
            $table->string('plan_name', 80)->nullable();
            // self = the player writes; guardian = a parent or tutor writes.
            $table->string('submitter_type', 16);
            $table->string('guardian_relation', 16)->nullable();
            $table->string('player_first_name', 80);
            $table->string('player_last_name', 80);
            $table->date('date_of_birth');
            $table->string('nationality', 80)->nullable();
            $table->string('club', 120)->nullable();
            $table->string('position', 80)->nullable();
            $table->string('video_url', 500)->nullable();
            $table->text('message')->nullable();
            $table->string('contact_name', 120);
            $table->string('email', 160);
            $table->string('phone', 40)->nullable();
            $table->string('locale', 5)->nullable();
            // new | reviewing | accepted | declined
            $table->string('status', 16)->default('new')->index();
            $table->text('admin_note')->nullable();
            $table->timestamp('consent_at')->nullable();
            $table->timestamp('guardian_consent_at')->nullable();
            $table->string('ip', 45)->nullable();
            $table->string('user_agent', 255)->nullable();
            $table->timestamps();
        });

        $now = now();
        DB::table('support_plans')->insert([
            ['slug' => 'standard', 'name' => 'Standard', 'sort_order' => 1, 'is_highlighted' => false, 'features' => '[]', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'premium',  'name' => 'Premium',  'sort_order' => 2, 'is_highlighted' => true,  'features' => '[]', 'created_at' => $now, 'updated_at' => $now],
            ['slug' => 'elite',    'name' => 'Elite',    'sort_order' => 3, 'is_highlighted' => false, 'features' => '[]', 'created_at' => $now, 'updated_at' => $now],
        ]);
    }

    public function down(): void
    {
        Schema::dropIfExists('support_applications');
        Schema::dropIfExists('support_plans');
    }
};
