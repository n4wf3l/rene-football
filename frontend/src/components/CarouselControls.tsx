import { useEffect, useState } from 'react'
import type { RefObject } from 'react'
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'

interface CarouselControlsProps {
  /** Horizontal scroller whose children are the slides. */
  listRef: RefObject<HTMLUListElement | null>
  count: number
  className?: string
}

/** Centre-to-centre distance between two slides. */
function slideStep(list: HTMLElement): number {
  const [a, b] = Array.from(list.children) as HTMLElement[]
  return a && b ? b.offsetLeft - a.offsetLeft : list.clientWidth
}

/**
 * iOS-style page dots with previous / next buttons for a swiped row of players.
 * Keeps its own state so following the scroll never re-renders the cards.
 */
export default function CarouselControls({ listRef, count, className = '' }: CarouselControlsProps) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const list = listRef.current
    if (!list) return
    let frame = 0
    const read = () => {
      frame = 0
      const i = Math.round(list.scrollLeft / slideStep(list))
      setIndex(Math.max(0, Math.min(count - 1, i)))
    }
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(read) }
    read()
    list.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      list.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [listRef, count])

  if (count < 2) return null

  const go = (delta: number) => {
    const list = listRef.current
    if (!list) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    list.scrollTo({ left: (index + delta) * slideStep(list), behavior: reduce ? 'auto' : 'smooth' })
  }

  const button =
    'grid h-11 w-11 shrink-0 place-items-center rounded-full border border-zinc-950/15 text-zinc-700 transition active:scale-[0.96] disabled:opacity-30 dark:border-stone-50/15 dark:text-stone-200'

  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <button type="button" className={button} onClick={() => go(-1)} disabled={index === 0} aria-label={t('home.hero.prevPlayer')}>
        <ArrowLeft size={16} weight="bold" />
      </button>
      <div className="flex min-w-0 flex-wrap items-center justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span
            key={i}
            className={`h-1.5 rounded-full transition-all duration-300 ease-premium ${
              i === index ? 'w-5 bg-turf-700 dark:bg-turf-300' : 'w-1.5 bg-zinc-950/20 dark:bg-stone-50/25'
            }`}
          />
        ))}
      </div>
      <button type="button" className={button} onClick={() => go(1)} disabled={index === count - 1} aria-label={t('home.hero.nextPlayer')}>
        <ArrowRight size={16} weight="bold" />
      </button>
    </div>
  )
}
