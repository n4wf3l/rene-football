import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { ArrowUpRight, CalendarBlank, Tag } from '@phosphor-icons/react'
import MeshGradient from '../components/MeshGradient'
import Seo from '../components/Seo'
import ArticleCover from '../components/ArticleCover'
import { useTranslation } from 'react-i18next'
import AnimatedUnderline from '../components/AnimatedUnderline'
import Skeleton from '../components/Skeleton'
import { api } from '../api/client'
import type { Article, ArticleCategory } from '../types/article'
import { ARTICLE_CATEGORIES } from '../types/article'
import { intlLocale } from '../i18n/intlLocale'

type CategoryFilter = 'Tous' | ArticleCategory
const CATEGORIES: CategoryFilter[] = ['Tous', ...ARTICLE_CATEGORIES]

interface ArticlesResponse { data: Article[] }

const FADE_UP = {
  hidden: { opacity: 0, y: 14 },
  show:   { opacity: 1, y: 0 },
}

function formatDate(iso: string | null, lang: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat(intlLocale(lang), { day: 'numeric', month: 'long', year: 'numeric' }).format(d)
}

interface CategoryBadgeProps {
  category: string
  tone?: 'dark' | 'light'
}

function CategoryBadge({ category, tone = 'dark' }: CategoryBadgeProps) {
  const { t } = useTranslation()
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[0.65rem] font-mono uppercase tracking-wider ${
        tone === 'dark'
          ? 'bg-turf-800/40 border border-turf-300/30 text-turf-200'
          : 'bg-turf-50 border border-turf-100 text-turf-800'
      }`}
    >
      <Tag size={10} weight="bold" />
      {t(`news.categories.${category}`, { defaultValue: category })}
    </span>
  )
}

interface ArticleCardWrapperProps {
  article: Article
  children: ReactNode
}

function ArticleCardWrapper({ article, children }: ArticleCardWrapperProps) {
  return (
    <Link to={`/actualites/${article.slug}`} className="group block">
      {children}
    </Link>
  )
}

interface HeroArticleProps {
  article: Article
}

function HeroArticle({ article }: HeroArticleProps) {
  const { t, i18n } = useTranslation()
  return (
    <ArticleCardWrapper article={article}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 110, damping: 22 }}
        className="grid lg:grid-cols-12 gap-6 lg:gap-10 items-center"
      >
        <div className="lg:col-span-7">
          <div className="relative aspect-[16/10] rounded-3xl overflow-hidden border border-stone-200/80 dark:border-stone-50/10 bg-stone-200">
            <ArticleCover
              src={article.cover_url}
              loading="eager"
              markSize="md"
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-premium group-hover:scale-[1.03]"
            />
            <div className="absolute top-4 left-4">
              <CategoryBadge category={article.category} tone="dark" />
            </div>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-stone-400">
            <CalendarBlank size={13} weight="regular" />
            <span className="font-mono">{formatDate(article.published_at, i18n.resolvedLanguage)}</span>
          </div>
          <h2 className="mt-4 font-display font-semibold text-3xl lg:text-5xl tracking-tight leading-[1.08] text-zinc-950 dark:text-stone-50 max-w-[18ch]">
            {article.title}
          </h2>
          {article.excerpt && (
            <p className="mt-5 text-base lg:text-lg text-zinc-600 dark:text-stone-400 leading-relaxed max-w-[55ch]">
              {article.excerpt}
            </p>
          )}
          <div className="mt-7 inline-flex items-center gap-2 text-sm text-zinc-950 dark:text-stone-100 font-medium border-b border-zinc-950/30 dark:border-stone-50/30 pb-1 group-hover:border-turf-700 dark:group-hover:border-turf-300 transition">
            {t('news.readArticle')}
            <ArrowUpRight size={14} weight="bold" className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </div>
        </div>
      </motion.div>
    </ArticleCardWrapper>
  )
}

interface ArticleCardProps {
  article: Article
  span?: string
}

function ArticleCard({ article, span = '' }: ArticleCardProps) {
  const { i18n } = useTranslation()
  return (
    <motion.li variants={FADE_UP} transition={{ type: 'spring', stiffness: 110, damping: 22 }} className={span}>
      <ArticleCardWrapper article={article}>
        <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-stone-200">
          <ArticleCover
            src={article.cover_url}
            markSize="sm"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 ease-premium group-hover:scale-[1.04]"
          />
          <div className="absolute top-3 left-3">
            <CategoryBadge category={article.category} tone="dark" />
          </div>
        </div>
        <div className="mt-4">
          <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-stone-400">
            <CalendarBlank size={12} weight="regular" />
            <span className="font-mono">{formatDate(article.published_at, i18n.resolvedLanguage)}</span>
            {article.player && (
              <>
                <span className="text-zinc-300 dark:text-stone-600">·</span>
                <span className="font-mono uppercase tracking-wider text-[0.6rem] truncate">
                  Loop · {article.player.name}
                </span>
              </>
            )}
          </div>
          <h3 className="mt-2 font-display font-medium text-lg lg:text-xl tracking-tight leading-snug text-zinc-950 dark:text-stone-50 group-hover:text-turf-800 dark:group-hover:text-turf-300 transition-colors">
            {article.title}
          </h3>
          {article.excerpt && (
            <p className="mt-2 text-sm text-zinc-600 dark:text-stone-400 leading-relaxed line-clamp-2">
              {article.excerpt}
            </p>
          )}
        </div>
      </ArticleCardWrapper>
    </motion.li>
  )
}

function ActualitesPage() {
  const { t, i18n } = useTranslation()
  const lang = i18n.resolvedLanguage ?? 'fr'
  const [articles, setArticles] = useState<Article[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [category, setCategory] = useState<CategoryFilter>('Tous')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    api.get<ArticlesResponse>(`/articles?lang=${lang}`)
      .then((res) => { if (!cancelled) setArticles(res.data) })
      .catch(() => { if (!cancelled) setError(t('news.loadError')) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [lang])

  // Backend already orders featured-first then by published_at desc.
  const featured = articles.find((a) => a.featured) ?? null
  const rest = featured ? articles.filter((a) => a.id !== featured.id) : articles

  const filtered = useMemo(() => {
    if (category === 'Tous') return rest
    return rest.filter((a) => a.category === category)
  }, [category, rest])

  const showFeatured = featured && (category === 'Tous' || category === featured.category)

  return (
    <>
      <Seo
        title={t('news.seo.title')}
        description={t('news.seo.description')}
        path="/actualites"
      />
      {/* Hero */}
      <section className="relative overflow-hidden text-zinc-900 dark:text-stone-100">
        <MeshGradient intensity="medium" tone="auto" />
        <div className="container-page pt-16 pb-12 lg:pt-24 lg:pb-16">
          <span className="font-mono uppercase tracking-[0.18em] text-[0.65rem] text-turf-700 dark:text-turf-300">
            {t('news.hero.eyebrow')}
          </span>
          <h1 className="mt-3 font-display font-semibold text-4xl lg:text-6xl tracking-tightest leading-[1.05] text-zinc-950 dark:text-stone-50 max-w-[20ch]">
            {t('news.hero.title')}
          </h1>
          <p className="mt-6 max-w-[58ch] text-base lg:text-lg text-zinc-600 dark:text-stone-400 leading-relaxed">
            {t('news.hero.paragraph')}
          </p>
        </div>
      </section>

      {/* Filter bar */}
      <section className="sticky nav-sticky z-30 bg-stone-50/90 dark:bg-zinc-950/85 backdrop-blur-md border-b border-stone-200/80 dark:border-stone-50/10">
        <div className="container-page py-4 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          {CATEGORIES.map((c) => {
            const active = category === c
            return (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`relative px-4 py-2.5 sm:py-1.5 rounded-full text-sm transition-colors duration-200 ease-premium whitespace-nowrap ${
                  active
                    ? 'text-stone-50'
                    : 'text-zinc-700 dark:text-stone-300 hover:text-zinc-950 dark:hover:text-stone-50'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="actualites-pill"
                    className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-turf-800"
                    transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                  />
                )}
                <span className="relative">{t(`news.categories.${c}`)}</span>
              </button>
            )
          })}
          <span className="ml-auto hidden md:inline-flex font-mono text-[0.65rem] uppercase tracking-[0.18em] text-zinc-500 dark:text-stone-500">
            <span className="text-zinc-900 dark:text-stone-100 tabular-nums mr-2">
              {filtered.length + (showFeatured ? 1 : 0)}
            </span>
            {t('news.count', { count: filtered.length + (showFeatured ? 1 : 0) })}
          </span>
        </div>
      </section>

      {/* Featured */}
      {showFeatured && featured && (
        <section className="bg-stone-50 dark:bg-zinc-950 pt-12 lg:pt-16 pb-8 lg:pb-10 transition-colors">
          <div className="container-page">
            <span className="eyebrow mb-6 inline-block">{t('news.featured')}</span>
            <HeroArticle article={featured} />
          </div>
        </section>
      )}

      {/* Loading skeleton */}
      {loading && (
        <section className="bg-stone-50 dark:bg-zinc-950 pb-24 lg:pb-32 transition-colors">
          <div className="container-page">
            <div className="mb-8"><Skeleton className="h-4 w-32" /></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {[0,1,2,3,4,5].map((i) => (
                <div key={i} className="space-y-3">
                  <Skeleton className="aspect-[4/3] w-full rounded-2xl" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-4 w-full" />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Grid */}
      {!loading && (
        <section className="bg-stone-50 dark:bg-zinc-950 pb-24 lg:pb-32 transition-colors">
          <div className="container-page">
            <div className="flex items-center justify-between mb-8">
              <span className="font-mono uppercase tracking-[0.18em] text-[0.65rem] text-zinc-500 dark:text-stone-500">
                {category === 'Tous' ? t('news.allTopics') : t('news.categoryLabel', { category: t(`news.categories.${category}`, { defaultValue: category }) })}
              </span>
            </div>

            {error && (
              <div className="px-4 py-8 text-center text-sm text-rose-700 dark:text-rose-400">
                {error}
              </div>
            )}

            {!error && (
              <motion.ul
                initial="hidden"
                whileInView="show"
                viewport={{ once: true, margin: '-80px' }}
                variants={{ show: { transition: { staggerChildren: 0.06 } } }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8"
              >
                <AnimatePresence mode="popLayout">
                  {filtered.length === 0 ? (
                    <motion.li
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="col-span-full text-center py-20 text-zinc-500 dark:text-stone-400"
                    >
                      {t('news.empty.category')}
                    </motion.li>
                  ) : (
                    filtered.map((a, i) => (
                      <ArticleCard
                        key={a.id}
                        article={a}
                        span={i === 0 && filtered.length > 4 ? 'md:col-span-2 lg:col-span-2' : ''}
                      />
                    ))
                  )}
                </AnimatePresence>
              </motion.ul>
            )}
          </div>
        </section>
      )}

      {/* Newsletter / contact CTA */}
      <section className="text-stone-100 py-16 lg:py-24 relative overflow-hidden">
        <MeshGradient intensity="subtle" />
        <div className="container-page grid lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <span className="eyebrow text-turf-300">{t('news.cta.eyebrow')}</span>
            <AnimatedUnderline className="mt-2" />
            <h2 className="mt-3 font-display font-semibold text-3xl lg:text-5xl leading-tight tracking-tight">
              {t('news.cta.title')}
            </h2>
            <p className="mt-4 max-w-[55ch] text-stone-400 leading-relaxed">
              {t('news.cta.body')}
            </p>
          </div>
          <div className="lg:col-span-4 lg:justify-self-end">
            <Link
              to="/contact"
              className="btn bg-stone-50 text-zinc-950 hover:bg-stone-200 text-sm px-5 py-3"
            >
              {t('news.cta.button')}
              <ArrowUpRight size={16} weight="bold" />
            </Link>
          </div>
        </div>
      </section>
    </>
  )
}

export default ActualitesPage
