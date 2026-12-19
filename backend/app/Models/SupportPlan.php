<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * A support formula (Standard / Premium / Elite) sold to young players and
 * their families. Only active plans are shown on /accompagnement.
 */
class SupportPlan extends Model
{
    public const PERIODS = ['month', 'season', 'year', 'once'];

    protected $fillable = [
        'slug',
        'name',
        'tagline',
        'description',
        'price_amount',
        'price_period',
        'price_on_request',
        'features',
        'is_highlighted',
        'is_active',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'price_amount'     => 'float',
            'price_on_request' => 'boolean',
            'features'         => 'array',
            'is_highlighted'   => 'boolean',
            'is_active'        => 'boolean',
            'sort_order'       => 'integer',
        ];
    }

    public function applications(): HasMany
    {
        return $this->hasMany(SupportApplication::class);
    }

    /** True when the public page has at least one plan to show. */
    public static function anyActive(): bool
    {
        return static::query()->where('is_active', true)->exists();
    }

    /** Public shape: no internal fields. */
    public function toPublicArray(): array
    {
        return [
            'slug'             => $this->slug,
            'name'             => $this->name,
            'tagline'          => $this->tagline,
            'description'      => $this->description,
            'price_amount'     => $this->price_on_request ? null : $this->price_amount,
            'price_period'     => $this->price_period,
            'price_on_request' => $this->price_on_request || $this->price_amount === null,
            'features'         => array_values(array_filter($this->features ?? [], fn ($f) => is_string($f) && trim($f) !== '')),
            'is_highlighted'   => $this->is_highlighted,
        ];
    }
}
