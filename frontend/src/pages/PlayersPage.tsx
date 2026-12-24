import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowUpRight,
  MagnifyingGlass,
  X as XIcon,
} from '@phosphor-icons/react'
import { api } from '../api/client'
import MeshGradient from '../components/MeshGradient'
import Seo from '../components/Seo'
import { useTranslation } from 'react-i18next'
import AnimatedNumber from '../components/AnimatedNumber'
import Skeleton from '../components/Skeleton'
import CarouselControls from '../components/CarouselControls'
import { playerImage } from '../lib/playerImage'
import type { Player, PositionFilter, AgeFilter } from '../types/player'
import { hasFreshMatchCount, positionCoversCategory, sameLabel } from '../lib/playerDisplay'

const POSITION_FILTERS: PositionFilter[] = ['Tous', 'Gardien', 'Defenseur', 'Milieu', 'Attaquant']
/** Age filter keys — display labels come from players.filters.ages.* */
const AGE_FILTER_KEYS: AgeFilter[] = ['Tous', 'U21', '21-26', '27+']

function matchesAge(player: Player, key: AgeFilter): boolean {
  if (key === 'Tous') return true
  if (key === 'U21')   return player.age < 21
  if (key === '21-26') return player.age >= 21 && player.age <= 26
  if (key === '27+')   return player.age >= 27
  return true
}

/* Phones: one row to swipe (native scroll, so iOS momentum and snapping), the
   next card peeking in. From `sm` up: the usual grid. */
const LIST_CLASS =
  'flex snap-x snap-mandatory gap-3 overflow-x-auto overflow-y-hidden overscroll-x-contain -mx-4 px-[9vw] pb-6 ' +
  '[scrollbar-width:none] [&::-webkit-scrollbar]:hidden ' +
  'sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 lg:gap-6 xl:grid-cols-4'
const SLIDE_CLASS = 'w-[82vw] shrink-0 snap-center snap-always sm:w-auto'

/* Variants used by each card. The parent <motion.ul> drives the stagger
   (see GRID_VARIANTS below) - cards don't define their own initial/animate
   so the cascade order is consistent. */
const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 22, scale: 0.97 },
  show:   {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 200, damping: 24, mass: 0.6 },
  },
  exit:   { opacity: 0, scale: 0.96, transition: { duration: 0.18 } },
}

/* Parent orchestrator : cards appear one after the other with a 70ms gap,
   after a tiny initial delay so the page chrome settles first. */
const GRID_VARIANTS = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.07,
      delayChildren: 0.08,
    },
  },
}

interface PlayerCardProps {
  player: Player
}

function PlayerCard({ player }: PlayerCardProps) {
  const isKeeper = player.category === 'Gardien'
  // Stale or empty stats are hidden rather than shown as zeros (lib/playerDisplay).
  const freshMatches = hasFreshMatchCount(player)
  const { t } = useTranslation()
  // Only non-zero figures are shown: a "0" reads as missing data, not a stat.
  const cardStats = (freshMatches
    ? [
        { key: 'matches', label: t('players.card.matches'), value: player.matches_played },
        isKeeper
          ? { key: 'cleanSheets', label: t('players.card.cleanSheets'), value: player.clean_sheets }
          : { key: 'goals', label: t('players.card.goals'), value: player.goals },
        isKeeper
          ? { key: 'saves', label: t('players.card.saves'), value: player.saves }
          : { key: 'assists', label: t('players.card.assists'), value: player.assists },
      ]
    : []
  ).filter((s) => s.value > 0)
  return (
    <motion.li
      layout
      layoutId={`player-${player.slug}`}
      variants={CARD_VARIANTS}
      exit="exit"
      className={`${SLIDE_CLASS} group relative overflow-hidden rounded-3xl bg-white border border-stone-200/80 hover:border-zinc-300 shadow-diffusion transition-colors duration-300 ease-premium dark:bg-zinc-900 dark:border-stone-50/10 dark:hover:border-stone-50/20`}
    >
      <Link to={`/joueurs/${player.slug}`} className="absolute inset-0 z-10" aria-label={`Voir ${player.name}`} />

      <div className="relative aspect-[3/4] overflow-hidden bg-stone-200">
        <img
          src={playerImage(player)}
          alt=""
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-premium group-hover:scale-[1.04]"
        />
        <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-zinc-950/80 via-zinc-950/30 to-transparent" />
        <div className="absolute top-3 left-3 flex gap-2">
          {player.age > 0 && (
            <span className="font-mono text-[0.65rem] uppercase tracking-wider text-stone-50/95 bg-zinc-950/45 backdrop-blur px-2 py-1 rounded-full border border-stone-50/15">
              {player.age} {t('playerProfile.yearsUnit')}
            </span>
          )}
          {/* Category badge only when the position below does not already say it. */}
          {(!positionCoversCategory(player.position, player.category) || sameLabel(player.position, player.category)) && (
            <span className="font-mono text-[0.65rem] uppercase tracking-wider text-turf-200 bg-turf-800/40 backdrop-blur px-2 py-1 rounded-full border border-turf-300/30">
              {t(`players.filters.positions.${player.category}`, { defaultValue: player.category })}
            </span>
          )}
        </div>
        <div className="absolute bottom-4 left-4 right-4 text-stone-50">
          <div className="font-display font-semibold text-xl leading-tight">
            {player.name}
          </div>
          {player.position && !sameLabel(player.position, player.category) && (
            <div className="text-xs text-stone-300 mt-0.5">{player.position}</div>
          )}
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-zinc-700 dark:text-stone-300">{player.club}</span>
          {player.since ? (
            <span className="font-mono text-[0.7rem] text-zinc-500 dark:text-stone-500">
              {t('players.card.since', { year: player.since })}
            </span>
          ) : null}
        </div>
        {cardStats.length > 0 && (
        <dl className="grid grid-cols-3 gap-3 border-t border-stone-200 dark:border-stone-50/10 pt-4">
          {cardStats.map((stat) => (
            <div key={stat.key}>
              <dt className="font-mono uppercase tracking-wider text-[0.6rem] text-zinc-500 dark:text-stone-400">{stat.label}</dt>
              <dd className="font-mono text-lg text-zinc-950 dark:text-stone-50 tabular-nums mt-0.5">{stat.value}</dd>
            </div>
          ))}
        </dl>
        )}
      </div>
      <div className="absolute top-4 right-4 z-20 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-premium pointer-events-none">
        <span className="grid place-items-center w-9 h-9 rounded-full bg-stone-50/95 text-zinc-950 backdrop-blur shadow-diffusion">
          <ArrowUpRight size={16} weight="bold" />
        </span>
      </div>
    </motion.li>
  )
}

interface EmptyStateProps {
  onReset: () => void
}

function EmptyState({ onReset }: EmptyStateProps) {
  const { t } = useTranslation()
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="col-span-full mx-auto max-w-md text-center py-20"
    >
      <div className="grid place-items-center w-14 h-14 mx-auto rounded-2xl bg-stone-100 border border-stone-200 text-zinc-400 dark:bg-stone-50/5 dark:border-stone-50/10 dark:text-stone-500">
        <MagnifyingGlass size={22} weight="regular" />
      </div>
      <h3 className="mt-5 font-display font-semibold text-xl text-zinc-950 dark:text-stone-50">
        {t('players.empty.title')}
      </h3>
      <p className="mt-2 text-sm text-zinc-600 dark:text-stone-400 leading-relaxed">
        {t('players.empty.paragraph')}
      </p>
      <button type="button" onClick={onReset} className="btn btn-outline mt-6 text-sm">
        {t('players.empty.reset')}
      </button>
    </motion.div>
  )
}

interface PlayersResponse {
  data: Player[]
}

function PlayersPage() {
  const { t } = useTranslation()
  const [players, setPlayers] = useState<Player[]>([])
  const [loading, setLoading] = useState(true)
  const [position, setPosition] = useState<PositionFilter>('Tous')
  const [age, setAge] = useState<AgeFilter>('Tous')
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLUListElement | null>(null)

  useEffect(() => {
    let cancelled = false
    api.get<PlayersResponse>('/players')
      .then((res) => { if (!cancelled) setPlayers(res.data) })
      .catch(() => { if (!cancelled) setPlayers([]) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return players.filter((p) => {
      if (position !== 'Tous' && p.category !== position) return false
      if (!matchesAge(p, age)) return false
      if (q && !`${p.name} ${p.club || ''}`.toLowerCase().includes(q)) return false
      return true
    })
  }, [players, position, age, query])

  // New filter, new row: start again from its first player.
  useEffect(() => { listRef.current?.scrollTo({ left: 0 }) }, [position, age, query])

  const reset = () => { setPosition('Tous'); setAge('Tous'); setQuery('') }
  const clubsCount = useMemo(() => new Set(players.map((p) => p.club).filter(Boolean)).size, [players])

  return (
    <>
      <Seo
        title={t('players.seo.title')}
        description={t('players.seo.description')}
        path="/joueurs"
      />
      <section className="text-zinc-900 dark:text-stone-100 pt-16 pb-12 lg:pt-24 lg:pb-16 relative overflow-hidden">
        <MeshGradient intensity="subtle" tone="auto" />
        <div className="container-page grid lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <span className="eyebrow text-turf-700 dark:text-turf-300">{t('players.hero.eyebrow')}</span>
            <h1 className="mt-3 font-display font-semibold text-4xl lg:text-6xl tracking-tightest leading-[1.05] text-zinc-950 dark:text-stone-50 max-w-[20ch]">
              {t('players.hero.title')}
            </h1>
            <p className="mt-6 max-w-[58ch] text-base lg:text-lg text-zinc-600 dark:text-stone-400 leading-relaxed">
              {t('players.hero.paragraph')}
            </p>
          </div>
          <div className="lg:col-span-4 lg:justify-self-end">
            <div className="flex gap-8 lg:gap-10 border-t lg:border-t-0 border-stone-900/10 dark:border-stone-50/10 pt-6 lg:pt-0">
              {players.length > 0 && (
                <div>
                  <div className="font-mono text-3xl text-zinc-950 dark:text-stone-50 tabular-nums">
                    <AnimatedNumber value={players.length} duration={1.2} />
                  </div>
                  <div className="text-xs text-zinc-600 dark:text-stone-400 mt-1">{t('players.hero.activePlayers')}</div>
                </div>
              )}
              {clubsCount > 0 && (
                <div>
                  <div className="font-mono text-3xl text-zinc-950 dark:text-stone-50 tabular-nums">
                    <AnimatedNumber value={clubsCount} duration={1.2} />
                  </div>
                  <div className="text-xs text-zinc-600 dark:text-stone-400 mt-1">{t('players.hero.clubs')}</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Not sticky on phones: the filters would hide half of the card being swiped. */}
      <section className="relative sm:sticky nav-sticky z-30 bg-stone-50/90 dark:bg-zinc-950/85 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-50/10">
        <div className="container-page py-4 lg:py-5 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6">
          <div className="flex flex-wrap items-center gap-2">
            {POSITION_FILTERS.map((p) => {
              const active = position === p
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPosition(p)}
                  className={`relative px-4 py-2.5 sm:py-1.5 rounded-full text-sm transition-colors duration-200 ease-premium ${
                    active
                      ? 'text-stone-50 dark:text-zinc-950'
                      : 'text-zinc-700 hover:text-zinc-950 dark:text-stone-300 dark:hover:text-stone-50'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="position-pill"
                      className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-stone-50"
                      transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                    />
                  )}
                  <span className="relative">{t(`players.filters.positions.${p}`)}</span>
                </button>
              )
            })}
          </div>

          <div className="hidden lg:block w-px h-6 bg-stone-300 dark:bg-stone-50/15" />

          <div className="flex flex-wrap items-center gap-2">
            {AGE_FILTER_KEYS.map((key) => {
              const active = age === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAge(key)}
                  className={`px-3 py-2 sm:py-1.5 rounded-full text-xs font-medium border transition-colors duration-200 ease-premium ${
                    active
                      ? 'bg-turf-800 border-turf-800 text-stone-50'
                      : 'bg-transparent border-stone-300 text-zinc-700 hover:border-zinc-500 hover:text-zinc-950 dark:border-stone-50/15 dark:text-stone-300 dark:hover:border-stone-50/40 dark:hover:text-stone-50'
                  }`}
                >
                  {t(`players.filters.ages.${key}`)}
                </button>
              )
            })}
          </div>

          <div className="lg:ml-auto relative">
            <MagnifyingGlass
              size={16}
              weight="regular"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('players.filters.searchPlaceholder')}
              className="w-full lg:w-72 pl-10 pr-9 py-2 rounded-full border border-stone-300 bg-white text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-zinc-900 transition dark:bg-zinc-900 dark:border-stone-50/15 dark:text-stone-50 dark:placeholder:text-stone-500 dark:focus:border-turf-300"
            />
            {query && (
              <button
                type="button"
                aria-label={t('common.clear')}
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-700"
              >
                <XIcon size={14} weight="bold" />
              </button>
            )}
          </div>
        </div>
      </section>

      <section className="bg-stone-50 dark:bg-zinc-950 pt-10 pb-24 lg:pb-32">
        <div className="container-page">
          <div className="flex items-center justify-between mb-8">
            <p className="font-mono text-xs uppercase tracking-[0.18em] text-zinc-500 dark:text-stone-400">
              <span className="text-zinc-900 dark:text-stone-50 tabular-nums">{filtered.length}</span>
              <span className="mx-2">/</span>
              <span className="tabular-nums">{players.length}</span>
              <span className="ml-2">joueurs affichés</span>
            </p>
          </div>

          {loading ? (
            <ul className={LIST_CLASS}>
              {Array.from({ length: 8 }).map((_, i) => (
                <li
                  key={i}
                  className={`${SLIDE_CLASS} rounded-3xl bg-white border border-stone-200/80 dark:bg-zinc-900 dark:border-stone-50/10 overflow-hidden`}
                >
                  <Skeleton className="aspect-[3/4] w-full" rounded="sm" />
                  <div className="p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-3 w-16" />
                    </div>
                    <div className="grid grid-cols-3 gap-3 border-t border-stone-200 dark:border-stone-50/10 pt-4">
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-6 w-full" />
                      <Skeleton className="h-6 w-full" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <>
            <motion.ul
              ref={listRef}
              layout
              layoutScroll
              initial="hidden"
              animate="show"
              variants={GRID_VARIANTS}
              className={LIST_CLASS}
            >
              <AnimatePresence mode="popLayout">
                {filtered.length === 0 ? (
                  <EmptyState onReset={reset} />
                ) : (
                  filtered.map((p) => <PlayerCard key={p.slug} player={p} />)
                )}
              </AnimatePresence>
            </motion.ul>
            <CarouselControls listRef={listRef} count={filtered.length} className="sm:hidden" />
            </>
          )}
        </div>
      </section>
    </>
  )
}

export default PlayersPage
