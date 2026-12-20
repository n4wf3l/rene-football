<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

/**
 * A member created with a temporary password must replace it at the first
 * login; until then the back-office only lets them change it or log out.
 */
class TemporaryPasswordTest extends TestCase
{
    use RefreshDatabase;

    private function login(string $email, string $password): string
    {
        return $this->postJson('/api/admin/login', compact('email', 'password'))->assertOk()->json('token');
    }

    public function test_a_member_with_a_temporary_password_must_change_it_before_anything_else(): void
    {
        Mail::fake();
        Sanctum::actingAs(User::factory()->admin()->role('superadmin')->create());

        $this->postJson('/api/admin/members', [
            'name' => 'Nina Scout', 'email' => 'nina@ex.test', 'role' => 'scout', 'password' => 'Provisoire2026',
        ])->assertCreated()
            ->assertJsonPath('data.must_change_password', true)
            ->assertJsonPath('data.invitation_pending', false)
            ->assertJsonPath('invitation_sent', null);
        Mail::assertNothingOutgoing();

        $this->app['auth']->forgetGuards();
        $token = $this->login('nina@ex.test', 'Provisoire2026');
        $auth = ['Authorization' => "Bearer $token"];

        $this->getJson('/api/admin/me', $auth)->assertOk()->assertJsonPath('must_change_password', true);
        $this->getJson('/api/admin/players', $auth)->assertForbidden()->assertJsonPath('code', 'password_change_required');

        // Wrong current password, or the same one again: refused.
        $this->postJson('/api/admin/password', ['current_password' => 'nope', 'password' => 'MonVrai2026x', 'password_confirmation' => 'MonVrai2026x'], $auth)
            ->assertStatus(422)->assertJsonValidationErrors('current_password');
        $this->postJson('/api/admin/password', ['current_password' => 'Provisoire2026', 'password' => 'Provisoire2026', 'password_confirmation' => 'Provisoire2026'], $auth)
            ->assertStatus(422)->assertJsonValidationErrors('password');

        $this->postJson('/api/admin/password', ['current_password' => 'Provisoire2026', 'password' => 'MonVrai2026x', 'password_confirmation' => 'MonVrai2026x'], $auth)
            ->assertOk()->assertJsonPath('user.must_change_password', false);

        $this->getJson('/api/admin/players', $auth)->assertOk();
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/admin/login', ['email' => 'nina@ex.test', 'password' => 'Provisoire2026'])->assertStatus(422);
        $this->login('nina@ex.test', 'MonVrai2026x');
    }

    public function test_the_temporary_password_follows_the_password_rule(): void
    {
        Sanctum::actingAs(User::factory()->admin()->role('superadmin')->create());

        $this->postJson('/api/admin/members', ['name' => 'X', 'email' => 'x@ex.test', 'role' => 'scout', 'password' => 'court1'])
            ->assertStatus(422)->assertJsonValidationErrors('password');
        $this->assertDatabaseMissing('users', ['email' => 'x@ex.test']);
    }

    public function test_superadmin_can_hand_out_a_new_temporary_password(): void
    {
        $member = User::factory()->admin()->role('analyst')->create(['email' => 'ana@ex.test']);
        $member->createToken('admin-spa');
        $boss = User::factory()->admin()->role('superadmin')->create();
        Sanctum::actingAs($boss);

        $this->postJson("/api/admin/members/{$member->id}/temporary-password", ['password' => 'Nouveau2026ab'])
            ->assertOk()->assertJsonPath('data.must_change_password', true);
        $this->assertSame(0, $member->tokens()->count());

        // Not on their own account, and not for non-superadmins.
        $this->postJson("/api/admin/members/{$boss->id}/temporary-password", ['password' => 'Nouveau2026ab'])->assertStatus(422);
        Sanctum::actingAs(User::factory()->admin()->role('admin')->create());
        $this->postJson("/api/admin/members/{$member->id}/temporary-password", ['password' => 'Nouveau2026ab'])->assertForbidden();
    }
}
