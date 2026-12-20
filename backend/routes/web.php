<?php

use App\Http\Controllers\PublicPageController;
use App\Models\Article;
use App\Models\Player;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

/**
 * The root route is reserved for a tiny API-only landing - this Laravel
 * instance is the API/PDF backend; the SPA lives on Vite (port 5173 in dev).
 * Blade is intentionally not used in the project (PdfController also renders
 * inline HTML instead of views).
 */
Route::get('/', function (Request $request) {
    // In production this backend URL should never leak internal wiring
    // (dev DB browser link, Vite port, API endpoint list) to visitors or
    // bots — return a minimal 404-equivalent instead. The API and the
    // public SPA are served from their own hosts.
    if (app()->environment('production')) {
        abort(404);
    }

    if ($request->expectsJson() || $request->wantsJson()) {
        return response()->json([
            'service' => 'rene-football-api',
            'status'  => 'ok',
            'docs'    => [
                'players'        => '/api/players',
                'admin_login'    => '/api/admin/login (POST)',
                'health'         => '/up',
            ],
        ]);
    }

    $frontendUrl = config('app.frontend_url', 'http://localhost:5173');
    $appUrl      = config('app.url');

    $html = <<<HTML
<!doctype html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <title>Rene Football - API</title>
    <meta name="robots" content="noindex">
    <style>
        :root { color-scheme: light dark; }
        body {
            font: 15px/1.55 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
            color: #18181b;
            background: #fafaf9;
            margin: 0;
            padding: 64px 24px;
            display: flex;
            justify-content: center;
        }
        @media (prefers-color-scheme: dark) {
            body { color: #f5f5f4; background: #0a0a0a; }
            .card { background: #18181b; border-color: rgba(245,245,244,0.08); }
            code { background: rgba(245,245,244,0.08); }
            a { color: #93c5fd; }
        }
        .card {
            max-width: 560px;
            width: 100%;
            background: #fff;
            border: 1px solid #e7e5e4;
            border-radius: 16px;
            padding: 32px;
            box-shadow: 0 20px 40px -20px rgba(0,0,0,0.08);
        }
        .badge {
            display: inline-block;
            font: 11px ui-monospace, SFMono-Regular, Menlo, monospace;
            text-transform: uppercase;
            letter-spacing: 0.18em;
            color: #1e40af;
            margin-bottom: 12px;
        }
        h1 { font-size: 28px; margin: 0 0 12px; letter-spacing: -0.02em; }
        p  { margin: 0 0 16px; color: #52525b; }
        @media (prefers-color-scheme: dark) { p { color: #a1a1aa; } }
        ul { padding-left: 18px; margin: 0; }
        li { margin: 6px 0; }
        code, a {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 13px;
        }
        code { background: #f5f5f4; padding: 2px 6px; border-radius: 4px; }
        a { color: #1e40af; text-decoration: none; }
        a:hover { text-decoration: underline; }
    </style>
</head>
<body>
    <div class="card">
        <span class="badge">René Football · API</span>
        <h1>Backend opérationnel.</h1>
        <p>Cette adresse sert l'API JSON et la génération PDF. L'interface utilisateur (SPA) tourne ailleurs.</p>
        <ul>
            <li>Frontend (dev) → <a href="{$frontendUrl}">{$frontendUrl}</a></li>
            <li>API roster → <a href="/api/players"><code>/api/players</code></a></li>
            <li>API health → <a href="/up"><code>/up</code></a></li>
            <li>DB browser local → <code>composer db</code> puis <a href="http://127.0.0.1:8080">127.0.0.1:8080</a></li>
        </ul>
    </div>
</body>
</html>
HTML;

    return response($html)->header('Content-Type', 'text/html; charset=utf-8');
});

/**
 * Dynamic sitemap.xml — enumerates every published player + article on top
 * of the 5 static top-level routes. Served at the domain root so both bots
 * and the robots.txt reference resolve here. Cached 1h to keep DB pressure
 * low: sitemaps rarely need to be fresher than that.
 *
 * Production tip: the frontend host must reverse-proxy /sitemap.xml to this
 * Laravel instance (nginx `location = /sitemap.xml { proxy_pass ... }`).
 * The static frontend/public/sitemap.xml is kept as a dev fallback so
 * `vite dev` still serves something at that URL.
 */
Route::get('/sitemap.xml', function () {
    // Hardcoded to the canonical prod URL so the sitemap advertises the same
    // origin as what's registered in Search Console, regardless of where the
    // Laravel instance is served from (dev / staging / preview).
    $base = 'https://renefootball.com';
    $now  = now()->toDateString();

    $urls = [
        ['loc' => "$base/",           'changefreq' => 'weekly',  'priority' => '1.0'],
        ['loc' => "$base/joueurs",    'changefreq' => 'weekly',  'priority' => '0.9'],
        ['loc' => "$base/a-propos",   'changefreq' => 'monthly', 'priority' => '0.8'],
        ['loc' => "$base/actualites", 'changefreq' => 'weekly',  'priority' => '0.8'],
        ['loc' => "$base/clubs",      'changefreq' => 'monthly', 'priority' => '0.8'],
        ['loc' => "$base/contact",    'changefreq' => 'monthly', 'priority' => '0.7'],
    ];

    // The support page exists only once a plan is switched on in the admin.
    if (\App\Models\SupportPlan::anyActive()) {
        $urls[] = ['loc' => "$base/accompagnement", 'changefreq' => 'monthly', 'priority' => '0.8'];
    }

    // Individual player profiles.
    Player::where('is_published', true)
        ->orderBy('slug')
        ->get(['slug', 'updated_at'])
        ->each(function (Player $p) use (&$urls, $base) {
            $urls[] = [
                'loc'        => "$base/joueurs/".$p->slug,
                'lastmod'    => optional($p->updated_at)->toDateString(),
                'changefreq' => 'weekly',
                'priority'   => '0.7',
            ];
        });

    // Individual article pages.
    Article::where('is_published', true)
        ->orderByDesc('published_at')
        ->get(['slug', 'updated_at', 'published_at'])
        ->each(function (Article $a) use (&$urls, $base) {
            $urls[] = [
                'loc'        => "$base/actualites/".$a->slug,
                'lastmod'    => optional($a->updated_at ?? $a->published_at)->toDateString(),
                'changefreq' => 'monthly',
                'priority'   => '0.6',
            ];
        });

    $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n"
        .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
    foreach ($urls as $u) {
        $xml .= '  <url>'."\n";
        $xml .= '    <loc>'.htmlspecialchars($u['loc'], ENT_XML1).'</loc>'."\n";
        if (! empty($u['lastmod'])) {
            $xml .= '    <lastmod>'.$u['lastmod'].'</lastmod>'."\n";
        }
        $xml .= '    <changefreq>'.$u['changefreq'].'</changefreq>'."\n";
        $xml .= '    <priority>'.$u['priority'].'</priority>'."\n";
        $xml .= '  </url>'."\n";
    }
    $xml .= '</urlset>'."\n";

    return response($xml, 200, [
        'Content-Type'  => 'application/xml; charset=utf-8',
        'Cache-Control' => 'public, max-age=3600',
        'X-Robots-Tag'  => 'noindex',
        'X-Generated-At' => $now,
    ]);
})->withoutMiddleware('web'); // no session or CSRF cookie on public responses

/**
 * Public uploads (player photos, article covers, clips, partner logos, staff
 * portraits, presentation PDFs). Hostinger shared hosting disables symlink(),
 * so `public_html/storage` can never point at storage/app/public and the
 * .htaccess forwards /storage/* here instead. Locally `storage:link` still
 * serves the files before this route is reached.
 *
 * Only the media folders below are exposed — anything else that may sit on
 * the public disk (e.g. legacy CV uploads) stays unreachable.
 */
Route::get('/storage/{path}', function (string $path) {
    $folders = ['articles', 'clips', 'partners', 'players', 'presentations', 'staff'];
    $top = explode('/', $path, 2)[0];
    if (! in_array($top, $folders, true) || str_contains($path, '..') || str_contains($path, "\0")) {
        abort(404);
    }
    $disk = Storage::disk('public');
    if (! $disk->exists($path)) {
        abort(404);
    }

    return $disk->response($path, null, [
        'Cache-Control' => 'public, max-age=2592000',
    ]);
})->where('path', '.+')->withoutMiddleware('web');

/**
 * Serve robots.txt from Laravel so we control the sitemap URL and Disallow
 * rules in one place. The frontend/public/robots.txt is a dev-only fallback.
 */
Route::get('/robots.txt', function () {
    $base = 'https://renefootball.com';
    $body = <<<TXT
# Rene Football - crawler policy.
User-agent: *
Allow: /

Disallow: /admin
Disallow: /admin/*
Disallow: /api/
Disallow: /p/
Disallow: /q/

Sitemap: {$base}/sitemap.xml
TXT;

    return response($body, 200, [
        'Content-Type'  => 'text/plain; charset=utf-8',
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->withoutMiddleware('web');

/*
 * Public pages of the SPA, served with their own title, description, image
 * and schema.org data (see PublicPageController). Apache sends these paths
 * here for every visitor; the home page stays the static index.html.
 *
 * Like the other public routes above, they run without the 'web' group: no
 * session, no CSRF cookie - visitors of the public site get no cookie.
 */
Route::withoutMiddleware('web')->group(function () {
    Route::get('/{page}', [PublicPageController::class, 'page'])
        ->where('page', 'joueurs|actualites|a-propos|accompagnement|clubs|contact|mentions-legales|confidentialite|cookies');
    Route::get('/actualites/{slug}', [PublicPageController::class, 'article'])->where('slug', '[A-Za-z0-9-]+');
    Route::get('/joueurs/{slug}', [PublicPageController::class, 'player'])->where('slug', '[A-Za-z0-9-]+');
});
