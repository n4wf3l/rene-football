import { useEffect, useState } from 'react'
import { IS_PREVIEW } from '../lib/previewMode'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { CookieIcon, Info, X } from '@phosphor-icons/react'
import { Trans, useTranslation } from 'react-i18next'

/**
 * Lightweight transparency notice, not a consent banner - because we ship
 * zero non-essential traceurs (no third-party analytics, no marketing, no
 * fingerprinting). Visits are counted by our own server without any
 * browser storage and with a daily-rotating anonymous hash (see
 * usePageView), which the CNPD doctrine exempts from consent. A visible
 * "here's what we do and don't do" note builds trust and cleanly
 * documents the policy for any RGPD audit.
 *
 * When we ever add a third-party analytics or marketing tool we upgrade
 * this to a full accept/refuse consent banner (both buttons at same visual
 * level, category granularity, 12-month re-collection - see CNPD cookies
 * guidelines Nov 2021).
 *
 * Ack is stored in localStorage as a timestamped ISO string and refreshed
 * every 12 months, matching CNPD Guidance §III.B. The key carries a version
 * so returning visitors see the notice again when its content changes
 * (v2: anonymous visit counter).
 */
const STORAGE_KEY = 'rf_cookie_notice_ack_v2'
const REFRESH_MONTHS = 12

function isAckStillValid(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const ackedAt = new Date(raw)
    if (isNaN(ackedAt.getTime())) return false
    const now = new Date()
    const diffMonths = (now.getFullYear() - ackedAt.getFullYear()) * 12 + (now.getMonth() - ackedAt.getMonth())
    return diffMonths < REFRESH_MONTHS
  } catch {
    return true // localStorage disabled → don't nag the user
  }
}

export default function CookieNotice() {
  const { t } = useTranslation()
  // Hydration-safe: false on server, real check on client mount so SSR
  // doesn't flash the banner before hydration decides.
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (IS_PREVIEW) return // admin live preview: nothing to inform
    if (!isAckStillValid()) {
      // Slight delay so the banner doesn't compete with the page-transition
      // animation for the visitor's attention.
      const t = setTimeout(() => setOpen(true), 900)
      return () => clearTimeout(t)
    }
  }, [])

  const ack = () => {
    try { window.localStorage.setItem(STORAGE_KEY, new Date().toISOString()) } catch { /* private mode */ }
    setOpen(false)
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          role="region"
          data-privacy-notice // LoadingBadge moves up while this is open
          aria-label={t('cookieNotice.regionAria')}
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{    opacity: 0, y: 16 }}
          transition={{ type: 'spring', stiffness: 200, damping: 26 }}
          className="fixed inset-x-3 bottom-3 z-50 md:inset-x-auto md:left-4 md:right-auto md:bottom-4 md:max-w-[440px]"
          style={{
            // Add iOS home-indicator safe area on top of the Tailwind bottom
            // offset — env() resolves to 0 on non-notch devices so it's a
            // no-op elsewhere.
            marginBottom: 'env(safe-area-inset-bottom)',
          }}
        >
          {/* Phones: a slim bar, the page stays visible. Full text on /cookies. */}
          <div className="flex items-center gap-3 rounded-2xl border border-stone-50/10 bg-zinc-950 py-2.5 pl-4 pr-2.5 text-stone-100 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)] sm:hidden">
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-semibold text-stone-50">{t('cookieNotice.title')}</div>
              <p className="mt-0.5 text-xs leading-relaxed text-stone-400">
                {t('cookieNotice.short')}{' '}
                <Link to="/cookies" className="whitespace-nowrap text-turf-300 underline underline-offset-2">{t('cookieNotice.learnMoreCta')}</Link>
              </p>
            </div>
            <button
              type="button"
              onClick={ack}
              className="min-h-[44px] shrink-0 rounded-xl bg-stone-50 px-4 text-sm font-semibold text-zinc-950 transition-colors active:bg-stone-200"
            >
              {t('cookieNotice.acceptCta')}
            </button>
          </div>

          <div className="relative hidden rounded-2xl bg-zinc-950 text-stone-100 border border-stone-50/10 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.06)] p-5 pr-4 sm:block">
            <button
              type="button"
              onClick={ack}
              aria-label={t('cookieNotice.closeAria')}
              className="absolute top-3 right-3 grid place-items-center w-8 h-8 rounded-lg text-stone-400 hover:text-stone-50 hover:bg-stone-50/5 transition-colors"
            >
              <X size={14} weight="bold" />
            </button>

            <div className="flex items-start gap-3">
              <span className="grid place-items-center w-9 h-9 rounded-xl bg-turf-800/50 border border-turf-300/25 text-turf-200 shrink-0">
                <CookieIcon size={16} weight="regular" />
              </span>
              <div className="min-w-0">
                <div className="text-[0.62rem] uppercase tracking-[0.22em] font-mono text-turf-300 mb-1">
                  {t('cookieNotice.eyebrow')}
                </div>
                <div className="font-display font-semibold text-sm text-stone-50">
                  {t('cookieNotice.title')}
                </div>
                <p className="mt-2 text-xs text-stone-400 leading-relaxed">
                  <Trans
                    i18nKey="cookieNotice.body"
                    components={{
                      cookies:  <Link to="/cookies" className="text-turf-300 hover:text-turf-200 underline underline-offset-2" />,
                      privacy:  <Link to="/confidentialite" className="text-turf-300 hover:text-turf-200 underline underline-offset-2" />,
                    }}
                  />
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={ack}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-stone-50 text-zinc-950 hover:bg-stone-200 text-xs font-semibold px-3.5 py-2 transition-colors"
                  >
                    {t('cookieNotice.acceptCta')}
                  </button>
                  <Link
                    to="/cookies"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-50/15 text-stone-200 hover:bg-stone-50/5 text-xs font-medium px-3.5 py-2 transition-colors"
                  >
                    <Info size={12} weight="regular" />
                    {t('cookieNotice.learnMoreCta')}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
