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
     * Institutional student access uses Google; this checks the email suffix rather
     * than looking up student records or asserting that every student lacks a password.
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
