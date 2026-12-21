<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SupportApplication;
use App\Models\SupportPlan;
use App\Services\TelegramNotifier;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Public side of the paid support ("accompagnement"): the active plans for
 * /accompagnement, and the sign-up form. A request is only a request: the
 * agency reviews it in the admin before anything is invoiced.
 */
class SupportController extends Controller
{
    public function plans(): JsonResponse
    {
        $plans = SupportPlan::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (SupportPlan $p) => $p->toPublicArray())
            ->values();

        return response()->json(['data' => $plans]);
    }

    public function apply(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plan'              => ['required', 'string', Rule::exists('support_plans', 'slug')->where('is_active', true)],
            'submitter_type'    => ['required', Rule::in(['self', 'guardian'])],
            'guardian_relation' => ['required_if:submitter_type,guardian', 'nullable', Rule::in(['parent', 'tutor', 'other'])],
            'player_first_name' => ['required', 'string', 'min:2', 'max:80'],
            'player_last_name'  => ['required', 'string', 'min:2', 'max:80'],
            'date_of_birth'     => ['required', 'date', 'before:today', 'after:'.now()->subYears(40)->toDateString()],
            'nationality'       => ['nullable', 'string', 'max:80'],
            'club'              => ['nullable', 'string', 'max:120'],
            'position'          => ['nullable', 'string', 'max:80'],
            'video_url'         => ['nullable', 'url:http,https', 'max:500'],
            'message'           => ['nullable', 'string', 'max:3000'],
            'contact_name'      => ['required', 'string', 'min:2', 'max:120'],
            'email'             => ['required', 'email:rfc', 'max:160'],
            'phone'             => ['required', 'string', 'min:6', 'max:40'],
            'locale'            => ['nullable', 'string', 'max:5'],
            'consent'           => ['required', 'accepted'],
            'terms'             => ['required', 'accepted'],
            'guardian_consent'  => ['accepted_if:submitter_type,guardian'],
        ]);

        // A minor cannot sign up alone: a parent or tutor fills in the form.
        $age = Carbon::parse($validated['date_of_birth'])->age;
        if ($age < 18 && $validated['submitter_type'] !== 'guardian') {
            throw ValidationException::withMessages([
                'submitter_type' => 'Pour un joueur mineur, la demande doit être faite par un parent ou un tuteur.',
            ]);
        }

        $plan = SupportPlan::query()->where('slug', $validated['plan'])->firstOrFail();
        $isGuardian = $validated['submitter_type'] === 'guardian';

        $application = SupportApplication::create([
            'support_plan_id'     => $plan->id,
            'plan_name'           => $plan->name,
            'submitter_type'      => $validated['submitter_type'],
            'guardian_relation'   => $isGuardian ? ($validated['guardian_relation'] ?? null) : null,
            'player_first_name'   => trim($validated['player_first_name']),
            'player_last_name'    => trim($validated['player_last_name']),
            'date_of_birth'       => $validated['date_of_birth'],
            'nationality'         => $validated['nationality'] ?? null,
            'club'                => $validated['club'] ?? null,
            'position'            => $validated['position'] ?? null,
            'video_url'           => $validated['video_url'] ?? null,
            'message'             => $validated['message'] ?? null,
            'contact_name'        => trim($validated['contact_name']),
            'email'               => strtolower(trim($validated['email'])),
            'phone'               => trim($validated['phone']),
            'locale'              => $validated['locale'] ?? null,
            'status'              => 'new',
            'consent_at'          => now(),
            'guardian_consent_at' => $isGuardian ? now() : null,
            'terms_accepted_at'   => now(),
            'ip'                  => $request->ip(),
            'user_agent'          => substr((string) $request->userAgent(), 0, 255),
        ]);

        $this->notify($application, $age);

        return response()->json(['data' => ['id' => $application->id]], 201);
    }

    /** Email with the details; Telegram with no personal data. Never fails the request. */
    private function notify(SupportApplication $a, int $age): void
    {
        $adminUrl = rtrim((string) config('app.url'), '/').'/admin/accompagnement';

        try {
            $to = config('mail.contact_recipient', env('CONTACT_RECIPIENT', 'contact@renefootball.com'));
            $lines = [
                "Nouvelle demande d'accompagnement (#{$a->id})",
                '',
                "Formule : {$a->plan_name}",
                "Joueur : {$a->playerName()} ({$age} ans, né le {$a->date_of_birth?->format('d/m/Y')})",
                'Club : '.($a->club ?: '-'),
                'Poste : '.($a->position ?: '-'),
                'Vidéo : '.($a->video_url ?: '-'),
                '',
                'Demande faite par : '.$a->contact_name.($a->submitter_type === 'guardian' ? ' (parent / tuteur)' : ' (le joueur)'),
                "Email : {$a->email}",
                'Téléphone : '.($a->phone ?: '-'),
                'Conditions générales d\'accompagnement acceptées le '.$a->terms_accepted_at?->format('d/m/Y à H:i'),
            ];
            if ($a->message) {
                $lines[] = '';
                $lines[] = 'Message :';
                $lines[] = $a->message;
            }
            $lines[] = '';
            $lines[] = "À traiter dans le back-office : {$adminUrl}";

            Mail::raw(implode("\n", $lines), function ($message) use ($to, $a) {
                $message->to($to)
                    ->subject('[Rene Football] Demande d\'accompagnement - '.$a->plan_name)
                    ->replyTo($a->email, $a->contact_name);
            });
        } catch (Throwable $e) {
            Log::warning('Support application mail failed', ['id' => $a->id, 'error' => $e->getMessage()]);
        }

        app(TelegramNotifier::class)->sendAfterResponse(
            '<b>Nouvelle demande d\'accompagnement</b>'."\n"
            .'Formule '.e((string) $a->plan_name).' · joueur de '.$age.' ans'."\n"
            .'<a href="'.e($adminUrl).'">Ouvrir dans le back-office</a>',
            ['support_application' => $a->id],
            TelegramNotifier::FOUNDER,
        );
    }
}
