<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Content migration: the news article announcing the new "Clubs" offer
 * (commercial development and partnerships for clubs, see /clubs), written
 * from René's text of 20/12/2026.
 *
 * Created as a draft with no cover: the agency adds René's photo in the
 * admin, then publishes it there, which also posts the usual "Article
 * publié" message on Telegram.
 *
 * Idempotent (created once) and skipped under tests.
 */
return new class extends Migration
{
    private const SLUG = 'renefootball-accompagne-les-clubs-developpement-commercial';

    public function up(): void
    {
        if (app()->environment('testing')) return;
        if (DB::table('articles')->where('slug', self::SLUG)->exists()) return;

        $content = implode("\n\n", [
            'Après plus de quinze ans au service des joueurs, Renefootball élargit son activité aux clubs. L\'agence les accompagne désormais dans l\'identification et le développement d\'opportunités commerciales et stratégiques.',
            '## Un rôle de facilitateur et d\'apporteur d\'affaires',
            'Grâce à son réseau de contacts et à sa connaissance de l\'environnement footballistique international, Renefootball met en relation les clubs avec les bons interlocuteurs :',
            implode("\n", [
                '- des investisseurs et des partenaires commerciaux ;',
                '- des sponsors et des opportunités de financement ;',
                '- des entreprises et des acteurs du secteur sportif, pour des partenariats stratégiques.',
            ]),
            'L\'agence facilite aussi les négociations et les relations commerciales, et identifie des opportunités de développement sportif et économique.',
            '## Des passerelles entre l\'Europe et l\'Afrique',
            'Renefootball crée des passerelles commerciales entre les marchés européens et africains, au profit des clubs des deux continents.',
            '> **Notre mission** : créer des connexions stratégiques, développer des partenariats durables et générer de nouvelles opportunités pour les clubs de football.',
            'Vous représentez un club et avez un projet de partenariat ? Découvrez notre offre sur la [page Clubs](/clubs) ou [contactez-nous](/contact?reason=club&interest=partnership).',
        ]);

        DB::table('articles')->insert([
            'slug'         => self::SLUG,
            'title'        => 'Renefootball accompagne désormais les clubs dans leur développement commercial',
            'excerpt'      => 'Partenaires, sponsors, investisseurs : Renefootball met son réseau au service des clubs de football pour créer de nouvelles opportunités, en Europe comme en Afrique.',
            'content'      => $content,
            'category'     => 'Agence',
            'cover_url'    => null,
            'featured'     => false,
            'player_id'    => null,
            'is_published' => false,
            'published_at' => null,
            'created_at'   => now(),
            'updated_at'   => now(),
        ]);
    }

    public function down(): void
    {
        if (app()->environment('testing')) return;

        // Only removes the article if it is still the untouched draft.
        DB::table('articles')->where('slug', self::SLUG)->where('is_published', false)->whereNull('cover_url')->delete();
    }
};
