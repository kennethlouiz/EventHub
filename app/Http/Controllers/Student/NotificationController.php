<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function markAsRead(Request $request, string $notification): RedirectResponse
    {
        $student = $request->user('student');

        $student->notifications()->where('id', $notification)->update([
            'read_at' => now(),
        ]);

        return back();
    }

    public function markAllAsRead(Request $request): RedirectResponse
    {
        $request->user('student')->unreadNotifications()->update([
            'read_at' => now(),
        ]);

        return back();
    }
}
