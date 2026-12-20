<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\SupportApplication;
use App\Models\SupportPlan;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * Admin side of the paid support: the sign-up requests (inbox with a simple
 * workflow) and the three formulas shown on /accompagnement.
 */
class AdminSupportController extends Controller
{
    /* ----------------------------- Requests ----------------------------- */

    public function applications(Request $request): JsonResponse
    {
        $q = SupportApplication::query()->latest();

        if ($status = $request->query('status')) {
            $q->where('status', $status);
        }
        if ($search = trim((string) $request->query('search'))) {
            $q->where(function ($qq) use ($search) {
                $qq->where('player_first_name', 'like', "%{$search}%")
                    ->orWhere('player_last_name', 'like', "%{$search}%")
                    ->orWhere('contact_name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('club', 'like', "%{$search}%");
            });
        }

        $rows = $q->limit(500)->get();

        $counts = SupportApplication::query()
            ->selectRaw('status, count(*) as c')
            ->groupBy('status')
            ->pluck('c', 'status')
            ->toArray();

        return response()->json([
            'data' => $rows->map(fn (SupportApplication $a) => $this->present($a))->values(),
            'meta' => [
                'counts' => array_merge(array_fill_keys(SupportApplication::STATUSES, 0), $counts),
            ],
        ]);
    }

    public function updateApplication(Request $request, SupportApplication $application): JsonResponse
    {
        $validated = $request->validate([
            'status'     => ['sometimes', Rule::in(SupportApplication::STATUSES)],
            'admin_note' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);
        $application->update($validated);

        return response()->json(['data' => $this->present($application->fresh())]);
    }

    public function destroyApplication(SupportApplication $application): JsonResponse
    {
        $application->delete();

        return response()->json(null, 204);
    }

    /* ------------------------------ Plans ------------------------------- */

    public function plans(): JsonResponse
    {
        $plans = SupportPlan::query()->orderBy('sort_order')->orderBy('id')->get();

        return response()->json(['data' => $plans->map(fn (SupportPlan $p) => $this->presentPlan($p))->values()]);
    }

    /** Saves the three formulas at once (the editor shows them side by side). */
    public function updatePlans(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'plans'                    => ['required', 'array', 'min:1', 'max:10'],
            'plans.*.id'               => ['required', 'integer', 'exists:support_plans,id'],
            'plans.*.name'             => ['required', 'string', 'min:2', 'max:80'],
            'plans.*.tagline'          => ['nullable', 'string', 'max:160'],
            'plans.*.description'      => ['nullable', 'string', 'max:2000'],
            'plans.*.price_amount'     => ['nullable', 'numeric', 'min:0', 'max:999999'],
            'plans.*.price_period'     => ['required', Rule::in(SupportPlan::PERIODS)],
            'plans.*.price_on_request' => ['boolean'],
            'plans.*.features'         => ['nullable', 'array', 'max:30'],
            'plans.*.features.*'       => ['nullable', 'string', 'max:200'],
            'plans.*.is_highlighted'   => ['boolean'],
            'plans.*.is_active'        => ['boolean'],
        ]);

        foreach ($validated['plans'] as $i => $row) {
            $features = array_values(array_filter(
                array_map(fn ($f) => trim((string) $f), $row['features'] ?? []),
                fn ($f) => $f !== '',
            ));
            SupportPlan::query()->whereKey($row['id'])->update([
                'name'             => trim($row['name']),
                'tagline'          => $row['tagline'] ?? null,
                'description'      => $row['description'] ?? null,
                'price_amount'     => $row['price_amount'] ?? null,
                'price_period'     => $row['price_period'],
                'price_on_request' => (bool) ($row['price_on_request'] ?? false),
                'features'         => json_encode($features, JSON_UNESCAPED_UNICODE),
                'is_highlighted'   => (bool) ($row['is_highlighted'] ?? false),
                'is_active'        => (bool) ($row['is_active'] ?? false),
                'sort_order'       => $i + 1,
                'updated_at'       => now(),
            ]);
        }

        return $this->plans();
    }

    /* ---------------------------- Presenters ---------------------------- */

    private function present(SupportApplication $a): array
    {
        return [
            'id'                => $a->id,
            'plan_slug'         => $a->plan?->slug,
            'plan_name'         => $a->plan_name,
            'submitter_type'    => $a->submitter_type,
            'guardian_relation' => $a->guardian_relation,
            'player_first_name' => $a->player_first_name,
            'player_last_name'  => $a->player_last_name,
            'date_of_birth'     => $a->date_of_birth?->toDateString(),
            'age'               => $a->age(),
            'nationality'       => $a->nationality,
            'club'              => $a->club,
            'position'          => $a->position,
            'video_url'         => $a->video_url,
            'message'           => $a->message,
            'contact_name'      => $a->contact_name,
            'email'             => $a->email,
            'phone'             => $a->phone,
            'locale'            => $a->locale,
            'status'            => $a->status,
            'admin_note'        => $a->admin_note,
            'consent_at'        => $a->consent_at?->toIso8601String(),
            'terms_accepted_at' => $a->terms_accepted_at?->toIso8601String(),
            'created_at'        => $a->created_at?->toIso8601String(),
        ];
    }

    private function presentPlan(SupportPlan $p): array
    {
        return [
            'id'               => $p->id,
            'slug'             => $p->slug,
            'name'             => $p->name,
            'tagline'          => $p->tagline,
            'description'      => $p->description,
            'price_amount'     => $p->price_amount,
            'price_period'     => $p->price_period,
            'price_on_request' => $p->price_on_request,
            'features'         => $p->features ?? [],
            'is_highlighted'   => $p->is_highlighted,
            'is_active'        => $p->is_active,
            'applications'     => $p->applications()->count(),
        ];
    }
}
