<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Questionnaire;
use App\Services\TelegramNotifier;
use App\Support\Questionnaires\QuestionnaireTemplates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Public side of the private questionnaires (/q/{token}): the questions are
 * only sent once the code is right. Answers are saved as the person ticks,
 * and sending turns them into a brief for the admin.
 */
class QuestionnaireController extends Controller
{
    /** Just enough to draw the code screen. */
    public function show(string $token): JsonResponse
    {
        $q = $this->find($token);

        return response()->json(['data' => [
            'title'     => $q->definition()['title'],
            'recipient' => $q->recipient,
        ]]);
    }

    public function open(Request $request, string $token): JsonResponse
    {
        $q = $this->unlock($request, $token);
        if (! $q->opened_at) {
            $q->forceFill(['opened_at' => now()])->save();
        }
        $def = $q->definition();

        return response()->json(['data' => [
            'title'        => $def['title'],
            'intro'        => $def['intro'],
            'recipient'    => $q->recipient,
            'sections'     => $def['sections'],
            'answers'      => (object) ($q->answers ?? []),
            'submitted_at' => $q->submitted_at?->toIso8601String(),
        ]]);
    }

    public function save(Request $request, string $token): JsonResponse
    {
        $request->validate([
            'answers' => ['present', 'array'],
            'submit'  => ['sometimes', 'boolean'],
        ]);
        $q = $this->unlock($request, $token);
        $def = $q->definition();

        $answers = QuestionnaireTemplates::sanitize($def, $request->input('answers', []));
        $q->answers = $answers;

        // Once sent, later changes keep the brief up to date; sending again
        // also emails it again.
        $submitting = $request->boolean('submit');
        if ($submitting || $q->submitted_at) {
            $q->brief = QuestionnaireTemplates::brief($def, $answers, $q->recipient);
        }
        if ($submitting) {
            $q->submitted_at = now();
        }
        $q->save();

        if ($submitting) {
            $this->notify($q);
        }

        return response()->json(['data' => [
            'saved_at'     => $q->updated_at->toIso8601String(),
            'submitted_at' => $q->submitted_at?->toIso8601String(),
        ]]);
    }

    private function find(string $token): Questionnaire
    {
        $q = Questionnaire::where('token', $token)->first();
        abort_if(! $q || ! $q->definition(), 404);
        return $q;
    }

    private function unlock(Request $request, string $token): Questionnaire
    {
        $q = $this->find($token);
        if (! $q->checkCode($request->input('code'))) {
            throw ValidationException::withMessages(['code' => 'Code incorrect.']);
        }
        return $q;
    }

    /** The brief by email; a short ping on Telegram. Never fails the request. */
    private function notify(Questionnaire $q): void
    {
        $admin = rtrim((string) config('app.url'), '/').'/admin/questionnaires';

        try {
            $to = config('mail.contact_recipient', env('CONTACT_RECIPIENT', 'contact@renefootball.com'));
            Mail::raw($q->brief."\n---\nÀ retrouver dans le back-office : {$admin}\n", function ($message) use ($to, $q) {
                $message->to($to)->subject('[Rene Football] Questionnaire envoyé - '.$q->definition()['title'].' ('.$q->recipient.')');
            });
        } catch (Throwable $e) {
            Log::warning('Questionnaire mail failed', ['id' => $q->id, 'error' => $e->getMessage()]);
        }

        app(TelegramNotifier::class)->sendAfterResponse(
            '<b>Questionnaire envoyé</b>'."\n"
            .e($q->definition()['title']).' · '.e($q->recipient)."\n"
            .'<a href="'.e($admin).'">Lire les réponses</a>',
            ['questionnaire' => $q->id],
        );
    }
}
