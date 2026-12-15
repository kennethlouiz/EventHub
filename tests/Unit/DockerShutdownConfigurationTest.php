<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Yaml\Yaml;

class DockerShutdownConfigurationTest extends TestCase
{
    public function test_services_receive_their_expected_shutdown_signals(): void
    {
        $configuration = Yaml::parseFile(__DIR__.'/../../compose.yaml');
        $supervisor = parse_ini_file(__DIR__.'/../../config/docker/supervisord.conf', true, INI_SCANNER_RAW);

        $this->assertSame('SIGTERM', $configuration['services']['app']['stop_signal']);
        $this->assertSame('WINCH', $supervisor['program:web']['stopsignal']);
        foreach (['queue', 'scheduler', 'ssr', 'reverb'] as $program) {
            $this->assertSame('TERM', $supervisor["program:$program"]['stopsignal'], $program);
            $this->assertSame('true', $supervisor["program:$program"]['stopasgroup'], $program);
            $this->assertSame('true', $supervisor["program:$program"]['killasgroup'], $program);
        }

        preg_match('/--timeout=(\d+)/', $supervisor['program:queue']['command'], $timeout);
        $this->assertGreaterThan((int) $timeout[1], (int) $supervisor['program:queue']['stopwaitsecs']);
        $this->assertGreaterThanOrEqual((int) $supervisor['program:queue']['stopwaitsecs'], (int) $configuration['services']['app']['stop_grace_period']);
    }

    public function test_the_deployment_includes_silo_and_keeps_existing_storage(): void
    {
        $configuration = Yaml::parseFile(__DIR__.'/../../compose.yaml');

        $this->assertEqualsCanonicalizing(['database', 'app', 'silo'], array_keys($configuration['services']));
        $this->assertSame('eventhub', $configuration['name']);
        $this->assertSame(['database-data:/var/lib/mysql'], $configuration['services']['database']['volumes']);
        $this->assertSame(['application-storage:/var/www/html/storage'], $configuration['services']['app']['volumes']);
        $this->assertSame('service_healthy', $configuration['services']['app']['depends_on']['database']['condition']);
        $this->assertArrayNotHasKey('ports', $configuration['services']['database']);
        $this->assertSame('service_healthy', $configuration['services']['app']['depends_on']['silo']['condition']);
        $this->assertEqualsCanonicalizing(['database', 'silo'], array_keys($configuration['services']['app']['depends_on']));
    }

    public function test_silo_requires_credentials_and_has_persistent_localhost_bound_storage(): void
    {
        $configuration = Yaml::parseFile(__DIR__.'/../../compose.yaml');
        $silo = $configuration['services']['silo'];

        $this->assertSame('eventhub-silo', $silo['container_name']);
        $this->assertSame('docker.io/pgsty/silo:RELEASE.2026-12-07T07-00-00Z', $silo['image']);
        $this->assertSame(['server', '/data', '--console-address', ':9001'], $silo['command']);
        $this->assertSame('${SILO_ROOT_USER:?Set SILO_ROOT_USER in .env.docker}', $silo['environment']['MINIO_ROOT_USER']);
        $this->assertSame('${SILO_ROOT_PASSWORD:?Set SILO_ROOT_PASSWORD in .env.docker}', $silo['environment']['MINIO_ROOT_PASSWORD']);
        $this->assertSame([
            '${SILO_BIND_ADDRESS:-127.0.0.1}:${SILO_API_PORT:-9000}:9000',
            '${SILO_BIND_ADDRESS:-127.0.0.1}:${SILO_CONSOLE_PORT:-9001}:9001',
        ], $silo['ports']);
        $this->assertSame(['silo-data:/data'], $silo['volumes']);
        $this->assertArrayHasKey('silo-data', $configuration['volumes']);
        $this->assertSame(['CMD', 'curl', '--fail', '--silent', '--show-error', '--max-time', '5', 'http://127.0.0.1:9000/minio/health/ready'], $silo['healthcheck']['test']);
        $this->assertSame('30s', $silo['healthcheck']['interval']);
        $this->assertSame('10s', $silo['healthcheck']['timeout']);
        $this->assertSame(3, $silo['healthcheck']['retries']);
        $this->assertSame('30s', $silo['healthcheck']['start_period']);
        $this->assertSame('unless-stopped', $silo['restart']);
        $this->assertSame('json-file', $silo['logging']['driver']);
        $this->assertSame('10m', $silo['logging']['options']['max-size']);
        $this->assertSame('3', $silo['logging']['options']['max-file']);
        $this->assertArrayNotHasKey('depends_on', $silo);
    }

    public function test_silo_environment_template_requires_a_password_and_matches_default_ports(): void
    {
        $template = file_get_contents(__DIR__.'/../../.env.docker.example');

        $this->assertIsString($template);
        $this->assertMatchesRegularExpression('/^SILO_ROOT_USER=eventhub-admin\r?$/m', $template);
        $this->assertMatchesRegularExpression('/^SILO_ROOT_PASSWORD=\r?$/m', $template);
        $this->assertMatchesRegularExpression('/^SILO_BIND_ADDRESS=127\.0\.0\.1\r?$/m', $template);
        $this->assertMatchesRegularExpression('/^SILO_API_PORT=9000\r?$/m', $template);
        $this->assertMatchesRegularExpression('/^SILO_CONSOLE_PORT=9001\r?$/m', $template);
    }

    public function test_every_application_process_is_supervised_and_logs_to_the_container(): void
    {
        $configuration = parse_ini_file(__DIR__.'/../../config/docker/supervisord.conf', true, INI_SCANNER_RAW);
        $programs = array_filter($configuration, fn (string $section): bool => str_starts_with($section, 'program:'), ARRAY_FILTER_USE_KEY);

        $this->assertEqualsCanonicalizing(['program:web', 'program:ssr', 'program:queue', 'program:reverb', 'program:scheduler'], array_keys($programs));
        $this->assertSame('true', $configuration['supervisord']['nodaemon']);
        foreach ($programs as $name => $settings) {
            $this->assertSame('true', $settings['autostart'], $name);
            $this->assertSame('true', $settings['autorestart'], $name);
            $this->assertSame('/var/www/html', $settings['directory'], $name);
            $this->assertSame('/dev/stdout', $settings['stdout_logfile'], $name);
            $this->assertSame('0', $settings['stdout_logfile_maxbytes'], $name);
            $this->assertSame('/dev/stderr', $settings['stderr_logfile'], $name);
            $this->assertSame('0', $settings['stderr_logfile_maxbytes'], $name);
        }
    }

    public function test_internal_services_use_local_addresses_without_conflicting_ports(): void
    {
        $configuration = Yaml::parseFile(__DIR__.'/../../compose.yaml');
        $environment = $configuration['services']['app']['environment'];

        $this->assertSame('http://127.0.0.1:13714', $environment['INERTIA_SSR_URL']);
        $this->assertSame('127.0.0.1', $environment['REVERB_HOST']);
        $this->assertSame('8081', $environment['REVERB_PORT']);
        $this->assertSame('8081', $environment['REVERB_SERVER_PORT']);
        $this->assertSame(['CMD', 'eventhub-healthcheck'], $configuration['services']['app']['healthcheck']['test']);
        foreach (['SESSION_DRIVER', 'CACHE_STORE', 'QUEUE_CONNECTION'] as $key) {
            $this->assertSame('database', $environment[$key]);
        }
    }

    public function test_migrations_finish_before_the_process_manager_and_keep_historical_prerequisites(): void
    {
        $entrypoint = file_get_contents(__DIR__.'/../../config/docker/entrypoint.sh');
        $this->assertIsString($entrypoint);
        $this->assertStringContainsString('if [ "${1:-}" = "/usr/bin/supervisord" ]; then', $entrypoint);
        $prerequisites = [
            '2026_03_02_000002_create_organizations_table.php',
            '2026_04_25_131440_create_events_table.php',
            '2026_05_17_083954_create_sport_events_table.php',
        ];
        $previous = 0;
        foreach ($prerequisites as $migration) {
            $this->assertFileExists(__DIR__.'/../../database/migrations/'.$migration);
            $position = strpos($entrypoint, $migration);
            $this->assertNotFalse($position);
            $this->assertGreaterThan($previous, $position);
            $previous = $position;
        }
        $seedPosition = strpos($entrypoint, 'php artisan db:seed --class=AdminSeeder --force --no-interaction');
        $this->assertNotFalse($seedPosition);
        $this->assertGreaterThan($previous, $seedPosition);
        $this->assertStringContainsString('if [ -n "${BOOTSTRAP_ADMIN_EMAIL:-}" ]; then', $entrypoint);
        $this->assertGreaterThan($seedPosition, strpos($entrypoint, 'exec "$@"'));
    }
}
