<?php

namespace App\Services;

use App\Models\Questionnaire;
use App\Models\User;

/**
 * Tells the agency Telegram chat how a private questionnaire is going: link
 * created, opened for the first time, answers sent (with the answers
 * themselves, so the team can read them without opening the back-office).
 * The access code is never posted. Sent after the response, like the other
 * Telegram notices, so Telegram can never slow down nor fail the request.
 */
class QuestionnaireTelegram
{
    /** Telegram refuses messages over 4096 characters; keep a margin for tags. */
    private const CHUNK = 3500;

    public function created(Questionnaire $q, ?User $by): void
    {
        $this->send([implode("\n", array_filter([
            "\u{1F4CB} <b>Questionnaire créé</b>",
            '',
            '<b>'.$this->esc($this->title($q)).'</b>',
            'Pour '.$this->esc($q->recipient),
            $by ? 'Par '.$this->esc($by->name) : null,
            'Le lien et le code sont à envoyer depuis le back-office.',
        ], fn ($l) => $l !== null))]);
    }

    public function opened(Questionnaire $q): void
    {
        $this->send([implode("\n", [
            "\u{1F440} <b>Questionnaire ouvert</b>",
            '',
            $this->esc($q->recipient).' a ouvert « '.$this->esc($this->title($q)).' ».',
        ])]);
    }

    public function submitted(Questionnaire $q, bool $again): void
    {
        $head = implode("\n", [
            "\u{2705} <b>".($again ? 'Questionnaire renvoyé' : 'Questionnaire envoyé').'</b>',
            '',
            '<b>'.$this->esc($this->title($q)).'</b> · '.$this->esc($q->recipient),
            '<a href="'.htmlspecialchars($this->adminUrl(), ENT_QUOTES).'">Ouvrir dans le back-office</a>',
        ]);

        $this->send([$head, ...$this->chunks($this->briefToHtml((string) $q->brief))]);
    }

    /** The brief's Markdown (#, ##, **bold**, - items) as Telegram HTML lines. */
    private function briefToHtml(string $brief): array
    {
        $lines = [];
        foreach (preg_split('/\R/', $brief) as $i => $line) {
            if ($i < 3 && (str_starts_with($line, '# ') || str_starts_with($line, 'Réponses de '))) {
                continue; // title and author are already in the first message
            }
            if (str_starts_with($line, '## ')) {
                $lines[] = '';
                $lines[] = '<b>'.$this->esc(mb_strtoupper(substr($line, 3))).'</b>';
                continue;
            }
            $html = $this->esc($line);
            $html = preg_replace('/\*\*(.+?)\*\*/u', '<b>$1</b>', $html);
            $html = preg_replace('/^_(.*)_$/u', '<i>$1</i>', $html);
            if (str_starts_with($html, '- ')) {
                $html = '• '.substr($html, 2);
            }
            $lines[] = $html;
        }

        // Collapse runs of blank lines.
        return array_values(array_filter($lines, function ($l) use (&$prevBlank) {
            $blank = trim($l) === '';
            $keep = ! ($blank && $prevBlank);
            $prevBlank = $blank;
            return $keep;
        }));
    }

    /** Groups lines into messages under the Telegram limit, never cutting a line. */
    private function chunks(array $lines): array
    {
        $out = [];
        $cur = '';
        foreach ($lines as $line) {
            if (mb_strlen($line) > self::CHUNK) {
                $line = mb_substr($line, 0, self::CHUNK).'…';
            }
            if ($cur !== '' && mb_strlen($cur) + mb_strlen($line) + 1 > self::CHUNK) {
                $out[] = trim($cur);
                $cur = '';
            }
            $cur .= ($cur === '' ? '' : "\n").$line;
        }
        if (trim($cur) !== '') {
            $out[] = trim($cur);
        }
        return $out;
    }

    /** @param string[] $messages sent in order, after the response */
    private function send(array $messages): void
    {
        $telegram = app(TelegramNotifier::class);
        foreach ($messages as $html) {
            $telegram->sendAfterResponse($html);
        }
    }

    /** Telegram HTML: only <, > and & need escaping in text. */
    private function esc(string $text): string
    {
        return htmlspecialchars($text, ENT_NOQUOTES);
    }

    private function title(Questionnaire $q): string
    {
        return $q->definition()['title'] ?? $q->template;
    }

    private function adminUrl(): string
    {
        return rtrim((string) config('app.url'), '/').'/admin/questionnaires';
    }
}
