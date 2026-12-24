import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Icon } from '@phosphor-icons/react'
import {
  ArrowRight,
  Buildings,
  ChartLineUp,
  Coins,
  GlobeHemisphereEast,
  Handshake,
  UsersThree,
} from '@phosphor-icons/react'
import MeshGradient from '../components/MeshGradient'
import Seo from '../components/Seo'
import reneClubs from '../assets/rene-clubs.webp'
import { useDarkHero } from '../hooks/useDarkHero'

/**
 * Commercial development and partnerships for clubs: René acts as a
 * facilitator and business introducer between clubs, sponsors, investors
 * and partners, in Europe and Africa. Copy lives in the locale files.
 */

const CONTACT_URL = '/contact?reason=club&interest=partnership'

const NETWORK = ['partners', 'sponsors', 'investors', 'international'] as const

const ROLES: { key: '1' | '2' | '3' | '4' | '5' | '6'; Icon: Icon }[] = [
  { key: '1', Icon: UsersThree },
  { key: '2', Icon: Coins },
  { key: '3', Icon: Buildings },
  { key: '4', Icon: Handshake },
  { key: '5', Icon: ChartLineUp },
  { key: '6', Icon: GlobeHemisphereEast },
]

export default function ClubsPage() {
  const { t } = useTranslation()
  useDarkHero()

  return (
    <>
      <Seo title={t('clubs.seo.title')} description={t('clubs.seo.description')} path="/clubs" />

      {/* Hero: the offer on the left, who we connect clubs with on the right. */}
      <section className="relative overflow-hidden text-stone-100">
        <MeshGradient intensity="medium" />
        <div className="container-page grid items-center gap-10 pb-16 pt-20 lg:grid-cols-12 lg:gap-12 lg:pb-24 lg:pt-28">
          <div className="lg:col-span-7">
            <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-turf-300">{t('clubs.hero.eyebrow')}</span>
            <h1 className="mt-3 max-w-[20ch] font-display text-4xl font-semibold leading-[1.05] tracking-tightest text-stone-50 lg:text-6xl">
              {t('clubs.hero.title')}
            </h1>
            <p className="mt-6 max-w-[60ch] text-base leading-relaxed text-stone-400 lg:text-lg">{t('clubs.hero.paragraph')}</p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={CONTACT_URL}
                className="inline-flex items-center gap-2 rounded-full bg-stone-50 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-white active:translate-y-[1px]"
              >
                {t('clubs.hero.cta')}
                <ArrowRight size={14} weight="bold" />
              </Link>
              <a href="#role" className="rounded-full px-4 py-3 text-sm font-medium text-stone-300 transition hover:text-stone-50">
                {t('clubs.hero.secondary')}
              </a>
            </div>
          </div>

          <div className="min-w-0 rounded-3xl border border-stone-50/10 bg-stone-50/[0.04] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur lg:col-span-5 lg:p-8">
            <p className="font-mono text-[0.6rem] uppercase tracking-[0.18em] text-stone-400">{t('clubs.network.label')}</p>
            <ul className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-stone-50/10">
              {NETWORK.map((k) => (
                <li key={k} className="bg-zinc-950/80 px-4 py-5">
                  <span className="font-display text-lg font-semibold leading-tight text-stone-50">{t(`clubs.network.items.${k}`)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-3 text-sm text-stone-300">
              <span className="font-display font-semibold text-stone-50">{t('clubs.network.europe')}</span>
              <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-turf-300/60 via-stone-50/30 to-turf-300/60" />
              <GlobeHemisphereEast size={18} className="shrink-0 text-turf-300" aria-hidden="true" />
              <span aria-hidden="true" className="h-px flex-1 bg-gradient-to-r from-turf-300/60 via-stone-50/30 to-turf-300/60" />
              <span className="font-display font-semibold text-stone-50">{t('clubs.network.africa')}</span>
            </div>
            <p className="mt-3 text-xs text-stone-400">{t('clubs.network.bridge')}</p>
          </div>
        </div>
      </section>

      {/* Our role */}
      <section id="role" className="scroll-mt-24 bg-stone-50 py-16 dark:bg-zinc-950 lg:py-24">
        <div className="container-page grid gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <span className="eyebrow">{t('clubs.role.eyebrow')}</span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50 lg:text-4xl">{t('clubs.role.title')}</h2>
            <p className="mt-4 max-w-[40ch] text-sm leading-relaxed text-zinc-600 dark:text-stone-400">{t('clubs.role.intro')}</p>
          </div>
          <ol className="grid gap-px overflow-hidden rounded-3xl border border-stone-200/80 bg-stone-200/80 dark:border-stone-50/10 dark:bg-stone-50/10 sm:grid-cols-2 lg:col-span-8">
            {ROLES.map(({ key, Icon }, i) => (
              <li key={key} className="flex gap-4 bg-white p-6 dark:bg-zinc-900 lg:p-7">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-turf-50 text-turf-800 dark:bg-turf-300/10 dark:text-turf-300">
                  <Icon size={20} />
                </span>
                <div>
                  <span className="font-mono text-xs tabular-nums text-zinc-400 dark:text-stone-500">{String(i + 1).padStart(2, '0')}</span>
                  <p className="mt-1 text-[0.95rem] leading-relaxed text-zinc-800 dark:text-stone-200">{t(`clubs.role.items.${key}`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Facilitator + mission, beside René's photo */}
      <section className="border-t border-stone-200/70 bg-white py-16 dark:border-stone-50/10 dark:bg-zinc-900/40 lg:py-24">
        <div className="container-page grid items-center gap-10 lg:grid-cols-12 lg:gap-16">
          <figure className="relative overflow-hidden rounded-3xl bg-stone-200 dark:bg-zinc-900 lg:col-span-5">
            <img
              src={reneClubs}
              alt={t('clubs.photoAlt')}
              width={1024}
              height={1536}
              loading="lazy"
              decoding="async"
              className="aspect-[4/5] w-full object-cover object-[50%_20%]"
            />
          </figure>
          <div className="flex flex-col gap-8 lg:col-span-7">
            <div>
              <span className="eyebrow">{t('clubs.facilitator.eyebrow')}</span>
              <p className="mt-4 max-w-[60ch] text-lg leading-relaxed text-zinc-700 dark:text-stone-300">{t('clubs.facilitator.body')}</p>
            </div>
            <figure className="rounded-3xl bg-zinc-950 p-8 text-stone-100 dark:bg-turf-950/50 dark:shadow-[inset_0_0_0_1px_rgba(147,197,253,0.2)] lg:p-10">
              <figcaption className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-turf-300">{t('clubs.mission.label')}</figcaption>
              <blockquote className="mt-4 font-display text-2xl font-semibold leading-snug text-stone-50 lg:text-3xl">
                {t('clubs.mission.body')}
              </blockquote>
            </figure>
          </div>
        </div>
      </section>

      {/* Call to action */}
      <section className="bg-stone-50 py-14 dark:bg-zinc-950 lg:py-20">
        <div className="container-page flex flex-col items-start justify-between gap-6 border-t border-stone-200/80 pt-10 dark:border-stone-50/10 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50 lg:text-3xl">{t('clubs.cta.title')}</h2>
            <p className="mt-2 max-w-[56ch] text-sm leading-relaxed text-zinc-600 dark:text-stone-400">{t('clubs.cta.body')}</p>
          </div>
          <Link to={CONTACT_URL} className="btn btn-primary inline-flex shrink-0 items-center gap-2">
            {t('clubs.cta.button')}
            <ArrowRight size={14} weight="bold" />
          </Link>
        </div>
      </section>
    </>
  )
}
