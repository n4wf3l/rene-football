<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * The founder has full access and is the only one to read the contact
 * messages; superadmins can't reach the founder role nor founder accounts.
 */
class FounderRoleTest extends TestCase
{
    use RefreshDatabase;

    private function as(string $role): User
    {
        $user = User::factory()->role($role)->create();
        Sanctum::actingAs($user);
        return $user;
    }

    public function test_only_the_founder_reads_the_contact_messages(): void
    {
        foreach (['superadmin', 'admin', 'scout', 'analyst'] as $role) {
            $this->as($role);
            $this->getJson('/api/admin/contact-submissions')->assertForbidden();
            $this->getJson('/api/admin/me')->assertOk()->assertJsonPath('permissions.messages', false);
        }

        $this->as('fondateur');
        $this->getJson('/api/admin/contact-submissions')->assertOk();
        $this->getJson('/api/admin/me')->assertOk()
            ->assertJsonPath('role', 'fondateur')
            ->assertJsonPath('permissions', ['scouting' => true, 'analysis' => true, 'members' => true, 'messages' => true]);
    }

    public function test_the_founder_opens_everything_else(): void
    {
        $this->as('fondateur');
        $this->getJson('/api/admin/members')->assertOk();
        $this->getJson('/api/admin/scouting/inbox')->assertOk();
        $this->getJson('/api/admin/players')->assertOk();
    }

    public function test_a_superadmin_cannot_reach_the_founder_role_nor_founder_accounts(): void
    {
        Mail::fake();
        $founder = User::factory()->role('fondateur')->create();
        $member = User::factory()->role('admin')->create();
        $this->as('superadmin');

        $this->postJson('/api/admin/members', ['name' => 'X', 'email' => 'x@ex.test', 'role' => 'fondateur', 'password' => 'Provisoire2026'])
            ->assertStatus(422)->assertJsonValidationErrors('role');
        $this->patchJson("/api/admin/members/{$member->id}", ['role' => 'fondateur'])
            ->assertStatus(422)->assertJsonValidationErrors('role');

        $this->patchJson("/api/admin/members/{$founder->id}", ['role' => 'admin'])->assertForbidden();
        $this->patchJson("/api/admin/members/{$founder->id}", ['name' => 'Autre'])->assertForbidden();
        $this->postJson("/api/admin/members/{$founder->id}/temporary-password", ['password' => 'Provisoire2026'])->assertForbidden();
        // Sending his access again is fine: it only reaches his own mailbox.
        $founder->forceFill(['must_change_password' => true])->save();
        $this->postJson("/api/admin/members/{$founder->id}/invitation")->assertOk()->assertJsonPath('sent', 'access');
        $this->deleteJson("/api/admin/members/{$founder->id}")->assertForbidden();
        $this->assertSame('fondateur', $founder->fresh()->role);
    }

    public function test_the_founder_address_becomes_the_founder_with_no_known_password(): void
    {
        Mail::fake();
        config(['auth.founder_email_sha256' => hash('sha256', 'rene@ex.test')]);
        $this->as('superadmin');

        $this->postJson('/api/admin/members', ['name' => 'René', 'email' => 'Rene@Ex.test', 'role' => 'admin', 'password' => 'Provisoire2026'])
            ->assertCreated()
            ->assertJsonPath('founder', true)
            ->assertJsonPath('email_sent', true)
            ->assertJsonPath('data.role', 'fondateur');
        $this->assertDatabaseHas('member_invitation_tokens', ['email' => 'Rene@Ex.test']);

        // The superadmin typed a password, but it doesn't open his account.
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/admin/login', ['email' => 'Rene@Ex.test', 'password' => 'Provisoire2026'])->assertStatus(422);
    }

    public function test_a_failed_access_email_says_why(): void
    {
        Mail::shouldReceive('raw')->andThrow(new \RuntimeException("Expected response code 250 but got code \"550\"\n refusé"));
        $this->as('superadmin');

        $this->postJson('/api/admin/members', ['name' => 'Nina', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026'])
            ->assertCreated()
            ->assertJsonPath('email_sent', false)
            ->assertJsonPath('email_error', 'Expected response code 250 but got code "550" refusé');

        $nina = User::where('email', 'nina@ex.test')->first();
        $this->postJson("/api/admin/members/{$nina->id}/invitation")
            ->assertStatus(502)
            ->assertJsonPath('message', 'L\'e-mail d\'accès n\'a pas pu être envoyé : Expected response code 250 but got code "550" refusé');
    }

    public function test_the_founder_can_name_another_founder(): void
    {
        $member = User::factory()->role('admin')->create();
        $this->as('fondateur');

        $this->patchJson("/api/admin/members/{$member->id}", ['role' => 'fondateur'])
            ->assertOk()->assertJsonPath('data.role', 'fondateur');
    }
}
