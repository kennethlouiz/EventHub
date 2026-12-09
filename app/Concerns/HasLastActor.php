<?php

namespace App\Concerns;

use Illuminate\Database\Eloquent\Relations\MorphTo;

/**
 * Add writable actor-snapshot fields and their compact client payload to a model.
 * This trait does not stamp automatically; OrganizationContext::stamp() or callers
 * must supply the actor. The saved name survives an unavailable actor relationship.
 */
trait HasLastActor
{
    public function initializeHasLastActor(): void
    {
        $this->mergeFillable([
            'last_actor_type',
            'last_actor_id',
            'last_actor_name',
            'last_acted_at',
        ]);

        $this->mergeCasts([
            'last_acted_at' => 'datetime',
        ]);
    }

    public function lastActor(): MorphTo
    {
        return $this->morphTo();
    }

    /**
     * @return array{name: string|null, acted_at: string|null}
     */
    public function lastActorPayload(): array
    {
        return [
            'name' => $this->last_actor_name,
            'acted_at' => $this->last_acted_at?->toIso8601String(),
        ];
    }
}
