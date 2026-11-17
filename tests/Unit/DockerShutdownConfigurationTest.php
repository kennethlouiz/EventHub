<?php

namespace Tests\Unit;

use PHPUnit\Framework\TestCase;
use Symfony\Component\Yaml\Yaml;

class DockerShutdownConfigurationTest extends TestCase
{
    public function test_services_receive_their_expected_shutdown_signals(): void
    {
        $configuration = Yaml::parseFile(__DIR__.'/../../compose.yaml');

        foreach (['migrate', 'queue', 'scheduler', 'ssr', 'reverb'] as $serviceName) {
            $this->assertSame('SIGTERM', $configuration['services'][$serviceName]['stop_signal'], $serviceName);
        }

        $this->assertSame('SIGWINCH', $configuration['services']['app']['stop_signal']);
    }
}
