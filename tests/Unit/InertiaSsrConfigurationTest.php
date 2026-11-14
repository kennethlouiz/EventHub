<?php

namespace Tests\Unit;

use Illuminate\Support\Env;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class InertiaSsrConfigurationTest extends TestCase
{
    #[DataProvider('ssrEnvironmentProvider')]
    public function test_ssr_configuration_uses_runtime_environment(?string $url, ?string $enabled, string $expectedUrl, bool $expectedEnabled): void
    {
        $environment = Env::getRepository();
        $originalUrl = $environment->get('INERTIA_SSR_URL');
        $originalEnabled = $environment->get('INERTIA_SSR_ENABLED');

        try {
            $environment->clear('INERTIA_SSR_URL');
            $environment->clear('INERTIA_SSR_ENABLED');

            if ($url !== null) {
                $environment->set('INERTIA_SSR_URL', $url);
            }

            if ($enabled !== null) {
                $environment->set('INERTIA_SSR_ENABLED', $enabled);
            }

            $configuration = require __DIR__.'/../../config/inertia.php';

            $this->assertSame($expectedUrl, $configuration['ssr']['url']);
            $this->assertSame($expectedEnabled, $configuration['ssr']['enabled']);
        } finally {
            $environment->clear('INERTIA_SSR_URL');
            $environment->clear('INERTIA_SSR_ENABLED');

            if ($originalUrl !== null) {
                $environment->set('INERTIA_SSR_URL', $originalUrl);
            }

            if ($originalEnabled !== null) {
                $environment->set('INERTIA_SSR_ENABLED', $originalEnabled);
            }
        }
    }

    /**
     * @return array<string, array{?string, ?string, string, bool}>
     */
    public static function ssrEnvironmentProvider(): array
    {
        return [
            'local defaults' => [null, null, 'http://127.0.0.1:13714', true],
            'container hostname' => ['http://ssr:13714', 'true', 'http://ssr:13714', true],
            'disabled rendering' => [null, 'false', 'http://127.0.0.1:13714', false],
        ];
    }
}
