<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A sign-up request for a support plan, sent from /accompagnement.
 * Reviewed in the admin: new -> reviewing -> accepted / declined.
 */
class SupportApplication extends Model
{
    public const STATUSES = ['new', 'reviewing', 'accepted', 'declined'];

    protected $fillable = [
        'support_plan_id',
        'plan_name',
        'submitter_type',
        'guardian_relation',
        'player_first_name',
        'player_last_name',
        'date_of_birth',
        'nationality',
        'club',
        'position',
        'video_url',
        'message',
        'contact_name',
        'email',
        'phone',
        'locale',
        'status',
        'admin_note',
        'consent_at',
        'guardian_consent_at',
        'terms_accepted_at',
        'ip',
        'user_agent',
    ];

    protected $hidden = ['ip', 'user_agent'];

    protected function casts(): array
    {
        return [
            'date_of_birth'       => 'date:Y-m-d',
            'consent_at'          => 'datetime',
            'guardian_consent_at' => 'datetime',
            'terms_accepted_at'   => 'datetime',
        ];
    }

    public function plan(): BelongsTo
    {
        return $this->belongsTo(SupportPlan::class, 'support_plan_id');
    }

    public function playerName(): string
    {
        return trim($this->player_first_name.' '.$this->player_last_name);
    }

    public function age(): ?int
    {
        return $this->date_of_birth?->age;
    }
}
