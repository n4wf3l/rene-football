<?php

namespace Tests\Feature;

use App\Models\Questionnaire;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class QuestionnaireTest extends TestCase
{
    use RefreshDatabase;

    /** @return array{0: Questionnaire, 1: string} */
    private function issue(): array
    {
        $admin = User::factory()->admin()->create();
        $res = $this->actingAs($admin, 'sanctum')
            ->postJson('/api/admin/questionnaires', ['template' => 'accompagnement', 'recipient' => 'René'])
            ->assertCreated();

        $code = $res->json('data.code');
        $this->assertMatchesRegularExpression('/^[2-9A-HJKMNP-Z]{6}$/', $code);
        $this->assertStringContainsString('/q/', $res->json('data.url'));

        $q = Questionnaire::firstOrFail();
        $this->assertNotSame($code, $q->code_hash);
        app('auth')->forgetGuards();

        return [$q, $code];
    }

    public function test_admin_creates_a_link_and_the_code_is_shown_once(): void
    {
        [$q] = $this->issue();
        $admin = User::factory()->admin()->create();

        $list = $this->actingAs($admin, 'sanctum')->getJson('/api/admin/questionnaires')->assertOk();
        $list->assertJsonPath('data.0.recipient', 'René')
            ->assertJsonPath('templates.0.key', 'accompagnement')
            ->assertJsonCount(8, 'templates.0.sections')
            ->assertJsonPath('templates.0.sections.1.questions.0.type', 'matrix')
            ->assertJsonMissingPath('data.0.code')
            ->assertJsonMissingPath('data.0.code_hash');
    }

    public function test_questions_need_the_right_code(): void
    {
        [$q, $code] = $this->issue();

        $this->getJson("/api/questionnaires/{$q->token}")->assertOk()
            ->assertJsonPath('data.recipient', 'René')
            ->assertJsonMissingPath('data.sections');

        $this->postJson("/api/questionnaires/{$q->token}/open", ['code' => 'WRONG1'])
            ->assertUnprocessable()->assertJsonValidationErrors('code');

        // Lower case and spaces are accepted.
        $typed = strtolower(substr($code, 0, 3)).' '.strtolower(substr($code, 3));
        $this->postJson("/api/questionnaires/{$q->token}/open", ['code' => $typed])
            ->assertOk()
            ->assertJsonPath('data.sections.0.id', 'formules');

        $this->assertNotNull($q->fresh()->opened_at);
        $this->getJson('/api/questionnaires/unknown-token')->assertNotFound();
    }

    public function test_the_telegram_channel_follows_the_questionnaire(): void
    {
        Mail::fake();
        config(['services.telegram.bot_token' => 'test-token', 'services.telegram.chat_id' => '-1001234']);
        Http::fake(['api.telegram.org/*' => Http::response(['ok' => true, 'result' => []])]);
        $texts = fn () => collect(Http::recorded())->map(fn ($pair) => $pair[0]['text'])->values();

        [$q, $code] = $this->issue();
        $this->assertCount(1, $texts());
        $this->assertStringContainsString('Questionnaire créé', $texts()[0]);
        $this->assertStringContainsString('Pour René', $texts()[0]);
        $this->assertStringNotContainsString($code, $texts()[0]);

        // Opened: announced the first time only.
        $this->postJson("/api/questionnaires/{$q->token}/open", ['code' => $code])->assertOk();
        $this->postJson("/api/questionnaires/{$q->token}/open", ['code' => $code])->assertOk();
        $this->assertCount(2, $texts());
        $this->assertStringContainsString('René a ouvert', $texts()[1]);

        // Draft saves stay quiet.
        $answers = ['billing_period' => ['month'], 'services' => ['trials' => ['elite']], 'notes' => 'Bouton <WhatsApp>'];
        $this->postJson("/api/questionnaires/{$q->token}/answers", ['code' => $code, 'answers' => $answers])->assertOk();
        $this->assertCount(2, $texts());

        // Sent: a headline, then the answers themselves.
        $this->postJson("/api/questionnaires/{$q->token}/answers", ['code' => $code, 'answers' => $answers, 'submit' => true])->assertOk();
        $sent = $texts()->slice(2)->implode("\n");
        $this->assertStringContainsString('Questionnaire envoyé', $sent);
        $this->assertStringContainsString('<b>LES FORMULES</b>', $sent);
        $this->assertStringContainsString('• Chaque mois', $sent);
        $this->assertStringContainsString('• Elite : Organisation d\'essais en club', $sent);
        $this->assertStringContainsString('Bouton &lt;WhatsApp&gt;', $sent);
        $this->assertStringNotContainsString($code, $sent);
        Http::assertSent(fn (Request $r) => mb_strlen($r['text']) <= 4096);

        // Sending again says so.
        $this->postJson("/api/questionnaires/{$q->token}/answers", ['code' => $code, 'answers' => $answers, 'submit' => true])->assertOk();
        $this->assertTrue($texts()->contains(fn ($t) => str_contains($t, 'Questionnaire renvoyé')));
    }

    public function test_answers_are_cleaned_saved_and_sent_as_a_brief(): void
    {
        Mail::fake();
        [$q, $code] = $this->issue();

        $answers = [
            'billing_period' => ['month', 'hacked'],
            'price_display'  => 'public',
            'pricing'        => ['standard' => '90 € par mois', 'evil' => 'x'],
            'services'       => ['kickoff' => ['standard', 'premium', 'gold'], 'trials' => ['elite']],
            'priorities'     => ['payment', 'family', 'admin', 'site'],
            'notes'          => 'Ajouter un bouton WhatsApp',
            'unknown'        => ['x'],
        ];

        // Draft save: no brief yet.
        $this->postJson("/api/questionnaires/{$q->token}/answers", ['code' => $code, 'answers' => $answers])
            ->assertOk()->assertJsonPath('data.submitted_at', null);
        $saved = $q->fresh();
        $this->assertSame(['month'], $saved->answers['billing_period']);
        $this->assertSame(['standard' => '90 € par mois'], $saved->answers['pricing']);
        $this->assertSame(['standard', 'premium'], $saved->answers['services']['kickoff']);
        $this->assertCount(3, $saved->answers['priorities']);
        $this->assertArrayNotHasKey('unknown', $saved->answers);
        $this->assertNull($saved->brief);

        // Sending: the brief is written.
        $this->postJson("/api/questionnaires/{$q->token}/answers", ['code' => $code, 'answers' => $answers, 'submit' => true])
            ->assertOk();
        $sent = $q->fresh();
        $this->assertNotNull($sent->submitted_at);
        $this->assertStringContainsString('## Les formules', $sent->brief);
        $this->assertStringContainsString('- Chaque mois', $sent->brief);
        $this->assertStringContainsString('- Standard : Entretien de départ avec le joueur et sa famille', $sent->brief);
        $this->assertStringContainsString('- Elite : Organisation d\'essais en club', $sent->brief);
        $this->assertStringContainsString('Ajouter un bouton WhatsApp', $sent->brief);

        // Wrong code cannot write.
        $this->postJson("/api/questionnaires/{$q->token}/answers", ['code' => 'ZZZZZZ', 'answers' => []])
            ->assertUnprocessable();
    }

    public function test_a_new_code_replaces_the_old_one(): void
    {
        [$q, $old] = $this->issue();
        $admin = User::factory()->admin()->create();

        $new = $this->actingAs($admin, 'sanctum')
            ->postJson("/api/admin/questionnaires/{$q->id}/code")
            ->assertOk()->json('data.code');
        app('auth')->forgetGuards();

        $this->assertNotSame($old, $new);
        $this->postJson("/api/questionnaires/{$q->token}/open", ['code' => $old])->assertUnprocessable();
        $this->postJson("/api/questionnaires/{$q->token}/open", ['code' => $new])->assertOk();
    }

    public function test_admin_routes_need_an_admin(): void
    {
        $this->getJson('/api/admin/questionnaires')->assertUnauthorized();
        $this->postJson('/api/admin/questionnaires', ['template' => 'accompagnement', 'recipient' => 'X'])->assertUnauthorized();
    }
}
