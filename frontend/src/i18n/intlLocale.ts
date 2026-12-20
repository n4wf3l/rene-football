/**
 * Locale to hand to Intl / toLocaleString for a site language.
 *
 * Most browsers ship no Luxembourgish data: `Intl.DateTimeFormat('lb')` then
 * silently falls back to the browser's own language (often French), so an LB
 * visitor read "31 octobre 2026". Luxembourgish writes dates and numbers like
 * German ("31. Oktober 2026", "1.234,5"), so German is the fallback; a browser
 * that does know `lb` still uses it.
 */
export function intlLocale(lang: string | undefined): string[] | undefined {
  if (!lang) return undefined
  return lang === 'lb' ? ['lb-LU', 'de-LU'] : [lang]
}
