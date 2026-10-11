<?php

namespace App\Http\Middleware;

use App\Rules\InstitutionalEmail;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class RejectStudentEmail
{
    /**
     * Reject password reset requests for student (@my.cspc.edu.ph) emails.
     * Students authenticate with Google only and have no password to reset.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if (
            $request->routeIs('password.email', 'password.update')
            && InstitutionalEmail::isStudentEmail($request->input('email'))
        ) {
            throw ValidationException::withMessages([
                'email' => InstitutionalEmail::STUDENT_EMAIL_MESSAGE,
            ]);
        }

        return $next($request);
    }
}
