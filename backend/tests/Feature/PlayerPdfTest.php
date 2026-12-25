<?php

namespace Tests\Feature;

use App\Models\Player;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Smalot\PdfParser\Document;
use Smalot\PdfParser\Parser;
use Tests\TestCase;

/** The public player PDF embeds the uploaded photo and draws the pitch. */
class PlayerPdfTest extends TestCase
{
    use RefreshDatabase;

    private string $fixtures;

    protected function setUp(): void
    {
        parent::setUp();
        $this->fixtures = storage_path('app/public/player-pdf-tests');
        File::ensureDirectoryExists($this->fixtures);
        $im = imagecreatetruecolor(300, 400);
        imagefill($im, 0, 0, imagecolorallocate($im, 200, 30, 30));
        imagejpeg($im, $this->fixtures.'/photo.jpg');
        imagedestroy($im);
    }

    protected function tearDown(): void
    {
        File::deleteDirectory($this->fixtures);
        parent::tearDown();
    }

    public function test_the_uploaded_photo_is_embedded(): void
    {
        $pdf = $this->pdf(['photo_url' => '/storage/player-pdf-tests/photo.jpg', 'heatmap_grid' => null]);

        $this->assertCount(1, $pdf->getObjectsByType('XObject', 'Image'));
        $this->assertStringContainsStringIgnoringCase('renefootball.com', $pdf->getText());
    }

    public function test_a_missing_photo_leaves_no_broken_image(): void
    {
        $pdf = $this->pdf(['photo_url' => '/storage/player-pdf-tests/absente.jpg', 'heatmap_grid' => null]);

        $this->assertCount(0, $pdf->getObjectsByType('XObject', 'Image'));
        $this->assertStringNotContainsString('Image not found', $pdf->getText());
    }

    public function test_the_pitch_is_only_drawn_with_real_activity(): void
    {
        $painted = array_fill(0, 4, [0, 20, 40, 60, 80, 100]);
        $this->assertStringContainsStringIgnoringCase('terrain', $this->pdf(['photo_url' => null, 'heatmap_grid' => $painted])->getText());

        $empty = array_fill(0, 4, array_fill(0, 6, 0));
        $this->assertStringNotContainsStringIgnoringCase('terrain', $this->pdf(['photo_url' => null, 'heatmap_grid' => $empty])->getText());
    }

    public function test_tables_without_any_value_are_hidden(): void
    {
        $none = ['photo_url' => null, 'category' => 'Attaquant', 'matches_played' => 0, 'goals' => 0, 'assists' => 0, 'minutes_played' => 0];

        $text = $this->pdf($none)->getText();
        $this->assertStringNotContainsStringIgnoringCase('Saison en cours', $text);
        $this->assertStringNotContainsString('Minutes jou', $text);

        // One real value brings its whole table back, zeros included.
        $text = $this->pdf(['matches_played' => 16] + $none)->getText();
        $this->assertStringContainsStringIgnoringCase('Saison en cours', $text);
        $this->assertStringNotContainsString('Minutes jou', $text);

        $text = $this->pdf(['matches_played' => 16, 'minutes_played' => 1180] + $none)->getText();
        $this->assertStringContainsString('Minutes jou', $text);
        $this->assertStringContainsString('Duels gagn', $text);
    }

    /** @param array<string, mixed> $attributes */
    private function pdf(array $attributes): Document
    {
        $player = Player::factory()->create(['is_published' => true, 'bio' => null] + $attributes);
        $response = $this->get("/api/players/{$player->slug}/pdf")->assertOk();

        return (new Parser())->parseContent((string) $response->getContent());
    }
}
