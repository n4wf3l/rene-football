<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * The three formulas as validated by René on 20/12/2026 (Essentiel 200 €,
 * Performance 300 €, Élite 400 € per month, initial period of 3 months),
 * switched on so /accompagnement goes live. Also records when a family
 * accepted the support terms ("conditions générales d'accompagnement").
 * The slugs stay standard / premium / elite: they are internal.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('support_applications', function (Blueprint $table) {
            $table->timestamp('terms_accepted_at')->nullable()->after('guardian_consent_at');
        });

        $plans = [
            'standard' => [
                'name'           => 'Essentiel',
                'tagline'        => 'Pour les jeunes joueurs qui souhaitent bénéficier d\'un premier accompagnement structuré.',
                'price_amount'   => 200,
                'is_highlighted' => false,
                'sort_order'     => 1,
                'features'       => [
                    'Évaluation du profil sportif du joueur',
                    'Création et actualisation de sa fiche joueur',
                    'Suivi de son évolution sportive',
                    'Conseils et orientation sportive',
                    'Échanges périodiques avec les parents',
                    'Identification des axes d\'amélioration',
                ],
            ],
            'premium' => [
                'name'           => 'Performance',
                'tagline'        => 'Pour les joueurs qui souhaitent un suivi plus approfondi et une meilleure visibilité.',
                'price_amount'   => 300,
                'is_highlighted' => true,
                'sort_order'     => 2,
                'features'       => [
                    'Tous les services de la formule Essentiel',
                    'Suivi sportif individualisé',
                    'Analyse des performances et des besoins',
                    'Réalisation et amélioration du dossier sportif',
                    'Montage de vidéos de présentation par des professionnels',
                    'Publication et valorisation du profil sur les supports Renefootball',
                    'Recherche et identification d\'opportunités sportives adaptées',
                    'Échanges réguliers avec les parents',
                ],
            ],
            'elite' => [
                'name'           => 'Élite',
                'tagline'        => 'Pour les jeunes talents ayant des objectifs sportifs ambitieux et nécessitant un accompagnement renforcé.',
                'price_amount'   => 400,
                'is_highlighted' => false,
                'sort_order'     => 3,
                'features'       => [
                    'Tous les services de la formule Performance',
                    'Suivi individuel prioritaire',
                    'Analyse vidéo approfondie',
                    'Production régulière de contenus sportifs professionnels',
                    'Valorisation auprès du réseau de collaborateurs et de clubs',
                    'Identification d\'opportunités en Europe et à l\'international',
                    'Accompagnement dans la préparation des essais et détections',
                    'Coordination avec les parents et les intervenants sportifs',
                ],
            ],
        ];

        $now = now();
        foreach ($plans as $slug => $plan) {
            DB::table('support_plans')->updateOrInsert(['slug' => $slug], [
                'name'             => $plan['name'],
                'tagline'          => $plan['tagline'],
                'description'      => null,
                'price_amount'     => $plan['price_amount'],
                'price_period'     => 'month',
                'price_on_request' => false,
                'features'         => json_encode($plan['features'], JSON_UNESCAPED_UNICODE),
                'is_highlighted'   => $plan['is_highlighted'],
                'is_active'        => true,
                'sort_order'       => $plan['sort_order'],
                'updated_at'       => $now,
            ]);
            DB::table('support_plans')->where('slug', $slug)->whereNull('created_at')->update(['created_at' => $now]);
        }
    }

    public function down(): void
    {
        Schema::table('support_applications', function (Blueprint $table) {
            $table->dropColumn('terms_accepted_at');
        });
        DB::table('support_plans')->update(['is_active' => false]);
    }
};
