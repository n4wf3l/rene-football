<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Questionnaire;
use App\Services\QuestionnaireTelegram;
use App\Support\Questionnaires\QuestionnaireTemplates;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Admin of the private questionnaires: create a link + code for someone,
 * follow whether it was opened or sent, and read the answers as a brief.
 */
class AdminQuestionnaireController extends Controller
{
    public function index(): JsonResponse
    {
        $rows = Questionnaire::query()->latest()->get();

        return response()->json([
            'data'      => $rows->map(fn (Questionnaire $q) => $this->present($q))->values(),
            'templates' => collect(QuestionnaireTemplates::all())
                ->map(fn ($t, $key) => ['key' => $key, 'title' => $t['title'], 'intro' => $t['intro'], 'sections' => $t['sections']])
                ->values(),
        ]);
    }

    /** The code is returned once, here, and never again. */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'template'  => ['required', 'string', Rule::in(array_keys(QuestionnaireTemplates::all()))],
            'recipient' => ['required', 'string', 'min:2', 'max:80'],
        ]);

        [$q, $code] = Questionnaire::issue($validated['template'], trim($validated['recipient']), $request->user()?->id);
        app(QuestionnaireTelegram::class)->created($q, $request->user());

        return response()->json(['data' => $this->present($q) + ['code' => $code]], 201);
    }

    /** A lost code: a new one, shown once; the link stays the same. */
    public function resetCode(Questionnaire $questionnaire): JsonResponse
    {
        $code = $questionnaire->resetCode();

        return response()->json(['data' => $this->present($questionnaire) + ['code' => $code]]);
    }

    public function destroy(Questionnaire $questionnaire): JsonResponse
    {
        $questionnaire->delete();

        return response()->json(null, 204);
    }

    private function present(Questionnaire $q): array
    {
        $def = $q->definition();
        $answers = $q->answers ?? [];

        return [
            'id'           => $q->id,
            'template'     => $q->template,
            'title'        => $def['title'] ?? $q->template,
            'recipient'    => $q->recipient,
            'url'          => $q->url(),
            'answered'     => count($answers),
            'opened_at'    => $q->opened_at?->toIso8601String(),
            'submitted_at' => $q->submitted_at?->toIso8601String(),
            'updated_at'   => $q->updated_at?->toIso8601String(),
            'created_at'   => $q->created_at?->toIso8601String(),
            // Sent brief, or the answers so far while it is still being filled.
            'brief'        => $q->brief ?? ($answers && $def ? QuestionnaireTemplates::brief($def, $answers, $q->recipient) : null),
        ];
    }
}
