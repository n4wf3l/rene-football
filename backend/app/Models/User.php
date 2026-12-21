<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /** Back-office roles; labels are the French names shown in the admin. */
    /** Rule for any password chosen in the back-office (reset, temporary, change). */
    public static function passwordRule(): \Illuminate\Validation\Rules\Password
    {
        return \Illuminate\Validation\Rules\Password::min(10)->letters()->numbers();
    }

    /**
     * fondateur  — everything, and the only one to read the contact messages
     *              (confidential) and to manage founder accounts;
     * superadmin — everything but the messages, + members;
     * admin / scout / analyst — see permissions().
     */
    public const ROLES = [
        'fondateur'  => 'Fondateur',
        'superadmin' => 'Superadmin',
        'admin'      => 'Admin',
        'scout'      => 'Scout',
        'analyst'    => 'Data analyste',
    ];

    protected $fillable = [
        'name',
        'email',
        'password',
        'must_change_password',
        'is_admin',
        'role',
        'is_head_of_scouting',
        'scouting_scope',
    ];

    protected $hidden = [
        'password',
        'remember_token',
        'telegram_invite_link',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at'     => 'datetime',
            'password'              => 'hashed',
            'is_admin'              => 'boolean',
            'must_change_password'  => 'boolean',
            'password_changed_at'   => 'datetime',
            'telegram_invited_at'   => 'datetime',
            'telegram_joined_at'    => 'datetime',
            'telegram_left_at'      => 'datetime',
            'is_head_of_scouting'   => 'boolean',
            'scouting_scope'        => 'array',
        ];
    }

    public function isFounder(): bool
    {
        return $this->role === 'fondateur';
    }

    /** Superadmin rights (members…): the founder has them too. */
    public function isSuperadmin(): bool
    {
        return in_array($this->role, ['fondateur', 'superadmin'], true);
    }

    /** Scouting cockpit (reports, missions, shortlists…). */
    public function canScout(): bool
    {
        return in_array($this->role, ['fondateur', 'superadmin', 'scout'], true);
    }

    /** Data analyse (metrics, percentiles, benchmarks). */
    public function canAnalyse(): bool
    {
        return in_array($this->role, ['fondateur', 'superadmin', 'analyst'], true);
    }

    /** Contact messages: confidential, the founder only. */
    public function canReadMessages(): bool
    {
        return $this->isFounder();
    }

    /** What the admin SPA may show this member. */
    public function permissions(): array
    {
        return [
            'scouting' => $this->canScout(),
            'analysis' => $this->canAnalyse(),
            'members'  => $this->isSuperadmin(),
            'messages' => $this->canReadMessages(),
        ];
    }
}
