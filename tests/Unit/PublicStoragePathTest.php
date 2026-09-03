<?php

namespace Tests\Unit;

use App\Support\PublicStoragePath;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class PublicStoragePathTest extends TestCase
{
    #[DataProvider('storedPathProvider')]
    public function test_it_normalizes_values_to_relative_storage_paths(?string $input, ?string $expected): void
    {
        $this->assertSame($expected, PublicStoragePath::toStoredPath($input));
    }

    /**
     * @return array<string, array{0: ?string, 1: ?string}>
     */
    public static function storedPathProvider(): array
    {
        return [
            'null' => [null, null],
            'empty' => ['', null],
            'relative path' => ['event-banners/abc.jpg', 'event-banners/abc.jpg'],
            'storage prefix' => ['/storage/event-banners/abc.jpg', 'event-banners/abc.jpg'],
            'absolute localhost url' => [
                'http://localhost:8000/storage/event-banners/abc.jpg',
                'event-banners/abc.jpg',
            ],
            'absolute https url' => [
                'https://eventhub.test/storage/event-banners/abc.jpg',
                'event-banners/abc.jpg',
            ],
        ];
    }
}
