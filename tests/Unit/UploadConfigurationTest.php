<?php

namespace Tests\Unit;

use App\Support\CompetitionTeamAvatar;
use PHPUnit\Framework\TestCase;

class UploadConfigurationTest extends TestCase
{
    public function test_php_upload_limits_allow_the_largest_avatar_and_multipart_overhead(): void
    {
        $avatarBytes = CompetitionTeamAvatar::MAX_SIZE_KILOBYTES * 1024;

        foreach (['public/.user.ini', 'config/docker/php.ini'] as $file) {
            $settings = parse_ini_file(__DIR__.'/../../'.$file);
            $this->assertIsArray($settings);
            $uploadBytes = ini_parse_quantity($settings['upload_max_filesize']);
            $postBytes = ini_parse_quantity($settings['post_max_size']);

            $this->assertGreaterThanOrEqual($avatarBytes, $uploadBytes, $file);
            $this->assertGreaterThan($uploadBytes, $postBytes, $file);
        }
    }
}
