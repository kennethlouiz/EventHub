<?php

namespace App\Providers;

use App\Support\AcademicCatalog;
use App\Support\OrganizationContext;
use App\Support\RenderApplicationError;
use Carbon\CarbonImmutable;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Bind workspace/catalog state to the request or container scope.
     *
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->scoped(OrganizationContext::class);
        $this->app->scoped(AcademicCatalog::class);
    }

    /**
     * Configure error rendering, DB compatibility and request URL generation.
     *
     * Boot can query/alter the historical sport schema, even outside explicit
     * migration commands. Compatibility failures are currently swallowed. HTTPS
     * and root URL handling reads request/proxy data and app.url; trust boundaries
     * are described in docs/authorization.md, not guaranteed by these heuristics.
     *
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Inertia::handleExceptionsUsing(app(RenderApplicationError::class));
        $this->configureDefaults();
        Schema::defaultStringLength(191);

        try {
            if (Schema::hasTable('sport_events') && ! Schema::hasColumn('sport_events', 'has_third_place_match')) {
                Schema::table('sport_events', function (Blueprint $table) {
                    $table->boolean('has_third_place_match')->default(false);
                });
            }
        } catch (\Throwable $e) {
            // This compatibility probe currently suppresses failures during application boot.
        }

        if (! $this->app->runningInConsole()) {
            try {
                $isHttps = request()->server('HTTP_X_FORWARDED_PROTO') === 'https'
                    || request()->header('x-forwarded-proto') === 'https'
                    || request()->header('x-forwarded-ssl') === 'on'
                    || request()->server('HTTPS') === 'on'
                    || request()->secure()
                    || str_starts_with((string) config('app.url'), 'https://')
                    || str_contains((string) request()->getHost(), 'ngrok');

                if ($isHttps) {
                    URL::forceScheme('https');
                }

                $rootUrl = request()->root();
                if ($rootUrl && ! str_contains($rootUrl, 'localhost') && ! str_contains($rootUrl, '127.0.0.1')) {
                    if ($isHttps && str_starts_with($rootUrl, 'http://')) {
                        $rootUrl = 'https://'.substr($rootUrl, 7);
                    }
                    URL::forceRootUrl($rootUrl);
                } elseif (config('app.url') && ! str_contains((string) config('app.url'), 'localhost')) {
                    $appUrl = (string) config('app.url');
                    if ($isHttps && str_starts_with($appUrl, 'http://')) {
                        $appUrl = 'https://'.substr($appUrl, 7);
                    }
                    URL::forceRootUrl($appUrl);
                }
            } catch (\Throwable $e) {
                // Fallback if request is not available during boot
            }
        }
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(function (): Password {
            if (app()->runningUnitTests()) {
                return Password::min(8);
            }

            $rule = Password::min(8)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols();

            return app()->isProduction() ? $rule->uncompromised() : $rule;
        });
    }
}
