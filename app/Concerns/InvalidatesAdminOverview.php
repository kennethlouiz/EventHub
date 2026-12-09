<?php

namespace App\Concerns;

use App\Events\AdminOverviewUpdated;

/** Model writes invalidate admin pages; bulk writes must notify explicitly or recover through polling. */
trait InvalidatesAdminOverview
{
    public static function bootInvalidatesAdminOverview(): void
    {
        static::created(static function (): void {
            AdminOverviewUpdated::dispatch();
        });

        static::updated(static function (self $model): void {
            if ($model->wasChanged($model->adminOverviewAttributes())) {
                AdminOverviewUpdated::dispatch();
            }
        });

        static::deleted(static function (): void {
            AdminOverviewUpdated::dispatch();
        });
    }

    /**
     * Ignore authentication and audit-only writes that do not change the admin tables.
     *
     * @return list<string>
     */
    protected function adminOverviewAttributes(): array
    {
        return array_values(array_diff($this->getFillable(), [
            'password', 'remember_token', 'two_factor_secret', 'two_factor_recovery_codes',
            'two_factor_confirmed_at', 'last_actor_type', 'last_actor_id', 'last_actor_name', 'last_acted_at',
        ]));
    }
}
