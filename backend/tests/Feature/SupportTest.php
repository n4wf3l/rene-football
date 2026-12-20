<?php

namespace Tests\Feature;

use App\Models\SupportApplication;
use App\Models\SupportPlan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class SupportTest extends TestCase
{
    use RefreshDatabase;

    /** Only this plan is live (the validated three are live by default). */
    private function activate(string $slug, array $extra = []): SupportPlan
    {
        SupportPlan::query()->update(['is_active' => false]);
        $plan = SupportPlan::where('slug', $slug)->firstOrFail();
        $plan->update(['is_active' => true] + $extra);
        return $plan;
    }

    private function adultPayload(array $override = []): array
    {
        return array_merge([
            'plan'              => 'premium',
            'submitter_type'    => 'self',
            'player_first_name' => 'Karim',
            'player_last_name'  => 'Touré',
            'date_of_birth'     => now()->subYears(19)->toDateString(),
            'club'              => 'FC Differdange 03',
            'position'          => 'Milieu',
            'contact_name'      => 'Karim Touré',
            'email'             => 'Karim@example.com',
            'phone'             => '+352 621 000 000',
            'consent'           => true,
            'terms'             => true,
        ], $override);
    }

    public function test_the_three_validated_plans_are_live(): void
    {
        $res = $this->getJson('/api/support/plans')->assertOk();
        $this->assertSame(['Essentiel', 'Performance', 'Élite'], array_column($res->json('data'), 'name'));
        $this->assertSame([200, 300, 400], array_map('intval', array_column($res->json('data'), 'price_amount')));
        $res->assertJsonPath('data.1.is_highlighted', true)
            ->assertJsonPath('data.2.features.0', 'Tous les services de la formule Performance');
        $this->get('/accompagnement')->assertOk();
    }

    public function test_the_page_stays_closed_when_no_plan_is_live(): void
    {
        SupportPlan::query()->update(['is_active' => false]);
        $this->assertSame(3, SupportPlan::count());
        $this->getJson('/api/support/plans')->assertOk()->assertExactJson(['data' => []]);
        $this->getJson('/api/settings')->assertOk()->assertJsonPath('data.features.support', false);
        $this->get('/accompagnement')->assertNotFound();
    }

    public function test_only_active_plans_are_public_without_internal_fields(): void
    {
        $this->activate('elite', ['price_amount' => 250, 'price_period' => 'month', 'features' => ['Suivi hebdomadaire', '  ']]);

        $res = $this->getJson('/api/support/plans')->assertOk();
        $this->assertCount(1, $res->json('data'));
        $res->assertJsonPath('data.0.slug', 'elite')
            ->assertJsonPath('data.0.price_amount', 250)
            ->assertJsonPath('data.0.price_on_request', false)
            ->assertJsonPath('data.0.features', ['Suivi hebdomadaire'])
            ->assertJsonMissingPath('data.0.id')
            ->assertJsonMissingPath('data.0.is_active');

        $this->getJson('/api/settings')->assertJsonPath('data.features.support', true);
        $this->get('/accompagnement')->assertOk();
    }

    public function test_price_on_request_hides_the_amount(): void
    {
        $this->activate('standard', ['price_amount' => 90, 'price_on_request' => true]);

        $this->getJson('/api/support/plans')
            ->assertJsonPath('data.0.price_amount', null)
            ->assertJsonPath('data.0.price_on_request', true);
    }

    public function test_an_adult_can_apply(): void
    {
        Mail::fake();
        $this->activate('premium');

        $this->postJson('/api/support/applications', $this->adultPayload())->assertCreated();

        $a = SupportApplication::firstOrFail();
        $this->assertSame('Performance', $a->plan_name);
        $this->assertSame('new', $a->status);
        $this->assertSame('karim@example.com', $a->email);
        $this->assertNotNull($a->consent_at);
        $this->assertNotNull($a->terms_accepted_at);
        $this->assertNull($a->guardian_consent_at);
    }

    public function test_a_minor_must_be_signed_up_by_a_guardian(): void
    {
        $this->activate('premium');
        $minor = ['date_of_birth' => now()->subYears(15)->toDateString()];

        $this->postJson('/api/support/applications', $this->adultPayload($minor))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('submitter_type');

        $this->postJson('/api/support/applications', $this->adultPayload($minor + [
            'submitter_type'    => 'guardian',
            'guardian_relation' => 'parent',
            'contact_name'      => 'Aminata Touré',
        ]))->assertUnprocessable()->assertJsonValidationErrors('guardian_consent');

        $this->postJson('/api/support/applications', $this->adultPayload($minor + [
            'submitter_type'    => 'guardian',
            'guardian_relation' => 'parent',
            'contact_name'      => 'Aminata Touré',
            'guardian_consent'  => true,
        ]))->assertCreated();

        $this->assertNotNull(SupportApplication::firstOrFail()->guardian_consent_at);
    }

    public function test_the_support_terms_must_be_accepted(): void
    {
        $this->postJson('/api/support/applications', $this->adultPayload(['terms' => false]))
            ->assertUnprocessable()->assertJsonValidationErrors('terms');
        $this->assertSame(0, SupportApplication::count());
    }

    public function test_a_hidden_plan_cannot_be_chosen(): void
    {
        $this->activate('premium');
        $this->postJson('/api/support/applications', $this->adultPayload(['plan' => 'elite']))
            ->assertUnprocessable()
            ->assertJsonValidationErrors('plan');
        $this->assertSame(0, SupportApplication::count());
    }

    public function test_admin_routes_need_an_admin(): void
    {
        $this->getJson('/api/admin/support/applications')->assertUnauthorized();
        $this->getJson('/api/admin/support/plans')->assertUnauthorized();
    }

    public function test_admin_reviews_a_request(): void
    {
        Mail::fake();
        $admin = User::factory()->admin()->create();
        $this->activate('premium');
        $this->postJson('/api/support/applications', $this->adultPayload())->assertCreated();
        $a = SupportApplication::firstOrFail();

        $this->actingAs($admin, 'sanctum')
            ->getJson('/api/admin/support/applications')
            ->assertOk()
            ->assertJsonPath('data.0.player_last_name', 'Touré')
            ->assertJsonPath('data.0.age', 19)
            ->assertJsonPath('meta.counts.new', 1);

        $this->actingAs($admin, 'sanctum')
            ->patchJson("/api/admin/support/applications/{$a->id}", ['status' => 'accepted', 'admin_note' => 'Appel le 20/12'])
            ->assertOk()
            ->assertJsonPath('data.status', 'accepted');

        $this->actingAs($admin, 'sanctum')
            ->deleteJson("/api/admin/support/applications/{$a->id}")
            ->assertNoContent();
        $this->assertSame(0, SupportApplication::count());
    }

    public function test_admin_edits_the_three_plans_at_once(): void
    {
        $admin = User::factory()->admin()->create();
        $plans = $this->actingAs($admin, 'sanctum')->getJson('/api/admin/support/plans')->assertOk()->json('data');
        $this->assertSame(['standard', 'premium', 'elite'], array_column($plans, 'slug'));

        $payload = array_map(fn ($p) => [
            'id'               => $p['id'],
            'name'             => $p['name'],
            'tagline'          => null,
            'description'      => null,
            'price_amount'     => $p['slug'] === 'elite' ? 300 : null,
            'price_period'     => 'season',
            'price_on_request' => false,
            'features'         => ['Bilan vidéo', ''],
            'is_highlighted'   => $p['slug'] === 'elite',
            'is_active'        => $p['slug'] === 'elite',
        ], $plans);

        $this->actingAs($admin, 'sanctum')
            ->putJson('/api/admin/support/plans', ['plans' => $payload])
            ->assertOk()
            ->assertJsonPath('data.2.features', ['Bilan vidéo'])
            ->assertJsonPath('data.2.is_active', true);

        $this->getJson('/api/support/plans')
            ->assertJsonPath('data.0.slug', 'elite')
            ->assertJsonPath('data.0.price_amount', 300);
    }
}
