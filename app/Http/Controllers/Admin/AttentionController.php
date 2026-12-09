<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Support\AdminAttention;
use Illuminate\Http\JsonResponse;

class AttentionController extends Controller
{
    /**
     * Refresh admin review badges without loading a page or changing lifecycle state.
     */
    public function __invoke(AdminAttention $attention): JsonResponse
    {
        return response()->json($attention->counts())
            ->header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
    }
}
