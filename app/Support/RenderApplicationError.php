<?php

namespace App\Support;

use App\Exceptions\OfficerDutyDenied;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Resources\EventResource;
use Illuminate\Support\Facades\Auth;
use Inertia\ExceptionResponse;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Translate application exceptions into the existing Inertia error experience.
 *
 * Keep status-specific rendering aligned with ordinary JSON/non-Inertia error
 * handling; presentation does not replace reporting or authorization checks.
 */
class RenderApplicationError
{
    public function __invoke(ExceptionResponse $error): Response
    {
        $status = $error->statusCode();
        if ($error->request->expectsJson() || ! in_array($status, [403, 404, 419, 429, 500, 503], true)) {
            return $error->response;
        }

        $denied = $error->exception instanceof OfficerDutyDenied ? $error->exception : null;
        if ($denied?->event !== null) {
            $event = $denied->event;
            $event->load(['organization', 'collaborators', 'sportEvents', 'culturalEvents']);
            $response = $error->usingMiddleware(HandleInertiaRequests::class)->withSharedData()
                ->render('organization/events/restricted', [
                    'event' => new EventResource($event),
                    'duty' => $denied->duty,
                    'duty_label' => OfficerDuties::LABELS[$denied->duty],
                    'message' => $denied->getMessage(),
                ])->toResponse($error->request);
        } else {
            Inertia::flushShared();
            $user = null;
            try {
                foreach (['admin', 'organization', 'student'] as $guard) {
                    if (Auth::guard($guard)->check()) {
                        $user = Auth::guard($guard)->user();
                        break;
                    }
                }
            } catch (Throwable) {
                // Error pages must remain available when authentication storage is unavailable.
            }
            $recoveryUrl = $user !== null ? route('dashboard') : route('home');
            $referer = (string) $error->request->header('Referer');
            $reloadUrl = $error->request->isMethod('GET')
                ? $error->request->fullUrl()
                : (str_starts_with($referer, $error->request->getSchemeAndHttpHost().'/') ? $referer : $recoveryUrl);
            $response = $error->rootView('app')->render('error', [
                'status' => $status,
                'message' => $denied?->getMessage(),
                'auth' => ['user' => $user],
                'recovery_url' => $recoveryUrl,
                'reload_url' => $reloadUrl,
                'recovery_label' => $user !== null ? 'Go to dashboard' : 'Go home',
                'login_url' => route('login'),
            ])->toResponse($error->request);
        }

        if ($error->response->headers->has('Retry-After')) {
            $response->headers->set('Retry-After', $error->response->headers->get('Retry-After'));
        }

        return $response;
    }
}
