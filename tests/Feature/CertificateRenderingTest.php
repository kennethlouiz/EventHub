<?php

use App\Models\Certificate;
use App\Models\Event;
use App\Models\Organization;
use App\Models\Student;
use App\Services\ParticipationCertificatePdf;
use App\Services\StudentCertificateFile;
use App\Services\StudentCertificateImage;
use Illuminate\Support\Facades\Exceptions;
use Illuminate\Support\Facades\Storage;

function certificatePreviewSettings(string $font = 'serif', string $size = 'a4_landscape'): array
{
    return ['name' => 'María Bernadette Santos-Concepcion Delos Reyes', 'certificate_size' => $size, 'certificate_name_font_size' => 48, 'certificate_name_font_family' => $font, 'certificate_body_font_family' => $font];
}

test('default preview and issued PNG share identical artwork for every font and size', function (string $font, string $size, int $width, int $height) {
    Storage::fake('private');
    $settings = certificatePreviewSettings($font, $size);
    $event = Event::factory()->completed()->create(collect($settings)->except('name')->all() + ['title' => 'Student Leadership Summit']);
    $student = Student::factory()->create(['name' => $settings['name']]);
    $certificate = Certificate::issueFor($event, $student);
    $preview = $this->actingAs($event->organization, 'organization')->get(route('organization.events.certificate.preview', $event).'?'.http_build_query($settings))->assertOk()->assertHeader('Content-Type', 'image/png')->getContent();
    expect($certificate->fresh()->file_path)->toBeNull();
    expect(Storage::disk('private')->allFiles())->toBeEmpty();
    $png = app(StudentCertificateFile::class)->png($certificate);
    expect(hash('sha256', $preview))->toBe(hash('sha256', $png));
    $dimensions = getimagesizefromstring($png);
    expect([$dimensions[0], $dimensions[1]])->toBe([$width, $height]);
    if (getenv('CERTIFICATE_VISUAL_QA')) {
        $directory = base_path('tmp/certificate-qa');
        if (! is_dir($directory)) {
            mkdir($directory, 0755, true);
        }
        file_put_contents($directory.'/'.$font.'-'.$size.'.png', $png);
        if ($font === 'serif' && $size === 'a4_landscape') {
            file_put_contents($directory.'/certificate.pdf', app(ParticipationCertificatePdf::class)->fromPng($png));
        }
    }
})->with([
    ['serif', 'a4_landscape', 1414, 1000], ['sans', 'a4_landscape', 1414, 1000], ['mono', 'a4_landscape', 1414, 1000],
    ['serif', 'letter_landscape', 1294, 1000], ['sans', 'letter_landscape', 1294, 1000], ['mono', 'letter_landscape', 1294, 1000],
    ['serif', 'widescreen_16_9', 1920, 1080], ['sans', 'widescreen_16_9', 1920, 1080], ['mono', 'widescreen_16_9', 1920, 1080],
    ['serif', 'a4_portrait', 1000, 1414], ['sans', 'a4_portrait', 1000, 1414], ['mono', 'a4_portrait', 1000, 1414],
]);

test('preview authorization and font validation protect event settings', function () {
    $event = Event::factory()->published()->create();
    $url = route('organization.events.certificate.preview', $event);
    $this->get($url)->assertRedirect();
    $this->actingAs(Organization::factory()->create(), 'organization')->get($url.'?'.http_build_query(certificatePreviewSettings()))->assertForbidden();
    $this->actingAs($event->organization, 'organization')->getJson($url.'?'.http_build_query(array_replace(certificatePreviewSettings(), ['certificate_name_font_family' => '../../secret'])))->assertUnprocessable()->assertJsonValidationErrors('certificate_name_font_family');
    $this->getJson($url.'?'.http_build_query(array_replace(certificatePreviewSettings(), ['name' => str_repeat('a', 256)])))->assertUnprocessable()->assertJsonValidationErrors('name');
    $this->get(route('organization.certificate-fonts', 'serif'))->assertOk()->assertHeader('Content-Type', 'font/ttf');
    $this->get(route('organization.certificate-fonts', 'unknown'))->assertNotFound();
});

test('font settings persist separately and invalid choices do not save', function () {
    $event = Event::factory()->published()->create();
    $payload = ['certificate_name_offset_y' => 48, 'certificate_name_font_size' => 48, 'certificate_name_font_family' => 'sans', 'certificate_body_font_family' => 'mono'];
    $this->actingAs($event->organization, 'organization')->post(route('organization.events.certificate.update', $event), $payload)->assertRedirect()->assertSessionHasNoErrors();
    expect($event->fresh()->certificate_name_font_family)->toBe('sans')->and($event->fresh()->certificate_body_font_family)->toBe('mono');
    $this->postJson(route('organization.events.certificate.update', $event), array_replace($payload, ['certificate_body_font_family' => 'bad']))->assertUnprocessable();
    expect($event->fresh()->certificate_body_font_family)->toBe('mono');
});

test('bulk and email PDFs reuse saved artwork after event and font changes', function () {
    Storage::fake('private');
    $certificate = Certificate::factory()->create();
    $png = app(StudentCertificateFile::class)->png($certificate);
    $certificate->event->update(['title' => 'Changed title', 'certificate_body_font_family' => 'mono']);
    $this->mock(StudentCertificateImage::class)->shouldNotReceive('render');
    expect(app(StudentCertificateFile::class)->png($certificate))->toBe($png);
    $pdf = app(ParticipationCertificatePdf::class)->render($certificate->event, collect([$certificate]));
    expect($pdf)->toStartWith('%PDF')->toContain('/Subtype /Image');
    expect(app(ParticipationCertificatePdf::class)->fromPng($png))->toStartWith('%PDF');
});

test('repair dry run and apply preserve identity and private backups and are repeatable', function () {
    Storage::fake('private');
    $certificate = Certificate::factory()->create();
    $old = app(StudentCertificateImage::class)->render($certificate);
    $path = 'student-certificates/legacy.png';
    Storage::disk('private')->put($path, $old);
    $certificate->update(['file_path' => $path]);
    $identity = [$certificate->certificate_code, $certificate->issued_at->toIso8601String()];
    $this->artisan('certificates:repair-default')->expectsOutputToContain('1 eligible')->assertSuccessful();
    expect($certificate->fresh()->file_path)->toBe($path);
    $certificate->student->update(['name' => 'Updated Student Name']);
    $this->artisan('certificates:repair-default', ['--apply' => true])->expectsOutputToContain('1 repaired')->assertSuccessful();
    $certificate->refresh();
    expect($certificate->file_path)->toEndWith('-default-v2.png');
    expect([$certificate->certificate_code, $certificate->issued_at->toIso8601String()])->toBe($identity);
    $backup = 'student-certificates/backups/default-v2/'.$certificate->id;
    expect(Storage::disk('private')->get($backup.'/original.png'))->toBe($old);
    expect(json_decode(Storage::disk('private')->get($backup.'/manifest.json'), true)['file_path'])->toBe($path);
    $updated = app(StudentCertificateFile::class)->png($certificate);
    expect($updated)->not->toBe($old);
    $this->artisan('certificates:repair-default', ['--apply' => true])->expectsOutputToContain('0 repaired')->assertSuccessful();
    expect(app(StudentCertificateFile::class)->png($certificate))->toBe($updated);
});

test('repair skips custom templates and reports missing or corrupt originals', function () {
    Storage::fake('private');
    Exceptions::fake();
    $custom = Certificate::factory()->create(['file_path' => 'custom.png']);
    $custom->event->update(['certificate_template' => 'template.png']);
    $missing = Certificate::factory()->create(['file_path' => 'missing.png']);
    $corrupt = Certificate::factory()->create(['file_path' => 'corrupt.png']);
    Storage::disk('private')->put('corrupt.png', 'invalid');
    $this->artisan('certificates:repair-default', ['--apply' => true])->assertFailed();
    expect($custom->fresh()->file_path)->toBe('custom.png')->and($missing->fresh()->file_path)->toBe('missing.png')->and($corrupt->fresh()->file_path)->toBe('corrupt.png');
});

test('repair retains the old reference when backup metadata cannot be published', function () {
    Storage::fake('private');
    $certificate = Certificate::factory()->create();
    $path = 'student-certificates/legacy.png';
    $disk = Storage::disk('private');
    $disk->put($path, app(StudentCertificateImage::class)->render($certificate));
    $certificate->update(['file_path' => $path]);
    $diskMock = Mockery::mock($disk)->makePartial();
    $diskMock->shouldReceive('put')->with('student-certificates/backups/default-v2/'.$certificate->id.'/manifest.json', Mockery::any())->andReturn(false);
    Storage::shouldReceive('disk')->with('private')->andReturn($diskMock);
    expect(fn () => app(StudentCertificateFile::class)->repairDefault($certificate))->toThrow(RuntimeException::class);
    expect($certificate->fresh()->file_path)->toBe($path);
});

test('each font independently changes default artwork and custom recipient lettering', function () {
    Storage::fake('public');
    $event = Event::factory()->completed()->create(['title' => str_repeat('Long Event Title ', 10)]);
    $renderer = app(StudentCertificateImage::class);
    $baseline = $renderer->preview($event, 'Juan Dela Cruz');
    $event->certificate_name_font_family = 'sans';
    expect($renderer->preview($event, 'Juan Dela Cruz'))->not->toBe($baseline);
    $event->certificate_name_font_family = 'serif';
    $event->certificate_body_font_family = 'mono';
    expect($renderer->preview($event, 'Juan Dela Cruz'))->not->toBe($baseline);
    $background = imagecreatetruecolor(1200, 800);
    imagefill($background, 0, 0, 0xFFFFFF);
    ob_start();
    imagepng($background);
    Storage::disk('public')->put('certificate-templates/test.png', ob_get_clean());
    $event->certificate_template = 'certificate-templates/test.png';
    $event->save();
    $certificate = Certificate::issueFor($event, Student::factory()->create());
    $first = $renderer->render($certificate);
    $event->update(['certificate_name_font_family' => 'sans']);
    $certificate->unsetRelation('event');
    expect($renderer->render($certificate))->not->toBe($first);
});

test('repair retains original reference and bytes when replacement storage fails', function () {
    Storage::fake('private');
    $certificate = Certificate::factory()->create();
    $disk = Storage::disk('private');
    $path = 'student-certificates/legacy.png';
    $old = app(StudentCertificateImage::class)->render($certificate);
    $disk->put($path, $old);
    $certificate->update(['file_path' => $path]);
    $diskMock = Mockery::mock($disk)->makePartial();
    $diskMock->shouldReceive('move')->with(Mockery::any(), 'student-certificates/'.$certificate->id.'-'.$certificate->certificate_code.'-default-v2.png')->andReturn(false);
    Storage::shouldReceive('disk')->with('private')->andReturn($diskMock);
    expect(fn () => app(StudentCertificateFile::class)->repairDefault($certificate))->toThrow(RuntimeException::class);
    expect($certificate->fresh()->file_path)->toBe($path);
    expect($disk->get($path))->toBe($old);
});
