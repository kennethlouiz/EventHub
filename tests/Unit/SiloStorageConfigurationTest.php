<?php

namespace Tests\Unit;

use Symfony\Component\Yaml\Yaml;
use Tests\TestCase;

class SiloStorageConfigurationTest extends TestCase
{
    public function test_silo_disks_separate_private_objects_and_keep_browser_urls_on_the_application(): void
    {
        $original = $_ENV['STORAGE_BACKEND'] ?? null;
        $_ENV['STORAGE_BACKEND'] = 'silo';
        try {
            $configuration = require config_path('filesystems.php');
            $disks = $configuration['disks'];
            $this->assertSame('silo', $configuration['backend']);
            foreach (['public', 'private', 'silo_public', 'silo_private'] as $disk) {
                $this->assertSame('s3', $disks[$disk]['driver']);
                $this->assertSame('private', $disks[$disk]['visibility']);
                $this->assertFalse($disks[$disk]['retain_visibility']);
                $this->assertTrue($disks[$disk]['use_path_style_endpoint']);
                $this->assertTrue($disks[$disk]['throw']);
            }
            $this->assertNotSame($disks['public']['bucket'], $disks['private']['bucket']);
            $this->assertStringEndsWith('/storage', $disks['public']['url']);
            $this->assertStringNotContainsString('silo:9000', $disks['public']['url']);
            $this->assertSame('local', $disks['local']['driver']);
            $this->assertFalse($disks['local']['serve']);
            $this->assertSame(storage_path('app/public'), $disks['legacy_public']['root']);
        } finally {
            if ($original === null) {
                unset($_ENV['STORAGE_BACKEND']);
            } else {
                $_ENV['STORAGE_BACKEND'] = $original;
            }
        }
    }

    public function test_application_uses_separate_credentials_without_receiving_silo_administrator_credentials(): void
    {
        $configuration = Yaml::parseFile(base_path('compose.yaml'));
        $this->assertSame('', $configuration['services']['app']['environment']['SILO_ROOT_USER']);
        $this->assertSame('', $configuration['services']['app']['environment']['SILO_ROOT_PASSWORD']);
        $this->assertSame('${SILO_ACCESS_KEY_ID:?Set SILO_ACCESS_KEY_ID in .env.docker}', $configuration['services']['app']['environment']['SILO_ACCESS_KEY_ID']);
        $this->assertSame('${SILO_SECRET_ACCESS_KEY:?Set SILO_SECRET_ACCESS_KEY in .env.docker}', $configuration['services']['app']['environment']['SILO_SECRET_ACCESS_KEY']);
    }

    public function test_silo_mode_unlinks_only_the_public_symlink_and_preserves_local_data(): void
    {
        $entrypoint = file_get_contents(base_path('config/docker/entrypoint.sh'));
        $this->assertIsString($entrypoint);
        $this->assertStringContainsString('[ -L public/storage ]', $entrypoint);
        $this->assertStringContainsString('rm public/storage', $entrypoint);
        $this->assertStringContainsString('elif [ -e public/storage ]', $entrypoint);
        $this->assertStringNotContainsString('rm -rf storage', $entrypoint);
    }
}
