<?php

namespace Tests\Unit;

use Illuminate\Filesystem\Filesystem;
use PHPUnit\Framework\TestCase;
use Symfony\Component\Process\ExecutableFinder;
use Symfony\Component\Process\Process;
use Symfony\Component\Yaml\Yaml;

class StressTestIsolationTest extends TestCase
{
    public function test_services_have_private_storage_and_no_live_environment_file(): void
    {
        $configuration = Yaml::parseFile(__DIR__.'/../Fixtures/compose.stress.yaml');
        $app = $configuration['services']['app'];
        $database = $configuration['services']['database'];

        $this->assertSame('database', $app['environment']['DB_HOST']);
        $this->assertSame('eventhub_stress', $app['environment']['DB_DATABASE']);
        $this->assertSame('true', $app['environment']['VOLTTEST_ISOLATED']);
        $this->assertSame('${STRESS_RUN_ID}', $app['environment']['STRESS_RUN_ID']);
        $this->assertSame('eventhub_stress', $database['environment']['MYSQL_DATABASE']);
        $this->assertSame('log', $app['environment']['MAIL_MAILER']);
        $this->assertSame('1024m', $app['mem_limit']);
        $this->assertSame('1024m', $database['mem_limit']);
        $this->assertSame(['127.0.0.1:18080:8080'], $app['ports']);
        $this->assertArrayNotHasKey('env_file', $app);
        $this->assertArrayNotHasKey('ports', $database);
        $this->assertSame(['application-storage:/var/www/html/storage'], $app['volumes']);
        $this->assertSame(['database-data:/var/lib/mysql'], $database['volumes']);
        foreach ($configuration['volumes'] as $volume) {
            $this->assertNull($volume);
        }
        foreach ($configuration['services'] as $service) {
            $this->assertArrayNotHasKey('container_name', $service);
            $this->assertArrayNotHasKey('networks', $service);
            $this->assertArrayNotHasKey('restart', $service);
        }
    }

    public function test_completed_run_removes_only_its_own_resources(): void
    {
        [$process, $calls, $stateExists] = $this->runLifecycle('finish');

        $this->assertSame(0, $process->getExitCode(), $process->getErrorOutput());
        $this->assertStringContainsString('EVENTHUB_STRESS_READY', $process->getOutput());
        $this->assertStringContainsString('volttest:verify-integrity 1', $calls);
        $this->assertStringContainsString('down --volumes --timeout 120', $calls);
        $this->assertStringContainsString('EVENTHUB_STRESS_CLEANED', $process->getOutput());
        $this->assertFalse($stateExists);
    }

    public function test_disconnected_client_still_triggers_cleanup(): void
    {
        [$process, $calls, $stateExists] = $this->runLifecycle('');

        $this->assertSame(1, $process->getExitCode());
        $this->assertStringContainsString('down --volumes --timeout 120', $calls);
        $this->assertStringNotContainsString('volttest:verify-integrity', $calls);
        $this->assertFalse($stateExists);
    }

    public function test_complete_suite_audit_is_requested_before_cleanup(): void
    {
        [$process, $calls, $stateExists] = $this->runLifecycle('finish', [], null, '--require-workflows');

        $this->assertSame(0, $process->getExitCode(), $process->getErrorOutput());
        $this->assertStringContainsString('volttest:verify-integrity 1 --require-workflows', $calls);
        $this->assertStringContainsString('EVENTHUB_STRESS_CLEANED', $process->getOutput());
        $this->assertFalse($stateExists);
    }

    public function test_unknown_audit_options_are_rejected_without_creating_resources(): void
    {
        [$process, $calls] = $this->runLifecycle('finish', [], null, '--unsafe');

        $this->assertSame(2, $process->getExitCode());
        $this->assertSame('', $calls);
    }

    public function test_failed_setup_still_cleans_partial_resources(): void
    {
        [$process, $calls, $stateExists] = $this->runLifecycle('finish', ['TEST_FAIL_UP' => '1']);

        $this->assertSame(17, $process->getExitCode());
        $this->assertStringContainsString('down --volumes --timeout 120', $calls);
        $this->assertStringNotContainsString('db:seed', $calls);
        $this->assertFalse($stateExists);
    }

    public function test_failed_cleanup_retains_credentials_for_a_retry(): void
    {
        [$process, $calls, $stateExists] = $this->runLifecycle('finish', ['TEST_FAIL_DOWN' => '1']);

        $this->assertSame(1, $process->getExitCode());
        $this->assertStringContainsString('down --volumes --timeout 120', $calls);
        $this->assertStringNotContainsString('EVENTHUB_STRESS_CLEANED', $process->getOutput());
        $this->assertTrue($stateExists);
    }

    public function test_live_project_name_is_rejected_before_docker_is_called(): void
    {
        [$process, $calls] = $this->runLifecycle('finish', [], 'eventhub');

        $this->assertSame(2, $process->getExitCode());
        $this->assertSame('', $calls);
    }

    public function test_k6_fixed_profile_holds_150_users_for_300_seconds(): void
    {
        $k6 = (new ExecutableFinder)->find('k6');
        if ($k6 === null) {
            $this->markTestSkipped('k6 is required to inspect the fixed load profile.');
        }

        $process = new Process([
            $k6, 'inspect', '-e', 'BASE_URL=http://127.0.0.1:18080', '-e', 'EVENT_ID=1',
            '-e', 'RUN_ID=eventhub-stress-'.str_repeat('a', 32), '-e', 'MODE=fixed',
            '-e', 'FIXED_USERS=150', __DIR__.'/../eventhub-stress.js',
        ]);
        $process->mustRun();
        $options = json_decode($process->getOutput(), true, 512, JSON_THROW_ON_ERROR);

        $this->assertSame('constant-vus', $options['scenarios']['fixed']['executor']);
        $this->assertSame(150, $options['scenarios']['fixed']['vus']);
        $this->assertSame('5m0s', $options['scenarios']['fixed']['duration']);
    }

    public function test_volttest_runner_requires_a_matching_temporary_target_and_uses_an_isolated_database(): void
    {
        $bash = (new ExecutableFinder)->find('bash');
        if ($bash === null) {
            $this->markTestSkipped('Bash is required to exercise the VPS runner.');
        }

        $directory = sys_get_temp_dir().'/eventhub-volttest-'.bin2hex(random_bytes(8));
        $runId = 'eventhub-stress-'.bin2hex(random_bytes(16));
        mkdir($directory.'/'.$runId, 0700, true);
        file_put_contents($directory.'/'.$runId.'/environment', "STRESS_RUN_ID=$runId\nSTRESS_APP_KEY=base64:test\n");
        file_put_contents($directory.'/curl', <<<'BASH'
#!/usr/bin/env bash
printf '{"protocol":"eventhub-stress-v1","event_id":1,"run_id":"%s"}\n' "$MOCK_STATUS_RUN_ID"
BASH);
        file_put_contents($directory.'/docker', <<<'BASH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$MOCK_DOCKER_CALLS"
if [[ "$1" == run ]]; then printf 'Test completed successfully.\n'; fi
BASH);
        chmod($directory.'/curl', 0755);
        chmod($directory.'/docker', 0755);

        try {
            $tooManyUsers = new Process([$bash, '-c', 'export PATH="$MOCK_BIN:$PATH"; bash "$TEST_SCRIPT" "$RUN_ID" 1 201'], null, [
                'MOCK_BIN' => $this->bashPath($directory),
                'MOCK_DOCKER_CALLS' => $this->bashPath($directory.'/calls'),
                'MOCK_STATUS_RUN_ID' => $runId,
                'TEST_SCRIPT' => $this->bashPath(__DIR__.'/../run-isolated-volttest.sh'),
                'RUN_ID' => $runId,
                'TMPDIR' => $this->bashPath($directory),
            ]);
            $tooManyUsers->run();
            $this->assertSame(2, $tooManyUsers->getExitCode());
            $this->assertFileDoesNotExist($directory.'/calls');

            foreach (['eventhub-stress-'.str_repeat('a', 32), $runId] as $statusRunId) {
                $process = new Process([$bash, '-c', 'export PATH="$MOCK_BIN:$PATH"; bash "$TEST_SCRIPT" "$RUN_ID" 1 200'], null, [
                    'MOCK_BIN' => $this->bashPath($directory),
                    'MOCK_DOCKER_CALLS' => $this->bashPath($directory.'/calls'),
                    'MOCK_STATUS_RUN_ID' => $statusRunId,
                    'TEST_SCRIPT' => $this->bashPath(__DIR__.'/../run-isolated-volttest.sh'),
                    'RUN_ID' => $runId,
                    'TMPDIR' => $this->bashPath($directory),
                ]);
                $process->run();
                if ($statusRunId !== $runId) {
                    $this->assertSame(2, $process->getExitCode());
                    $this->assertFileDoesNotExist($directory.'/calls');
                } else {
                    $this->assertSame(0, $process->getExitCode(), $process->getErrorOutput());
                    $calls = file_get_contents($directory.'/calls');
                    $this->assertStringContainsString('build --target volttest-runner', $calls);
                    $this->assertStringContainsString('run --rm --network host', $calls);
                    $this->assertStringContainsString('-e DB_CONNECTION=sqlite -e DB_DATABASE=:memory:', $calls);
                    $this->assertStringContainsString('-e VOLTTEST_BASE_URL=http://127.0.0.1:18080 -e VOLTTEST_EVENT_ID=1', $calls);
                    $this->assertStringContainsString('volttest:run --users=200 --duration=300s', $calls);
                }
            }
        } finally {
            (new Filesystem)->deleteDirectory($directory);
        }
    }

    public function test_windows_client_defaults_to_setup_and_requires_an_explicit_switch_for_load_tests(): void
    {
        if (PHP_OS_FAMILY !== 'Windows') {
            $this->markTestSkipped('This exercises the Windows client.');
        }
        $powershell = getenv('SystemRoot').'/System32/WindowsPowerShell/v1.0/powershell.exe';
        $directory = sys_get_temp_dir().'/eventhub-client-'.bin2hex(random_bytes(8));
        mkdir($directory);
        $source = <<<'CSHARP'
using System;
using System.IO;
using System.Text.RegularExpressions;
public class StressToolMock {
    public static int Main(string[] args) {
        if (args.Length > 0 && args[0] == "run") {
            File.AppendAllText(Environment.GetEnvironmentVariable("STRESS_MOCK_LOG"), "k6\n");
            if (Environment.GetEnvironmentVariable("K6_WEB_DASHBOARD") != "true"
                || Environment.GetEnvironmentVariable("K6_WEB_DASHBOARD_PORT") != "-1") { return 98; }
            string period = Environment.GetEnvironmentVariable("K6_WEB_DASHBOARD_PERIOD");
            bool smoke = Array.IndexOf(args, "MODE=smoke") >= 0;
            if (period != "1s") { return 97; }
            int duration = Array.IndexOf(args, "--min-iteration-duration");
            if (duration < 0 || args[duration + 1] != (smoke ? "5s" : "0s")) { return 96; }
            File.WriteAllText(Environment.GetEnvironmentVariable("K6_WEB_DASHBOARD_EXPORT"), "<html><body>Mock test report</body></html>");
            int summary = Array.IndexOf(args, "--summary-export");
            File.WriteAllText(args[summary + 1], "{\"mock\":true}");
            bool fail = Environment.GetEnvironmentVariable("STRESS_MOCK_FAIL") == "1"
                && Array.IndexOf(args, "MODE=stress") >= 0;
            return fail ? 99 : 0;
        }
        string id = Regex.Match(args[args.Length - 1], "eventhub-stress-[a-f0-9]{32}").Value;
        if (id.Length == 0) { return 2; }
        Console.WriteLine("EVENTHUB_STRESS_READY " + id + " 1");
        Console.Out.Flush();
        string request = Console.ReadLine();
        File.AppendAllText(Environment.GetEnvironmentVariable("STRESS_MOCK_LOG"), request + Environment.NewLine);
        Console.WriteLine("EVENTHUB_STRESS_CLEANED " + id);
        return request == "finish" ? 0 : 1;
    }
}
CSHARP;
        file_put_contents($directory.'/Mock.cs', $source);

        try {
            $compile = new Process([$powershell, '-NoProfile', '-Command', 'Add-Type -Path $env:MOCK_SOURCE -OutputAssembly $env:MOCK_EXE -OutputType ConsoleApplication'], null, [
                'MOCK_SOURCE' => $directory.'/Mock.cs',
                'MOCK_EXE' => $directory.'/ssh.exe',
            ]);
            $compile->mustRun();
            copy($directory.'/ssh.exe', $directory.'/k6.exe');

            foreach (['setup', '0', '1'] as $failure) {
                $arguments = [$powershell, '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', __DIR__.'/../run-vps-stress.ps1', '-SshTarget', 'test-vps', '-RemotePath', '/opt/Event Hub'];
                if ($failure !== 'setup') {
                    $arguments[] = '-RunTests';
                }
                $client = new Process($arguments, null, [
                    'PATH' => $directory.PATH_SEPARATOR.getenv('PATH'),
                    'STRESS_MOCK_LOG' => $directory.'/calls',
                    'STRESS_MOCK_FAIL' => $failure,
                ]);
                $client->setInput("\n");
                $client->setTimeout(30);
                $client->run();
                $output = $client->getOutput();
                preg_match('/Temporary project (eventhub-stress-[a-f0-9]{32})/', $output, $matches);
                $this->assertArrayHasKey(1, $matches, $output.$client->getErrorOutput());
                $results = __DIR__.'/../../storage/app/private/'.$matches[1];
                try {
                    $this->assertSame($failure === '1' ? 1 : 0, $client->getExitCode(), $client->getErrorOutput());
                    $this->assertStringContainsString('EVENTHUB_STRESS_CLEANED '.$matches[1], $output);
                    $this->assertFileExists($results.'/server.log');
                    if ($failure === 'setup') {
                        $this->assertStringContainsString('Setup is ready.', $output);
                        $this->assertFileDoesNotExist($results.'/smoke.json');
                        $this->assertFileDoesNotExist($results.'/stress.json');
                        $this->assertFileDoesNotExist($results.'/smoke.html');
                        $this->assertSame("finish\n", str_replace("\r", '', file_get_contents($directory.'/calls')));
                    } else {
                        $this->assertFileExists($results.'/smoke.json');
                        $this->assertFileExists($results.'/stress.json');
                        $this->assertFileExists($results.'/smoke.html');
                        $this->assertFileExists($results.'/stress.html');
                    }
                    if ($failure === '0') {
                        $this->assertFileExists($results.'/spike.json');
                        $this->assertFileExists($results.'/spike.html');
                    } else {
                        $this->assertFileDoesNotExist($results.'/spike.json');
                        $this->assertFileDoesNotExist($results.'/spike.html');
                    }
                } finally {
                    (new Filesystem)->deleteDirectory($results);
                }
            }
            $this->assertSame("finish\nk6\nk6\nk6\nfinish\nk6\nk6\nfinish\n", str_replace("\r", '', file_get_contents($directory.'/calls')));
        } finally {
            (new Filesystem)->deleteDirectory($directory);
        }
    }

    /**
     * @param  array<string, string>  $environment
     * @return array{Process, string, bool}
     */
    private function runLifecycle(string $input, array $environment = [], ?string $runId = null, string $auditOption = ''): array
    {
        $bash = (new ExecutableFinder)->find('bash');
        if ($bash === null) {
            $this->markTestSkipped('Bash is required to exercise the VPS lifecycle.');
        }

        $directory = sys_get_temp_dir().'/eventhub-lifecycle-'.bin2hex(random_bytes(8));
        mkdir($directory);
        $runId ??= 'eventhub-stress-'.bin2hex(random_bytes(16));
        $docker = <<<'BASH'
#!/usr/bin/env bash
printf '%s\n' "$*" >> "$TEST_CALLS"
case " $* " in
    *' up '*) if [[ "${TEST_FAIL_UP:-0}" == 1 ]]; then exit 17; fi ;;
    *' db:seed '*) cat > /dev/null; printf 'EVENT_ID=1\n' ;;
    *' down '*) if [[ "${TEST_FAIL_DOWN:-0}" == 1 ]]; then exit 18; fi ;;
esac
exit 0
BASH;
        file_put_contents($directory.'/docker', $docker);
        chmod($directory.'/docker', 0755);

        $process = new Process([$bash, '-c', 'export PATH="$MOCK_BIN:$PATH"; bash "$TEST_SCRIPT" run "$RUN_ID" "$AUDIT_OPTION"'], null, [
            ...$environment,
            'MOCK_BIN' => $this->bashPath($directory),
            'TEST_SCRIPT' => $this->bashPath(__DIR__.'/../stress-vps.sh'),
            'TEST_CALLS' => $this->bashPath($directory.'/calls'),
            'RUN_ID' => $runId,
            'AUDIT_OPTION' => $auditOption,
            'TMPDIR' => $this->bashPath($directory),
        ]);
        $process->setInput($input === '' ? '' : $input."\n");
        $process->setTimeout(30);

        try {
            $process->run();
            $calls = is_file($directory.'/calls') ? file_get_contents($directory.'/calls') : '';
            foreach (array_filter(explode("\n", trim($calls))) as $call) {
                $this->assertStringContainsString('--project-name '.$runId, $call);
                $this->assertStringContainsString('--file tests/Fixtures/compose.stress.yaml', $call);
                $this->assertStringNotContainsString('prune', $call);
            }

            return [$process, $calls, is_dir($directory.'/'.$runId)];
        } finally {
            (new Filesystem)->deleteDirectory($directory);
        }
    }

    private function bashPath(string $path): string
    {
        $path = str_replace('\\', '/', $path);

        return preg_replace_callback('/^([A-Za-z]):/', fn (array $matches): string => '/'.strtolower($matches[1]), $path);
    }
}
