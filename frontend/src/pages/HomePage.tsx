import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  Buildings,
  Handshake,
  MegaphoneSimple,
  Question,
  ScanSmiley,
  ShieldCheck,
  SoccerBall,
  TrendUp,
} from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import MobileFold from '../components/MobileFold'
import MercatoTicker from '../components/MercatoTicker'
import DeferredRender from '../components/DeferredRender'
import Seo from '../components/Seo'
import YouTubeEmbed from '../components/YouTubeEmbed'
import MeshGradient from '../components/MeshGradient'
import HomeHero from '../components/home/hero/HomeHero'
import { useHeroVariant } from '../lib/useHeroVariant'
import { useMediaQuery } from '../lib/useMediaQuery'
import { EASE_OUT } from '../components/home/hero/HeroParts'
import RouteMap from '../components/home/RouteMap'
import HomeNews from '../components/home/HomeNews'
import OutroWordmark from '../components/home/OutroWordmark'
import { usePublicPlayers, pickShowcase } from '../lib/usePublicPlayers'
import { usePublicStaff } from '../lib/usePublicStaff'

/** Icon + key ; title/text come from home.services.<key>.title / .text */
const SERVICES: Array<{ Icon: typeof Handshake; key: 'representation' | 'contracts' | 'scouting' | 'career' }> = [
  { Icon: Handshake,   key: 'representation' },
  { Icon: ShieldCheck, key: 'contracts' },
  { Icon: ScanSmiley,  key: 'scouting' },
  { Icon: TrendUp,     key: 'career' },
]

/** Players with an uploaded photo (not the initials placeholder). */
function hasRealPhoto(url: string | null): boolean {
  return !!url && !url.includes('picsum.photos')
}

function HomePage() {
  const { t } = useTranslation()
  const reduce = useReducedMotion()
  const heroVariant = useHeroVariant()
  // Phones: secondary texts fold and the key figures are swiped.
  const phone = useMediaQuery('(max-width: 639px)')
  const { players } = usePublicPlayers()
  const { staff } = usePublicStaff()

  // Every published player, most active first - the hero card cycles through
  // the ones with a real photo.
  const ordered = useMemo(() => pickShowcase(players, players.length), [players])
  const spotlight = useMemo(() => ordered.filter((p) => hasRealPhoto(p.photo_url)), [ordered])

  // Live stats derived from the DB so we never inflate the numbers. Values of
  // 0 are filtered out so an empty deployment doesn't publicise "0 clubs".
  const clubsCount = useMemo(
    () => new Set(players.map((p) => p.club).filter(Boolean)).size,
    [players],
  )
  const yearsOfExperience = new Date().getFullYear() - 2010
  const STATS: { value: number; label: string }[] = [
    { value: players.length,     label: t('home.stats.players') },
    { value: yearsOfExperience,  label: t('home.stats.years') },
    { value: clubsCount,         label: t('home.stats.clubs') },
    { value: staff.length,       label: t('home.stats.team') },
  ].filter((s) => s.value > 0)


  return (
    <>
      <Seo
        title="Rene Football · Agence de football au Luxembourg"
        bareTitle
        description="Agent FIFA licencié basé au Luxembourg. Représentation de joueurs, négociation de transferts, scouting et gestion de carrière, en activité depuis 2010."
        path="/"
      />

      {/* HERO - the layout chosen in Réglages (lib/heroVariants). Until it
          is known (first visit, a fraction of a second) an empty frame of the
          same size holds the space so nothing jumps. */}
      {heroVariant
        ? <HomeHero variant={heroVariant} players={ordered} spotlight={spotlight} stats={STATS} />
        : <section aria-hidden="true" className="min-h-[100dvh] bg-stone-50 dark:bg-zinc-950" />}

      {/* Everything below the hero renders right after the hero has been
          painted, so the first screen doesn't wait for the map, news, video… */}
      <DeferredRender>
      {/* MERCATO TICKER */}
      <MercatoTicker />

      {/* DEPUIS LUXEMBOURG - pinned route map (hides itself without data) */}
      <RouteMap players={players} />

      {/* NEWS - signings and agency news: proof, not a second roster */}
      <HomeNews />

      {/* BRAND VIDEO - dark editorial break between news (light) and services (light).
         Facade YouTube : poster only at first paint, iframe loaded on click. */}
      <section className="relative overflow-hidden bg-zinc-950 text-stone-100 py-14 sm:py-20 lg:py-28">
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10"
          style={{
            background:
              'radial-gradient(ellipse 50% 50% at 15% 30%, rgba(30, 64, 175,0.30), transparent 60%),' +
              'radial-gradient(ellipse 50% 50% at 85% 80%, rgba(30, 64, 175,0.18), transparent 55%),' +
              'linear-gradient(180deg, #0a0a0a 0%, #050505 100%)',
          }}
        />

        <div className="container-page">
          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12 items-end mb-10 lg:mb-14">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ type: 'spring', stiffness: 110, damping: 20 }}
              className="lg:col-span-7"
            >
              <span className="eyebrow text-turf-300">{t('home.brandVideo.eyebrow')}</span>
              <h2 className="mt-3 font-display font-semibold text-3xl lg:text-5xl leading-[1.05] tracking-tight max-w-[18ch]">
                {t('home.brandVideo.title')} <span className="text-turf-300">{t('home.brandVideo.titleAccent')}</span>
              </h2>
            </motion.div>
            <motion.p
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-80px' }}
              transition={{ type: 'spring', stiffness: 110, damping: 20, delay: 0.08 }}
              className="lg:col-span-5 text-stone-400 leading-relaxed lg:pb-2"
            >
              {t('home.brandVideo.paragraph')}
            </motion.p>
          </div>

          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true, margin: '-100px' }}
            transition={{ type: 'spring', stiffness: 80, damping: 20 }}
          >
            <YouTubeEmbed
              videoId="bu84Ph4KCG0"
              title={t('home.brandVideo.videoTitle')}
            />
          </motion.div>
        </div>
      </section>

      {/* SERVICES - sticky title left, numbered trades right */}
      <section className="bg-stone-50 py-14 dark:bg-zinc-950 sm:py-20 lg:py-32">
        <div className="container-page grid grid-cols-1 gap-8 sm:gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-28">
              <span className="eyebrow">{t('home.services.eyebrow')}</span>
              <h2 className="mt-4 max-w-[14ch] font-display text-4xl font-semibold leading-[0.98] tracking-tightest text-zinc-950 dark:text-stone-50 lg:text-6xl">
                {t('home.services.title')}
              </h2>
              <p className="mt-6 max-w-[44ch] leading-relaxed text-zinc-600 dark:text-stone-400">
                {t('home.services.intro')}
              </p>
            </div>
          </div>

          <ol className="lg:col-span-7 border-t border-stone-300/70 dark:border-stone-50/10">
            {SERVICES.map(({ Icon, key }, i) => (
              <motion.li
                key={key}
                initial={reduce ? false : { opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-80px' }}
                transition={{ duration: 0.7, ease: EASE_OUT }}
                className="group grid grid-cols-[2.25rem_1fr] gap-x-4 border-b border-stone-300/70 py-3 dark:border-stone-50/10 sm:grid-cols-[5rem_1fr_auto] sm:py-9 lg:py-11"
              >
                <span className="font-display text-2xl font-semibold leading-[44px] tabular-nums text-turf-700/80 dark:text-turf-300/80 sm:text-4xl sm:leading-none lg:text-5xl">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <div className="min-w-0">
                  <MobileFold
                    fold={phone}
                    title={t(`home.services.${key}.title`)}
                    titleClassName="font-display text-[1.05rem] font-semibold tracking-tight min-[360px]:text-xl text-zinc-950 dark:text-stone-50 sm:text-2xl lg:text-3xl"
                  >
                    <p className="max-w-[48ch] pb-3 pt-1 text-[0.95rem] leading-relaxed text-zinc-600 dark:text-stone-400 sm:pb-0 sm:pt-3">
                      {t(`home.services.${key}.text`)}
                    </p>
                  </MobileFold>
                </div>
                <Icon
                  size={28}
                  weight="regular"
                  aria-hidden="true"
                  className="hidden text-zinc-300 transition-[color,transform] duration-500 ease-premium group-hover:-rotate-6 group-hover:text-turf-700 dark:text-stone-600 dark:group-hover:text-turf-300 sm:block"
                />
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* WHY AN AGENCY - fact-based section that pre-answers "why should a
         player/club deal with an agency" before the contact CTA. Every
         figure is sourced from FIFA's Football Agents Annual Report 2025
         and the CIES Football Observatory - links visible so nobody has
         to trust our word. */}
      <section className="bg-white dark:bg-zinc-950 border-t border-stone-200/80 dark:border-stone-50/10 py-14 sm:py-20 lg:py-28 transition-colors">
        <div className="container-page">
          <div className="max-w-[60ch]">
            <span className="eyebrow">{t('home.why.eyebrow')}</span>
            <h2 className="mt-3 font-display font-semibold text-3xl lg:text-5xl tracking-tightest text-zinc-950 dark:text-stone-50 leading-[1.05]">
              {t('home.why.title')}
            </h2>
            <p className="mt-6 text-base lg:text-lg text-zinc-600 dark:text-stone-400 leading-relaxed">
              {t('home.why.intro')}
            </p>
          </div>

          {/* Stat headliners — figures (0,5 % / 58 % / $1,37 Md) stay in the
              source language ; only the surrounding narrative is translated. */}
          <div className="mt-10 -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-5 overflow-x-auto overscroll-x-contain px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:mt-14 sm:grid sm:gap-10 sm:overflow-visible sm:px-0 md:grid-cols-3 md:gap-8">
            {[
              { stat: '0,5%',    key: 'one',   sourceLabel: 'FIFA',      sourceHref: 'https://digitalhub.fifa.com/m/1e7b741fa0fae779/original/FIFA-Football-Agent-Regulations.pdf' },
              { stat: '58%',     key: 'two',   sourceLabel: 'CIES',      sourceHref: 'https://football-observatory.com/IMG/pdf/report_agents_2012-2.pdf' },
              { stat: '$1,37 Md', key: 'three', sourceLabel: 'FIFA 2025', sourceHref: 'https://digitalhub.fifa.com/m/1e7b741fa0fae779/original/FIFA-Football-Agent-Regulations.pdf' },
            ].map((s) => (
              <motion.article
                key={s.stat}
                // No reveal in the swiped row: the next card must peek in.
                initial={phone ? false : { opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ type: 'spring', stiffness: 110, damping: 22 }}
                className="flex w-[78vw] shrink-0 snap-start flex-col border-t-2 border-zinc-950 pt-6 dark:border-stone-50 sm:w-auto"
              >
                <div className="font-display text-5xl lg:text-7xl font-semibold text-zinc-950 dark:text-stone-50 tracking-tightest tabular-nums">
                  {s.stat}
                </div>
                <div className="mt-3 font-display font-medium text-base lg:text-lg text-zinc-950 dark:text-stone-50 leading-snug">
                  {t(`home.why.stats.${s.key}.label`)}
                </div>
                <p className="mt-3 text-sm text-zinc-600 dark:text-stone-400 leading-relaxed">
                  {t(`home.why.stats.${s.key}.detail`)}
                </p>
                <a
                  href={s.sourceHref}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 inline-flex items-center gap-1.5 text-[0.65rem] uppercase tracking-[0.22em] font-mono text-turf-700 dark:text-turf-300 hover:text-turf-800 dark:hover:text-turf-200 transition-colors"
                >
                  {t('home.why.sourceLabel')} · {s.sourceLabel}
                  <ArrowUpRight size={11} weight="bold" />
                </a>
              </motion.article>
            ))}
          </div>

          {/* Value pillars - what an agency actually adds beyond the numbers */}
          <div className="mt-10 grid gap-x-10 sm:mt-16 sm:gap-y-8 lg:grid-cols-2">
            {[
              { Icon: ShieldCheck, key: 'one'   },
              { Icon: TrendUp,     key: 'two'   },
              { Icon: ScanSmiley,  key: 'three' },
              { Icon: Handshake,   key: 'four'  },
            ].map(({ Icon, key }) => (
              <motion.article
                key={key}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-60px' }}
                transition={{ type: 'spring', stiffness: 110, damping: 22 }}
                className="flex items-start gap-4 border-t border-stone-200 py-3 dark:border-stone-50/10 sm:pb-0 sm:pt-6"
              >
                <span className="grid place-items-center w-11 h-11 bg-turf-50 text-turf-800 border border-turf-100 dark:bg-turf-800/30 dark:border-turf-300/25 dark:text-turf-300 shrink-0">
                  <Icon size={20} weight="regular" />
                </span>
                <div className="min-w-0 flex-1">
                  <MobileFold
                    fold={phone}
                    title={t(`home.why.pillars.${key}.title`)}
                    titleClassName="font-display font-semibold text-base lg:text-lg text-zinc-950 dark:text-stone-50 tracking-tight"
                  >
                    <p className="pb-2 pt-1 text-sm text-zinc-600 dark:text-stone-400 leading-relaxed sm:pb-0 sm:pt-2">{t(`home.why.pillars.${key}.text`)}</p>
                  </MobileFold>
                </div>
              </motion.article>
            ))}
          </div>

          {/* Consolidated sources footnote */}
          <div className="pt-6 border-t border-stone-200/70 sm:mt-10 dark:border-stone-50/10 flex flex-wrap gap-x-6 gap-y-2 text-[0.68rem] uppercase tracking-[0.18em] font-mono text-zinc-500 dark:text-stone-500">
            <span className="text-zinc-400 dark:text-stone-600">{t('home.why.sources')}</span>
            <a
              href="https://digitalhub.fifa.com/m/1e7b741fa0fae779/original/FIFA-Football-Agent-Regulations.pdf"
              target="_blank"
              rel="noreferrer"
              className="hover:text-turf-700 dark:hover:text-turf-300 transition-colors inline-flex items-center gap-1"
            >
              FIFA · Football Agent Regulations
              <ArrowUpRight size={10} weight="bold" />
            </a>
            <a
              href="https://football-observatory.com/IMG/pdf/report_agents_2012-2.pdf"
              target="_blank"
              rel="noreferrer"
              className="hover:text-turf-700 dark:hover:text-turf-300 transition-colors inline-flex items-center gap-1"
            >
              CIES · Football Observatory
              <ArrowUpRight size={10} weight="bold" />
            </a>
            <a
              href="https://www.hudl.com/blog/2023-fifa-football-agent-regulations"
              target="_blank"
              rel="noreferrer"
              className="hover:text-turf-700 dark:hover:text-turf-300 transition-colors inline-flex items-center gap-1"
            >
              Réforme FIFA 2023
              <ArrowUpRight size={10} weight="bold" />
            </a>
          </div>
        </div>
      </section>

      {/* CTA - 4 audience cards deep-linking into the wizard step 2 so
         visitors know upfront that the form adapts to their profile. */}
      <section className="text-stone-100 py-14 sm:py-20 lg:py-28 relative overflow-hidden">
        <MeshGradient intensity="subtle" />
        <div className="container-page">
          <div className="max-w-[60ch]">
            <span className="eyebrow text-turf-300">{t('home.cta.eyebrow')}</span>
            <h2 className="mt-3 font-display font-semibold text-3xl lg:text-5xl leading-tight tracking-tight">
              {t('home.cta.title')}
              <br />
              <span className="text-stone-400">
                {t('home.cta.subtitle')}
              </span>
            </h2>
            <p className="mt-6 text-stone-400 leading-relaxed">
              {t('home.cta.paragraph')}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 lg:grid-cols-4">
            {[
              { reason: 'joueur', i18nKey: 'player', Icon: SoccerBall },
              { reason: 'club',   i18nKey: 'club',   Icon: Buildings },
              { reason: 'medias', i18nKey: 'media',  Icon: MegaphoneSimple },
              { reason: 'autre',  i18nKey: 'other',  Icon: Question },
            ].map(({ reason, i18nKey, Icon }) => (
              <Link
                key={reason}
                to={`/contact?reason=${reason}`}
                className="group relative flex flex-col items-start gap-3 border border-stone-50/10 bg-stone-50/[0.03] hover:bg-stone-50/[0.06] hover:border-stone-50/25 p-4 transition-colors ease-premium sm:flex-row sm:p-5"
              >
                <span className="grid place-items-center w-10 h-10 bg-turf-800/40 text-turf-200 border border-turf-300/25 shrink-0">
                  <Icon size={18} weight="regular" />
                </span>
                <span className="min-w-0">
                  <span className="block font-semibold text-sm text-stone-50">{t(`contact.audience.${i18nKey}.label`)}</span>
                  <span className="mt-1 hidden text-xs text-stone-400 leading-relaxed sm:block">{t(`contact.audience.${i18nKey}.hint`)}</span>
                </span>
                <ArrowUpRight
                  size={13}
                  weight="bold"
                  className="absolute top-4 right-4 text-stone-500 group-hover:text-turf-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 transition-all ease-premium"
                />
              </Link>
            ))}
          </div>

          <div className="mt-8">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.18em] font-mono text-stone-400 hover:text-stone-50 transition-colors"
            >
              {t('home.cta.browseAll')}
              <ArrowRight size={12} weight="bold" />
            </Link>
          </div>
        </div>
      </section>
      {/* OUTRO - the wordmark closes the page */}
      <OutroWordmark />
      </DeferredRender>
    </>
  )
}

export default HomePage
