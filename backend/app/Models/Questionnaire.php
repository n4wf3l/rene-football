<?php

namespace App\Models;

use App\Support\Questionnaires\QuestionnaireTemplates;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** A private questionnaire reached through /q/{token} and a code. */
class Questionnaire extends Model
{
    protected $fillable = [
        'token',
        'code_hash',
        'template',
        'recipient',
        'answers',
        'brief',
        'opened_at',
        'submitted_at',
        'created_by',
    ];

    protected $hidden = ['code_hash'];

    protected function casts(): array
    {
        return [
            'answers'      => 'array',
            'opened_at'    => 'datetime',
            'submitted_at' => 'datetime',
        ];
    }

    /**
     * Creates a questionnaire and returns it with its code in clear, which
     * is shown once to the admin and never stored.
     *
     * @return array{0: self, 1: string}
     */
    public static function issue(string $template, string $recipient, ?int $by): array
    {
        $code = self::newCode();

        $q = static::create([
            'token'      => Str::random(40),
            'code_hash'  => Hash::make($code),
            'template'   => $template,
            'recipient'  => $recipient,
            'created_by' => $by,
        ]);

        return [$q, $code];
    }

    /** Replaces the code (the old one stops working); returns the new one. */
    public function resetCode(): string
    {
        $code = self::newCode();
        $this->forceFill(['code_hash' => Hash::make($code)])->save();
        return $code;
    }

    private static function newCode(): string
    {
        // No 0/O/1/I/L: easy to read out and type.
        $alphabet = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
        $code = '';
        for ($i = 0; $i < 6; $i++) {
            $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }
        return $code;
    }

    public function checkCode(?string $code): bool
    {
        $normalized = strtoupper(preg_replace('/[\s-]+/', '', (string) $code));
        return $normalized !== '' && Hash::check($normalized, $this->code_hash);
    }

    public function definition(): ?array
    {
        return QuestionnaireTemplates::get($this->template);
    }

    public function url(): string
    {
        return rtrim((string) config('app.url'), '/').'/q/'.$this->token;
    }
}
