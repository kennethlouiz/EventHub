<?php

test('web responses include core security headers', function () {
    $response = $this->get(route('home'));

    $response->assertOk();
    $response->assertHeader('X-Frame-Options', 'SAMEORIGIN');
    $response->assertHeader('X-Content-Type-Options', 'nosniff');
    $response->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    $response->assertHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');

    $csp = $response->headers->get('Content-Security-Policy');
    expect($csp)->not->toBeNull();
    expect($csp)->toContain("default-src 'self'");
    expect($csp)->toContain("object-src 'none'");
    expect($csp)->toContain("frame-ancestors 'self'");
    expect($csp)->toContain('https://challenges.cloudflare.com');
    expect($csp)->toContain('https://fonts.bunny.net');
    expect($csp)->not->toContain('unsafe-eval');
});

test('secure requests include strict transport security header', function () {
    $response = $this->get('https://localhost');

    $response->assertHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
});
