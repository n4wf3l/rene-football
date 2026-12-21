<?php

use App\Http\Controllers\Api\Admin\AdminPartnerController;
use App\Http\Controllers\Api\Admin\AdminSettingsController;
use App\Http\Controllers\Api\Admin\AdminAnalyticsController;
use App\Http\Controllers\Api\Admin\AdminAppearanceController;
use App\Http\Controllers\Api\Admin\AdminArticleController;
use App\Http\Controllers\Api\Admin\AdminMemberController;
use App\Http\Controllers\Api\Admin\AdminClipController;
use App\Http\Controllers\Api\Admin\AdminBenchmarkController;
use App\Http\Controllers\Api\Admin\AdminContactSubmissionController;
use App\Http\Controllers\Api\Admin\AdminPlayerController;
use App\Http\Controllers\Api\Admin\AdminPresentationController;
use App\Http\Controllers\Api\Admin\AdminQuestionnaireController;
use App\Http\Controllers\Api\Admin\AdminStaffController;
use App\Http\Controllers\Api\Admin\AdminSupportController;
use App\Http\Controllers\Api\Admin\Scouting\ClubDnaProfileController as ScoutingClubDnaProfileController;
use App\Http\Controllers\Api\Admin\Scouting\FootballMatchController;
use App\Http\Controllers\Api\Admin\Scouting\PlayerAliasController as ScoutingPlayerAliasController;
use App\Http\Controllers\Api\Admin\Scouting\PlayerRiskController as ScoutingPlayerRiskController;
use App\Http\Controllers\Api\Admin\Scouting\PlayerSourceController as ScoutingPlayerSourceController;
use App\Http\Controllers\Api\Admin\Scouting\QuickObservationController;
use App\Http\Controllers\Api\Admin\Scouting\RecruitmentNeedController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutAssignmentController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutingDashboardController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutingInboxController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutProspectController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutWorkspaceController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutingIntelligenceController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutingPlayerController;
use App\Http\Controllers\Api\Admin\Scouting\ScoutingReportController;
use App\Http\Controllers\Api\Admin\Scouting\ShortlistController;
use App\Http\Controllers\Api\AnalysisController;
use App\Http\Controllers\Api\ArticleController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\MaintenanceController;
use App\Http\Controllers\Api\PdfController;
use App\Http\Controllers\Api\PartnerController;
use App\Http\Controllers\Api\PasswordResetController;
use App\Http\Controllers\Api\PlayerController;
use App\Http\Controllers\Api\PresentationController;
use App\Http\Controllers\Api\QuestionnaireController;
use App\Http\Controllers\Api\SettingsController;
use App\Http\Controllers\Api\StaffController;
use App\Http\Controllers\Api\SupportController;
use App\Http\Controllers\Api\TrackController;
use Illuminate\Support\Facades\Route;

// --- Public ---
// Login is rate-limited to slow down brute-force attempts. 10 attempts per
// minute is roomy for a legitimate typo-loop but hard-caps automated tools.
// The named limiter (`login`) also throttles by email (see AppServiceProvider)
// so a shared NAT doesn't lock everyone out.
Route::post('/admin/login', [AuthController::class, 'login'])
    ->middleware('throttle:login');

// Forgotten password: emailed single-use link, then a new password.
Route::post('/admin/forgot-password', [PasswordResetController::class, 'forgot'])
    ->middleware('throttle:5,1');
Route::post('/admin/reset-password', [PasswordResetController::class, 'reset'])
    ->middleware('throttle:10,1');

Route::get('/players', [PlayerController::class, 'index']);
Route::get('/players/{slug}', [PlayerController::class, 'show']);
Route::get('/players/{player:slug}/pdf', [PdfController::class, 'playerProfile']);

Route::get('/articles', [ArticleController::class, 'index']);
Route::get('/articles/{slug}', [ArticleController::class, 'show']);

Route::get('/staff', [StaffController::class, 'index']);
Route::get('/partners', [PartnerController::class, 'index']);
Route::get('/settings', [SettingsController::class, 'show']);

Route::get('/players/{player:slug}/presentations', [PresentationController::class, 'indexForPlayer']);
Route::get('/presentations/{token}',               [PresentationController::class, 'show']);
Route::get('/presentations/{token}/meta',          [PresentationController::class, 'meta']);

// Anonymous page-view counter (see TrackController). 60 hits/min per IP is
// far above any human browsing pace.
Route::post('/track/view', [TrackController::class, 'view'])
    ->middleware('throttle:60,1');

// Private questionnaires (/q/{token}): questions and answers need the code.
// 10 code tries a minute per address; saving happens as the person ticks.
Route::get('/questionnaires/{token}', [QuestionnaireController::class, 'show']);
Route::post('/questionnaires/{token}/open', [QuestionnaireController::class, 'open'])
    ->middleware('throttle:10,1');
Route::post('/questionnaires/{token}/answers', [QuestionnaireController::class, 'save'])
    ->middleware('throttle:60,1');

// Paid support ("accompagnement"): active plans + sign-up requests.
Route::get('/support/plans', [SupportController::class, 'plans']);
Route::post('/support/applications', [SupportController::class, 'apply'])
    ->middleware('throttle:5,1');

Route::post('/contact', [ContactController::class, 'store'])
    ->middleware('throttle:5,1');

// Signed CV download. Reachable only through a temporary URL minted by
// AdminContactSubmissionController::cvLink() — the `signed` middleware
// validates the signature and its 15-min expiry. Public route without
// Sanctum so admins can open the link in a fresh tab.
Route::get('/contact-submissions/{submission}/cv', [ContactController::class, 'downloadCv'])
    ->middleware('signed')
    ->name('contact.cv.download');

// --- Maintenance endpoints (Hostinger shared, no SSH) ---
// Protected by X-Maint-Secret header (shared with .env MAINT_SECRET).
// `bootstrap` runs migrations + optional admin seed + storage symlink,
// `cron/purge` is hit by Hostinger Cron Jobs daily (replaces schedule:run),
// `cron/birthdays` too, each morning (Telegram birthday messages),
// `health` is open and used by uptime monitors.
Route::post('/_maintenance/bootstrap',   [MaintenanceController::class, 'bootstrap']);
Route::post('/_maintenance/cron/purge',  [MaintenanceController::class, 'cronPurge']);
Route::post('/_maintenance/cron/birthdays', [MaintenanceController::class, 'cronBirthdays']);
Route::get('/_maintenance/health',       [MaintenanceController::class, 'health']);

// Telegram bot updates (joins / departures of the agency channel). Checked
// with the secret header Telegram sends back, see TelegramWebhookController.
Route::post('/telegram/webhook', [\App\Http\Controllers\Api\TelegramWebhookController::class, 'handle'])
    ->middleware('throttle:120,1');

// --- Authenticated admin ---
Route::middleware(['auth:sanctum', 'admin'])->prefix('admin')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);

    Route::get('/analytics', [AdminAnalyticsController::class, 'overview']);
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/password', [AuthController::class, 'changePassword']);
    Route::post('/telegram-link', [AuthController::class, 'telegramLink']);

    Route::get('/players', [AdminPlayerController::class, 'index']);
    Route::post('/players', [AdminPlayerController::class, 'store']);
    Route::post('/players/import', [AdminPlayerController::class, 'importStats']);
    // Images of the player editor (logos, portrait, gallery, career): the
    // file is stored right away and its URL goes into the form. Declared
    // before /players/{player:slug} so "assets" is never read as a slug.
    Route::post('/players/assets', [AdminPlayerController::class, 'uploadAsset']);
    Route::get('/players/import/template', [AdminPlayerController::class, 'statsTemplate']);
    Route::post('/players/appearances/import', [AdminPlayerController::class, 'importAppearances']);
    Route::get('/players/appearances/template', [AdminPlayerController::class, 'appearancesTemplate']);
    Route::get('/players/{player:slug}/analysis-report', [AdminPlayerController::class, 'analysisReport'])
        ->middleware('role:superadmin,analyst');
    Route::get('/players/{player:slug}', [AdminPlayerController::class, 'show']);
    Route::put('/players/{player:slug}', [AdminPlayerController::class, 'update']);
    Route::patch('/players/{player:slug}', [AdminPlayerController::class, 'update']);
    // POST alias for multipart updates (browsers can't natively send files via PUT
    // without method spoofing - keeping the alias avoids any spoofing dance).
    Route::post('/players/{player:slug}', [AdminPlayerController::class, 'update']);
    Route::delete('/players/{player:slug}', [AdminPlayerController::class, 'destroy']);

    // Match appearances - nested under a player.
    Route::get('/players/{player:slug}/appearances',                   [AdminAppearanceController::class, 'index']);
    Route::post('/players/{player:slug}/appearances',                  [AdminAppearanceController::class, 'store']);
    Route::put('/players/{player:slug}/appearances/{appearance}',      [AdminAppearanceController::class, 'update']);
    Route::patch('/players/{player:slug}/appearances/{appearance}',    [AdminAppearanceController::class, 'update']);
    Route::delete('/players/{player:slug}/appearances/{appearance}',   [AdminAppearanceController::class, 'destroy']);

    // Annotated frame clips - only PNGs and metadata, no video files server-side.
    Route::get('/clips',                                      [AdminClipController::class, 'indexAll']);
    Route::get('/players/{player:slug}/clips',                [AdminClipController::class, 'index']);
    Route::post('/players/{player:slug}/clips',               [AdminClipController::class, 'store']);
    Route::post('/players/{player:slug}/clips/{clip}',        [AdminClipController::class, 'update']); // multipart-friendly alias
    Route::put('/players/{player:slug}/clips/{clip}',         [AdminClipController::class, 'update']);
    Route::delete('/players/{player:slug}/clips/{clip}',      [AdminClipController::class, 'destroy']);

    // Data analyse: superadmin and data analyst only.
    Route::middleware('role:superadmin,analyst')->group(function () {
        Route::get('/analysis/metrics',              [AnalysisController::class, 'metrics']);
        Route::get('/analysis/percentiles',          [AnalysisController::class, 'percentiles']);
        Route::get('/analysis/benchmarks',           [AnalysisController::class, 'benchmarks']);
        Route::get('/analysis/benchmark/{slug}',     [AnalysisController::class, 'benchmark']);

        // Editable benchmark table (position × age tier × metric).
        Route::get('/benchmarks',                    [AdminBenchmarkController::class, 'index']);
        Route::post('/benchmarks',                   [AdminBenchmarkController::class, 'upsert']);
        Route::delete('/benchmarks/{benchmark}',     [AdminBenchmarkController::class, 'destroy']);
        Route::post('/benchmarks/reset',             [AdminBenchmarkController::class, 'reset']);
    });

    // Back-office members: superadmin only.
    Route::middleware('role:superadmin')->group(function () {
        Route::get('/members',                       [AdminMemberController::class, 'index']);
        Route::post('/members',                      [AdminMemberController::class, 'store']);
        Route::patch('/members/{member}',            [AdminMemberController::class, 'update']);
        Route::delete('/members/{member}',           [AdminMemberController::class, 'destroy']);
        Route::post('/members/{member}/invitation',  [AdminMemberController::class, 'invite']);
        Route::post('/members/{member}/temporary-password', [AdminMemberController::class, 'temporaryPassword']);
    });

    // Private questionnaires: link + code to send, answers as a brief.
    Route::get('/questionnaires',                    [AdminQuestionnaireController::class, 'index']);
    Route::post('/questionnaires',                   [AdminQuestionnaireController::class, 'store']);
    Route::post('/questionnaires/{questionnaire}/code', [AdminQuestionnaireController::class, 'resetCode']);
    Route::delete('/questionnaires/{questionnaire}', [AdminQuestionnaireController::class, 'destroy']);

    // Paid support: sign-up requests and the formulas of /accompagnement.
    Route::get('/support/applications',                  [AdminSupportController::class, 'applications']);
    Route::patch('/support/applications/{application}',  [AdminSupportController::class, 'updateApplication']);
    Route::delete('/support/applications/{application}', [AdminSupportController::class, 'destroyApplication']);
    Route::get('/support/plans',                         [AdminSupportController::class, 'plans']);
    Route::put('/support/plans',                         [AdminSupportController::class, 'updatePlans']);

    // Public contact wizard inbox: confidential, the founder only (not even superadmins).
    Route::middleware('role:fondateur')->group(function () {
        Route::get('/contact-submissions',                       [AdminContactSubmissionController::class, 'index']);
        Route::get('/contact-submissions/{submission}',          [AdminContactSubmissionController::class, 'show']);
        Route::get('/contact-submissions/{submission}/cv-link',  [AdminContactSubmissionController::class, 'cvLink']);
        Route::patch('/contact-submissions/{submission}/status', [AdminContactSubmissionController::class, 'updateStatus']);
        Route::delete('/contact-submissions/{submission}',       [AdminContactSubmissionController::class, 'destroy']);
    });

    // Articles (news CMS) - multipart-friendly POST aliases for updates so the
    // browser can send cover/gallery files without _method spoofing dance.
    Route::get('/articles',                       [AdminArticleController::class, 'index']);
    Route::post('/articles',                      [AdminArticleController::class, 'store']);
    Route::get('/articles/{article:slug}',        [AdminArticleController::class, 'show']);
    Route::put('/articles/{article:slug}',        [AdminArticleController::class, 'update']);
    Route::patch('/articles/{article:slug}',      [AdminArticleController::class, 'update']);
    Route::post('/articles/{article:slug}',       [AdminArticleController::class, 'update']);
    Route::delete('/articles/{article:slug}',     [AdminArticleController::class, 'destroy']);

    // Presentations (player PDF generator with templates).
    Route::get('/presentations',                          [AdminPresentationController::class, 'index']);
    Route::get('/presentations/catalogue',                [AdminPresentationController::class, 'catalogue']);
    Route::post('/presentations',                         [AdminPresentationController::class, 'store']);
    Route::post('/presentations/upload-photo',            [AdminPresentationController::class, 'uploadPhoto']);
    Route::post('/presentations/preview-html',            [AdminPresentationController::class, 'previewHtml']);
    Route::post('/presentations/preview-pdf',             [AdminPresentationController::class, 'previewPdf']);
    Route::get('/presentations/{presentation}',              [AdminPresentationController::class, 'show']);
    Route::get('/presentations/{presentation}/preview',      [AdminPresentationController::class, 'preview']);
    Route::patch('/presentations/{presentation}',            [AdminPresentationController::class, 'update']);
    Route::delete('/presentations/{presentation}',           [AdminPresentationController::class, 'destroy']);
    Route::post('/presentations/{presentation}/upload-asset',[AdminPresentationController::class, 'uploadAsset']);
    Route::delete('/presentations/{presentation}/asset',     [AdminPresentationController::class, 'clearAsset']);

    // Staff (À propos / L'équipe) - photo via multipart, _method=PUT spoofing.
    // Agency-wide settings singleton (social URLs today).
    Route::get('/settings',                    [AdminSettingsController::class, 'show']);
    Route::put('/settings',                    [AdminSettingsController::class, 'update']);
    Route::patch('/settings',                  [AdminSettingsController::class, 'update']);

    // Partners CRUD (logo strip on the public site).
    Route::get('/partners',                       [AdminPartnerController::class, 'index']);
    Route::post('/partners',                      [AdminPartnerController::class, 'store']);
    Route::post('/partners/reorder',              [AdminPartnerController::class, 'reorder']);
    Route::get('/partners/{partner:slug}',        [AdminPartnerController::class, 'show']);
    Route::put('/partners/{partner:slug}',        [AdminPartnerController::class, 'update']);
    Route::patch('/partners/{partner:slug}',      [AdminPartnerController::class, 'update']);
    Route::post('/partners/{partner:slug}',       [AdminPartnerController::class, 'update']);
    Route::delete('/partners/{partner:slug}',     [AdminPartnerController::class, 'destroy']);

    Route::get('/staff',                       [AdminStaffController::class, 'index']);
    Route::post('/staff',                      [AdminStaffController::class, 'store']);
    Route::post('/staff/reorder',              [AdminStaffController::class, 'reorder']);
    Route::get('/staff/{staff:slug}',          [AdminStaffController::class, 'show']);
    Route::put('/staff/{staff:slug}',          [AdminStaffController::class, 'update']);
    Route::patch('/staff/{staff:slug}',        [AdminStaffController::class, 'update']);
    Route::post('/staff/{staff:slug}',         [AdminStaffController::class, 'update']);
    Route::delete('/staff/{staff:slug}',       [AdminStaffController::class, 'destroy']);

    /* -----------------------------------------------------------------
     * SCOUTING COCKPIT
     * Mirrors the /admin/scouting React page. Same Sanctum + admin guard.
     * Reused player slug binding stays consistent across the rest of the API.
     * --------------------------------------------------------------- */
    // The sport dashboard summary is shown to every role.
    Route::get('/scouting/dashboard', [ScoutingDashboardController::class, 'show']);

    // The rest of the cockpit: superadmin and scouts only.
    Route::prefix('scouting')->middleware('role:superadmin,scout')->group(function () {
        Route::get('/intelligence', [ScoutingIntelligenceController::class, 'index']);
        Route::get('/inbox',        [ScoutingInboxController::class, 'show']);

        /* Personal (per-scout) workspace — Option B "boîte perso".
         * Isolated from Rene's shared scouting data. See ScoutWorkspace
         * for the ownership model. */
        Route::get('/workspace',                     [ScoutWorkspaceController::class, 'show']);
        Route::patch('/workspace',                   [ScoutWorkspaceController::class, 'update']);
        Route::get('/prospects',                     [ScoutProspectController::class, 'index']);
        Route::post('/prospects',                    [ScoutProspectController::class, 'store']);
        Route::get('/prospects/{prospect}',          [ScoutProspectController::class, 'show']);
        Route::patch('/prospects/{prospect}',        [ScoutProspectController::class, 'update']);
        Route::delete('/prospects/{prospect}',       [ScoutProspectController::class, 'destroy']);

        // Scouting-flavoured player workflow (status, scores, completeness).
        Route::get('/players',                                  [ScoutingPlayerController::class, 'index']);
        Route::get('/players/{player:slug}',                    [ScoutingPlayerController::class, 'show']);
        Route::patch('/players/{player:slug}',                  [ScoutingPlayerController::class, 'update']);
        Route::post('/players/{player:slug}/refresh-scores',    [ScoutingPlayerController::class, 'refreshScores']);

        // Nested CRUD on player aliases / sources / risks.
        Route::get('/players/{player:slug}/aliases',                  [ScoutingPlayerAliasController::class, 'index']);
        Route::post('/players/{player:slug}/aliases',                 [ScoutingPlayerAliasController::class, 'store']);
        Route::delete('/players/{player:slug}/aliases/{alias}',       [ScoutingPlayerAliasController::class, 'destroy']);

        Route::get('/players/{player:slug}/sources',                  [ScoutingPlayerSourceController::class, 'index']);
        Route::post('/players/{player:slug}/sources',                 [ScoutingPlayerSourceController::class, 'store']);
        Route::patch('/players/{player:slug}/sources/{source}',       [ScoutingPlayerSourceController::class, 'update']);
        Route::delete('/players/{player:slug}/sources/{source}',      [ScoutingPlayerSourceController::class, 'destroy']);

        Route::get('/players/{player:slug}/risks',                    [ScoutingPlayerRiskController::class, 'index']);
        Route::post('/players/{player:slug}/risks',                   [ScoutingPlayerRiskController::class, 'store']);
        Route::patch('/players/{player:slug}/risks/{risk}',           [ScoutingPlayerRiskController::class, 'update']);
        Route::delete('/players/{player:slug}/risks/{risk}',          [ScoutingPlayerRiskController::class, 'destroy']);

        // Football matches (calendar entity).
        Route::get('/matches',                  [FootballMatchController::class, 'index']);
        Route::post('/matches',                 [FootballMatchController::class, 'store']);
        Route::get('/matches/{match:slug}',     [FootballMatchController::class, 'show']);
        Route::patch('/matches/{match:slug}',   [FootballMatchController::class, 'update']);
        Route::delete('/matches/{match:slug}',  [FootballMatchController::class, 'destroy']);

        // Reports.
        Route::get('/reports',                              [ScoutingReportController::class, 'index']);
        Route::post('/reports',                             [ScoutingReportController::class, 'store']);
        Route::get('/reports/{report}',                     [ScoutingReportController::class, 'show']);
        Route::patch('/reports/{report}',                   [ScoutingReportController::class, 'update']);
        Route::delete('/reports/{report}',                  [ScoutingReportController::class, 'destroy']);
        Route::post('/reports/{report}/submit',             [ScoutingReportController::class, 'submit']);
        Route::post('/reports/{report}/validate',           [ScoutingReportController::class, 'validateReport']);
        Route::post('/reports/{report}/request-changes',    [ScoutingReportController::class, 'requestChanges']);
        Route::post('/reports/{report}/archive',            [ScoutingReportController::class, 'archive']);

        // Quick in-stadium observations.
        Route::get('/observations',                  [QuickObservationController::class, 'index']);
        Route::post('/observations',                 [QuickObservationController::class, 'store']);
        Route::delete('/observations/{observation}', [QuickObservationController::class, 'destroy']);

        // Missions (kanban).
        Route::get('/missions',                       [ScoutAssignmentController::class, 'index']);
        Route::post('/missions',                      [ScoutAssignmentController::class, 'store']);
        Route::get('/missions/{assignment}',          [ScoutAssignmentController::class, 'show']);
        Route::patch('/missions/{assignment}',        [ScoutAssignmentController::class, 'update']);
        Route::patch('/missions/{assignment}/status', [ScoutAssignmentController::class, 'setStatus']);
        Route::delete('/missions/{assignment}',       [ScoutAssignmentController::class, 'destroy']);

        // Shortlists (kanban).
        Route::get('/shortlists',                                            [ShortlistController::class, 'index']);
        Route::post('/shortlists',                                           [ShortlistController::class, 'store']);
        Route::get('/shortlists/{shortlist:slug}',                           [ShortlistController::class, 'show']);
        Route::patch('/shortlists/{shortlist:slug}',                         [ShortlistController::class, 'update']);
        Route::delete('/shortlists/{shortlist:slug}',                        [ShortlistController::class, 'destroy']);
        Route::post('/shortlists/{shortlist:slug}/players',                  [ShortlistController::class, 'addPlayer']);
        Route::patch('/shortlists/{shortlist:slug}/players/{entry}',         [ShortlistController::class, 'updateEntry']);
        Route::delete('/shortlists/{shortlist:slug}/players/{entry}',        [ShortlistController::class, 'removePlayer']);

        // Recruitment needs.
        Route::get('/needs',                  [RecruitmentNeedController::class, 'index']);
        Route::post('/needs',                 [RecruitmentNeedController::class, 'store']);
        Route::get('/needs/{need:slug}',      [RecruitmentNeedController::class, 'show']);
        Route::patch('/needs/{need:slug}',    [RecruitmentNeedController::class, 'update']);
        Route::delete('/needs/{need:slug}',   [RecruitmentNeedController::class, 'destroy']);

        // Club DNA profiles.
        Route::get('/dna',                       [ScoutingClubDnaProfileController::class, 'index']);
        Route::post('/dna',                      [ScoutingClubDnaProfileController::class, 'store']);
        Route::get('/dna/{profile:slug}',        [ScoutingClubDnaProfileController::class, 'show']);
        Route::patch('/dna/{profile:slug}',      [ScoutingClubDnaProfileController::class, 'update']);
        Route::delete('/dna/{profile:slug}',     [ScoutingClubDnaProfileController::class, 'destroy']);
    });
});
