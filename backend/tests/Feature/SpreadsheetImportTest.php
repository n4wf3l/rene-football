<?php

namespace Tests\Feature;

use App\Models\Appearance;
use App\Models\Player;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Stats and appearances imports, through real Excel files. */
class SpreadsheetImportTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $files = [];

    protected function tearDown(): void
    {
        array_map('unlink', array_filter($this->files, 'is_file'));
        parent::tearDown();
    }

    /** @return array<string, array{string}> */
    public static function formats(): array
    {
        return ['xlsx' => ['Xlsx'], 'xls' => ['Xls']];
    }

    #[DataProvider('formats')]
    public function test_stats_import_updates_the_player(string $format): void
    {
        $player = Player::factory()->create();

        $this->import('/api/admin/players/import', $format, [
            ['slug', 'goals', 'xg'],
            [$player->slug, 7, 4.5],
            ['joueur-inconnu', 1, 1],
        ])
            ->assertOk()
            ->assertJsonPath('data.updated', 1)
            ->assertJsonPath('data.errors.0.slug', 'joueur-inconnu');

        $player->refresh();
        $this->assertSame(7, (int) $player->goals);
        $this->assertEqualsWithDelta(4.5, (float) $player->xg, 0.001);
    }

    #[DataProvider('formats')]
    public function test_appearances_import_reads_text_and_excel_dates(string $format): void
    {
        $player = Player::factory()->create();

        $this->import('/api/admin/players/appearances/import', $format, [
            ['slug', 'date', 'competition', 'opponent', 'minutes', 'goals'],
            [$player->slug, '2026-09-12', 'Pro League', 'KRC Genk', 90, 1],
            [$player->slug, Date::PHPToExcel(new \DateTime('2026-09-19')), 'Pro League', 'RSC Anderlecht', 75, 0],
        ])
            ->assertOk()
            ->assertJsonPath('data.created', 2)
            ->assertJsonPath('data.errors', []);

        $dates = Appearance::where('player_id', $player->id)->orderBy('match_date')->get()
            ->map(fn (Appearance $a) => substr((string) $a->match_date, 0, 10))->all();
        $this->assertSame(['2026-09-12', '2026-09-19'], $dates);
    }

    public function test_competition_is_optional_and_never_erased(): void
    {
        $player = Player::factory()->create();
        $url = '/api/admin/players/appearances/import';

        $this->import($url, 'Xlsx', [['slug', 'date', 'opponent', 'goals'], [$player->slug, '2026-09-12', 'KRC Genk', 1]])
            ->assertOk()->assertJsonPath('data.created', 1);
        $this->assertSame('', Appearance::sole()->competition);

        $this->import($url, 'Xlsx', [['slug', 'date', 'competition', 'opponent', 'notes'], [$player->slug, '2026-09-12', 'Pro League', 'KRC Genk', 'Bon match']])
            ->assertOk()->assertJsonPath('data.updated', 1);

        // Same match imported again without the optional columns.
        $this->import($url, 'Xlsx', [['slug', 'date', 'opponent', 'goals'], [$player->slug, '2026-09-12', 'KRC Genk', 2]])
            ->assertOk()->assertJsonPath('data.updated', 1);

        $match = Appearance::sole();
        $this->assertSame(['Pro League', 'Bon match', 2], [$match->competition, $match->notes, $match->goals]);
    }

    public function test_a_row_without_opponent_is_reported_and_the_rest_imported(): void
    {
        $player = Player::factory()->create();

        $this->import('/api/admin/players/appearances/import', 'Xlsx', [
            ['slug', 'date', 'opponent'],
            [$player->slug, '2026-09-12', ''],
            [$player->slug, '2026-09-19', 'RSC Anderlecht'],
        ])
            ->assertOk()
            ->assertJsonPath('data.created', 1)
            ->assertJsonPath('data.errors.0.row', 2)
            ->assertJsonPath('data.errors.0.reason', 'Missing opponent');
    }

    /** @param list<list<string|int|float>> $rows */
    private function import(string $url, string $format, array $rows): \Illuminate\Testing\TestResponse
    {
        $book = new Spreadsheet();
        $book->getActiveSheet()->fromArray($rows, null, 'A1', true);
        $this->files[] = $path = (string) tempnam(sys_get_temp_dir(), 'rf-import');
        IOFactory::createWriter($book, $format)->save($path);

        return $this->actingAs(User::factory()->admin()->create(), 'sanctum')->post($url, [
            'file' => new UploadedFile($path, 'import.'.strtolower($format), null, null, true),
        ], ['Accept' => 'application/json']);
    }
}
