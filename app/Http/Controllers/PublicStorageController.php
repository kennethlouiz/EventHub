<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;

class PublicStorageController extends Controller
{
    /**
     * Deliver public-disk media without exposing the private S3 bucket directly.
     *
     * This endpoint is intentionally public, unlike proposal/certificate routes.
     * Rejects hidden/traversal/control-character paths, supports HEAD metadata,
     * and caches successful content publicly for five minutes.
     */
    public function __invoke(Request $request, string $path): Response
    {
        $decodedPath = rawurldecode($path);
        abort_if(
            str_starts_with($decodedPath, '/')
            || preg_match('/[\x00-\x1F\x7F\\\\]/', $decodedPath)
            || collect(explode('/', $decodedPath))->contains(fn (string $segment): bool => $segment === '.' || $segment === '..' || str_starts_with($segment, '.')),
            404,
        );

        $disk = Storage::disk('public');
        abort_unless($disk->exists($path), 404);

        $headers = [
            'Content-Type' => $disk->mimeType($path) ?: 'application/octet-stream',
            'Content-Length' => (string) $disk->size($path),
            'Cache-Control' => 'public, max-age=300',
            'X-Content-Type-Options' => 'nosniff',
        ];

        if ($request->isMethod('HEAD')) {
            return response('', 200, $headers);
        }

        return $disk->response($path, basename($path), $headers);
    }
}
