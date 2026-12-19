<?php

namespace App\Support\Questionnaires;

/**
 * Questionnaires sent to the agency through a private link + code, to choose
 * what to build next. Content is the agency's working language (French), like
 * other data; only the page chrome is translated.
 *
 * Question types:
 *  - multi  : several options can be ticked          -> string[]
 *  - single : one option                             -> string
 *  - matrix : rows x columns of check boxes          -> {row: column[]}
 *  - fields : a few short text inputs                -> {field: string}
 *  - text   : one free text (long = textarea)        -> string
 */
final class QuestionnaireTemplates
{
    public static function exists(string $key): bool
    {
        return isset(self::all()[$key]);
    }

    public static function get(string $key): ?array
    {
        return self::all()[$key] ?? null;
    }

    /** @return array<string, array{title: string, intro: string, sections: array}> */
    public static function all(): array
    {
        return [
            'accompagnement' => self::accompagnement(),
        ];
    }

    /** @param array<int, string> $labels */
    private static function opts(array $labels): array
    {
        return array_map(fn ($id, $label) => ['id' => $id, 'label' => $label], array_keys($labels), $labels);
    }

    private static function accompagnement(): array
    {
        $formulas = ['standard' => 'Standard', 'premium' => 'Premium', 'elite' => 'Elite'];

        return [
            'title' => 'Accompagnement : ce que vous voulez',
            'intro' => "Cochez tout ce que vous voulez pour l'accompagnement des jeunes joueurs. Rien n'est obligatoire : laissez vide ce qui ne vous intéresse pas. Vos réponses sont enregistrées au fur et à mesure, et à l'envoi elles deviennent directement la liste de ce qu'on développe.",
            'sections' => [
                [
                    'id' => 'formules',
                    'title' => 'Les formules',
                    'questions' => [
                        ['id' => 'formulas_count', 'type' => 'single', 'label' => 'Combien de formules voulez-vous proposer ?', 'options' => self::opts([
                            'one' => 'Une seule formule',
                            'two' => 'Deux formules',
                            'three' => 'Trois formules (Standard, Premium, Elite)',
                            'four' => 'Quatre formules ou plus',
                        ])],
                        ['id' => 'formula_names', 'type' => 'fields', 'label' => 'Les noms des formules', 'help' => 'Laissez vide pour garder Standard, Premium et Elite.', 'fields' => [
                            ['id' => 'standard', 'label' => 'Formule 1', 'placeholder' => 'Standard'],
                            ['id' => 'premium', 'label' => 'Formule 2', 'placeholder' => 'Premium'],
                            ['id' => 'elite', 'label' => 'Formule 3', 'placeholder' => 'Elite'],
                        ]],
                        ['id' => 'pricing', 'type' => 'fields', 'label' => 'Le prix de chaque formule', 'fields' => [
                            ['id' => 'standard', 'label' => 'Standard', 'placeholder' => 'ex. 90 € par mois'],
                            ['id' => 'premium', 'label' => 'Premium', 'placeholder' => 'ex. 190 € par mois'],
                            ['id' => 'elite', 'label' => 'Elite', 'placeholder' => 'ex. sur demande'],
                        ]],
                        ['id' => 'billing_period', 'type' => 'multi', 'label' => 'Comment les familles paient ?', 'options' => self::opts([
                            'month' => 'Chaque mois',
                            'season' => 'Par saison',
                            'year' => 'Par an',
                            'once' => 'Un paiement unique',
                            'choice' => 'Au choix de la famille',
                        ])],
                        ['id' => 'price_display', 'type' => 'single', 'label' => 'Les prix sur le site', 'options' => self::opts([
                            'public' => 'Affichés pour toutes les formules',
                            'on_request' => '« Sur demande » pour toutes les formules',
                            'mixed' => 'Affichés, sauf pour la formule la plus haute',
                        ])],
                        ['id' => 'commitment', 'type' => 'multi', 'label' => 'Engagement et réductions', 'options' => self::opts([
                            'season_min' => 'Engagement minimum d\'une saison',
                            'monthly_cancel' => 'Sans engagement, arrêt possible chaque mois',
                            'trial' => 'Premier rendez-vous ou premier mois offert',
                            'siblings' => 'Réduction pour les frères et sœurs',
                            'annual_discount' => 'Réduction si la famille paie l\'année d\'un coup',
                        ])],
                    ],
                ],
                [
                    'id' => 'contenu',
                    'title' => 'Ce que contient chaque formule',
                    'questions' => [
                        ['id' => 'services', 'type' => 'matrix', 'label' => 'Cochez, pour chaque formule, ce qu\'elle comprend', 'columns' => self::opts($formulas), 'rows' => self::opts([
                            'kickoff' => 'Entretien de départ avec le joueur et sa famille',
                            'video_review' => 'Analyse vidéo de matchs',
                            'written_report' => 'Rapport de progression écrit',
                            'plan' => 'Plan de progression individuel, avec objectifs',
                            'meetings' => 'Rendez-vous de suivi (visio ou sur place)',
                            'whatsapp' => 'Contact direct avec l\'agent sur WhatsApp',
                            'scouting_advice' => 'Conseils pour les détections et les tournois',
                            'trials' => 'Organisation d\'essais en club',
                            'club_intros' => 'Mise en relation avec des clubs',
                            'pdf' => 'Fiche PDF de présentation pour les recruteurs',
                            'highlights' => 'Montage vidéo des temps forts',
                            'site_profile' => 'Profil visible sur le site Rene Football',
                            'physical' => 'Préparation physique (avec un partenaire)',
                            'mental' => 'Préparation mentale (avec un partenaire)',
                            'nutrition' => 'Conseils nutrition (avec un partenaire)',
                            'school' => 'Suivi scolaire et double projet',
                            'match_presence' => 'Présence de l\'agent à des matchs',
                            'social' => 'Conseils image et réseaux sociaux',
                            'legal' => 'Relecture de contrats et conseils juridiques',
                            'mandate_priority' => 'Priorité pour passer « sous mandat »',
                        ])],
                        ['id' => 'frequency', 'type' => 'fields', 'label' => 'À quel rythme pour chaque formule ?', 'help' => 'Bilans, rendez-vous, rapports…', 'fields' => [
                            ['id' => 'standard', 'label' => 'Standard', 'placeholder' => 'ex. un bilan par trimestre'],
                            ['id' => 'premium', 'label' => 'Premium', 'placeholder' => 'ex. un bilan par mois'],
                            ['id' => 'elite', 'label' => 'Elite', 'placeholder' => 'ex. suivi chaque semaine'],
                        ]],
                    ],
                ],
                [
                    'id' => 'paiement',
                    'title' => 'Paiement et contrat',
                    'questions' => [
                        ['id' => 'payment', 'type' => 'multi', 'label' => 'Qu\'est-ce qu\'il faut ?', 'options' => self::opts([
                            'card_subscription' => 'Paiement en ligne par carte, prélevé automatiquement',
                            'bank_transfer' => 'Virement bancaire sur facture',
                            'auto_invoice' => 'Facture PDF créée automatiquement',
                            'reminders' => 'Relances automatiques en cas de retard de paiement',
                            'e_sign' => 'Contrat d\'accompagnement signé en ligne',
                            'terms' => 'Conditions générales à accepter à l\'inscription',
                            'withdrawal' => 'Droit de rétractation de 14 jours expliqué',
                        ])],
                        ['id' => 'pay_moment', 'type' => 'single', 'label' => 'Quand la famille paie ?', 'options' => self::opts([
                            'after_call' => 'Après notre appel, quand on a accepté le joueur (comme aujourd\'hui)',
                            'at_signup' => 'Directement à l\'inscription',
                            'depends' => 'Ça dépend de la formule',
                        ])],
                    ],
                ],
                [
                    'id' => 'inscription',
                    'title' => 'Le formulaire d\'inscription',
                    'questions' => [
                        ['id' => 'signup_fields', 'type' => 'multi', 'label' => 'Quelles informations en plus demander ?', 'help' => 'Aujourd\'hui : formule, nom, date de naissance, nationalité, club, poste, lien vidéo, message et coordonnées.', 'options' => self::opts([
                            'height_weight' => 'Taille et poids',
                            'foot' => 'Pied fort',
                            'level' => 'Niveau ou division actuelle',
                            'years' => 'Années de pratique',
                            'school' => 'École et classe',
                            'goals' => 'Objectifs du joueur',
                            'video_upload' => 'Envoi de vidéos en fichier',
                            'cv' => 'Envoi d\'un CV sportif',
                            'call_slot' => 'Choix d\'un créneau pour le premier appel',
                            'source' => 'Comment la famille a connu l\'agence',
                        ])],
                    ],
                ],
                [
                    'id' => 'famille',
                    'title' => 'Un espace en ligne pour la famille',
                    'questions' => [
                        ['id' => 'family_space', 'type' => 'multi', 'label' => 'Qu\'est-ce que la famille doit pouvoir faire ?', 'options' => self::opts([
                            'account' => 'Avoir un compte pour le joueur et ses parents',
                            'reports' => 'Lire les bilans et rapports',
                            'calendar' => 'Voir le calendrier des rendez-vous et des détections',
                            'documents' => 'Retrouver les documents (contrat, factures)',
                            'messages' => 'Écrire à l\'agence depuis l\'espace',
                            'send_videos' => 'Envoyer des vidéos à l\'agence',
                            'email_notif' => 'Recevoir des notifications par email',
                            'sms_notif' => 'Recevoir des notifications par WhatsApp ou SMS',
                            'none' => 'Pas d\'espace famille pour l\'instant',
                        ])],
                    ],
                ],
                [
                    'id' => 'agence',
                    'title' => 'Le suivi côté agence',
                    'questions' => [
                        ['id' => 'admin_tools', 'type' => 'multi', 'label' => 'Dans le back-office, il faut…', 'options' => self::opts([
                            'player_type' => 'Distinguer les joueurs « sous mandat » et « accompagnés »',
                            'create_from_request' => 'Créer la fiche joueur depuis une demande acceptée',
                            'dates' => 'Formule, date de début et date de fin sur chaque fiche',
                            'renewal' => 'Être prévenu avant la fin d\'un accompagnement',
                            'history' => 'Un historique des rendez-vous et des notes',
                            'progress' => 'Les objectifs et la progression du joueur',
                            'to_mandate' => 'Passer un accompagné « sous mandat » en un clic',
                            'revenue' => 'Le chiffre d\'affaires du mois et le nombre d\'accompagnés',
                            'export' => 'Exporter la liste des accompagnés en Excel',
                            'telegram' => 'Alertes Telegram (nouvelle demande, renouvellement)',
                            'coaches' => 'Assigner un agent ou un coach à chaque joueur',
                        ])],
                    ],
                ],
                [
                    'id' => 'site',
                    'title' => 'Sur le site public',
                    'questions' => [
                        ['id' => 'site_content', 'type' => 'multi', 'label' => 'À ajouter sur la page Accompagnement', 'options' => self::opts([
                            'testimonials' => 'Témoignages de familles',
                            'faq' => 'Questions fréquentes',
                            'media' => 'Photos et vidéos de séances',
                            'comparison' => 'Tableau comparatif détaillé des formules',
                            'whatsapp_button' => 'Bouton pour écrire sur WhatsApp',
                            'home_block' => 'Un bloc sur la page d\'accueil',
                            'launch_article' => 'Un article d\'actualité pour le lancement',
                        ])],
                    ],
                ],
                [
                    'id' => 'priorites',
                    'title' => 'Priorités',
                    'questions' => [
                        ['id' => 'priorities', 'type' => 'multi', 'label' => 'Qu\'est-ce qui est le plus urgent ?', 'help' => 'Cochez au plus trois choses.', 'max' => 3, 'options' => self::opts([
                            'formulas' => 'Remplir les formules et ouvrir la page',
                            'payment' => 'Le paiement en ligne',
                            'contract' => 'Le contrat et les factures',
                            'family' => 'L\'espace famille',
                            'admin' => 'Le suivi côté agence',
                            'signup' => 'Un formulaire d\'inscription plus complet',
                            'site' => 'Le contenu de la page (témoignages, FAQ…)',
                        ])],
                        ['id' => 'launch_date', 'type' => 'text', 'label' => 'Une date de lancement souhaitée ?', 'placeholder' => 'ex. début janvier'],
                        ['id' => 'notes', 'type' => 'text', 'long' => true, 'label' => 'Une autre idée, une remarque ?', 'placeholder' => 'Écrivez librement…'],
                    ],
                ],
            ],
        ];
    }

    /**
     * Keeps only answers that match the template (known questions, known
     * options, short strings). Anything else is dropped silently.
     */
    public static function sanitize(array $template, array $answers): array
    {
        $clean = [];
        foreach ($template['sections'] as $section) {
            foreach ($section['questions'] as $q) {
                $a = $answers[$q['id']] ?? null;
                if ($a === null) continue;
                $value = match ($q['type']) {
                    'multi' => self::pick((array) $a, array_column($q['options'], 'id'), $q['max'] ?? null),
                    'single' => is_string($a) && in_array($a, array_column($q['options'], 'id'), true) ? $a : null,
                    'matrix' => self::matrix((array) $a, array_column($q['rows'], 'id'), array_column($q['columns'], 'id')),
                    'fields' => self::fields((array) $a, array_column($q['fields'], 'id')),
                    'text' => is_string($a) && trim($a) !== '' ? mb_substr(trim($a), 0, empty($q['long']) ? 300 : 5000) : null,
                    default => null,
                };
                if ($value !== null && $value !== []) {
                    $clean[$q['id']] = $value;
                }
            }
        }
        return $clean;
    }

    private static function pick(array $values, array $allowed, ?int $max): array
    {
        $out = array_values(array_intersect($allowed, array_filter($values, 'is_string')));
        return $max ? array_slice($out, 0, $max) : $out;
    }

    private static function matrix(array $values, array $rows, array $cols): array
    {
        $out = [];
        foreach ($rows as $row) {
            $picked = self::pick((array) ($values[$row] ?? []), $cols, null);
            if ($picked) $out[$row] = $picked;
        }
        return $out;
    }

    private static function fields(array $values, array $ids): array
    {
        $out = [];
        foreach ($ids as $id) {
            $v = $values[$id] ?? null;
            if (is_string($v) && trim($v) !== '') $out[$id] = mb_substr(trim($v), 0, 200);
        }
        return $out;
    }

    /** The answers as a Markdown brief, section by section, ready to build from. */
    public static function brief(array $template, array $answers, string $who): string
    {
        $lines = ['# '.$template['title'], '', "Réponses de {$who}.", ''];
        $empty = true;

        foreach ($template['sections'] as $section) {
            $block = [];
            foreach ($section['questions'] as $q) {
                $a = $answers[$q['id']] ?? null;
                if ($a === null || $a === [] || $a === '') continue;
                switch ($q['type']) {
                    case 'multi':
                        $map = array_column($q['options'], 'label', 'id');
                        $block[] = '**'.$q['label'].'**';
                        foreach ($a as $id) $block[] = '- '.$map[$id];
                        break;
                    case 'single':
                        $map = array_column($q['options'], 'label', 'id');
                        $block[] = '**'.$q['label'].'** '.$map[$a];
                        break;
                    case 'fields':
                        $map = array_column($q['fields'], 'label', 'id');
                        $block[] = '**'.$q['label'].'**';
                        foreach ($a as $id => $v) $block[] = '- '.$map[$id].' : '.$v;
                        break;
                    case 'matrix':
                        $rows = array_column($q['rows'], 'label', 'id');
                        $cols = array_column($q['columns'], 'label', 'id');
                        $block[] = '**'.$q['label'].'**';
                        foreach ($cols as $colId => $colLabel) {
                            $in = [];
                            foreach ($a as $rowId => $picked) {
                                if (in_array($colId, $picked, true)) $in[] = $rows[$rowId];
                            }
                            if ($in) {
                                $block[] = '- '.$colLabel.' : '.implode(' ; ', $in);
                            }
                        }
                        break;
                    case 'text':
                        $block[] = '**'.$q['label'].'** '.$a;
                        break;
                }
                $block[] = '';
            }
            if ($block) {
                $empty = false;
                $lines[] = '## '.$section['title'];
                $lines[] = '';
                array_push($lines, ...$block);
            }
        }

        if ($empty) {
            $lines[] = '_Aucune case cochée._';
        }

        return rtrim(implode("\n", $lines))."\n";
    }
}
