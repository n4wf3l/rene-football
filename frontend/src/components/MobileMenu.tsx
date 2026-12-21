import { memo, useLayoutEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'framer-motion'
import type { MotionValue } from 'framer-motion'
import { ArrowRight, ArrowUpRight, Gauge, Lock, X } from '@phosphor-icons/react'
import { useTranslation } from 'react-i18next'
import ThemeToggle from '../theme/ThemeToggle'
import BrandLogo from './BrandLogo'
import { SUPPORTED_LOCALES } from '../i18n'
import type { MobileMenuVariant } from './mobileMenuVariant'
import { usePublicPlayers, pickShowcase } from '../lib/usePublicPlayers'
import { isPlaceholderPhoto, playerImage } from '../lib/playerImage'

/**
 * Full-screen mobile menu, three motion concepts to compare
 * (`?menu=1|2|3`, remembered in localStorage):
 *   1 · Révélation — circular reveal from the burger, giant masked type,
 *       slowly turning monogram;
 *   2 · Rideaux    — three curtains wipe up, rows draw their rules, a pill
 *       follows the finger;
 *   3 · Roue       — 3D wheel picker over the roster's photos, draggable
 *       player strip.
 */

export interface MobileMenuItem {
  to: string
  label: string
  end?: boolean
}

interface MobileMenuProps {
  open: boolean
  onClose: () => void
  items: MobileMenuItem[]
  isAdmin: boolean
  adminLabel: string
}

/* ------------------------------------------------------------ shared bits */

function useActiveIndex(items: MobileMenuItem[]): number {
  const { pathname } = useLocation()
  const idx = items.findIndex((it) => (it.end ? pathname === it.to : pathname.startsWith(it.to)))
  return idx
}

function CloseButton({ onClose, delay = 0.2 }: { onClose: () => void; delay?: number }) {
  const { t } = useTranslation()
  return (
    <motion.button
      type="button"
      onClick={onClose}
      aria-label={t('nav.mobile.closeMenu')}
      initial={{ rotate: -90, scale: 0.4, opacity: 0 }}
      animate={{ rotate: 0, scale: 1, opacity: 1 }}
      exit={{ rotate: 90, scale: 0.4, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 260, damping: 18, delay }}
      whileTap={{ scale: 0.88 }}
      className="grid place-items-center w-11 h-11 rounded-full bg-stone-50/10 text-stone-50 border border-stone-50/15"
    >
      <X size={20} weight="bold" />
    </motion.button>
  )
}

function LanguagePills({ layoutId, accent = 'bg-turf-600' }: { layoutId: string; accent?: string }) {
  const { t, i18n } = useTranslation()
  const current = (i18n.resolvedLanguage ?? 'fr').slice(0, 2)
  return (
    <div role="radiogroup" aria-label={t('language.label')} className="relative flex items-center gap-1 rounded-full bg-stone-50/[0.06] border border-stone-50/10 p-1">
      {SUPPORTED_LOCALES.map((lng) => {
        const active = current === lng
        return (
          <button
            key={lng}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={t(`language.${lng}`)}
            onClick={() => { void i18n.changeLanguage(lng) }}
            className={`relative z-0 w-9 h-8 rounded-full font-mono text-[0.7rem] uppercase tracking-wider transition-colors ${active ? 'text-white' : 'text-stone-400'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className={`absolute inset-0 -z-10 rounded-full ${accent}`}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              />
            )}
            {lng}
          </button>
        )
      })}
    </div>
  )
}

function AdminLink({ isAdmin, label, onClose }: { isAdmin: boolean; label: string; onClose: () => void }) {
  return (
    <Link
      to={isAdmin ? '/admin' : '/admin/login'}
      onClick={onClose}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap text-[0.68rem] font-mono uppercase tracking-[0.08em] ${isAdmin ? 'text-turf-300' : 'text-stone-500'}`}
    >
      {isAdmin ? <Gauge size={14} /> : <Lock size={13} />}
      {label}
    </Link>
  )
}

function ContactCta({ onClose, className = '' }: { onClose: () => void; className?: string }) {
  const { t } = useTranslation()
  return (
    <motion.div whileTap={{ scale: 0.97 }} className={className}>
      <Link
        to="/contact"
        onClick={onClose}
        className="group relative flex items-center justify-between overflow-hidden rounded-2xl bg-turf-600 px-5 py-4 text-white"
      >
        <span className="font-display text-lg font-semibold tracking-tight">{t('nav.contact')}</span>
        <motion.span
          className="grid place-items-center w-9 h-9 rounded-full bg-white text-turf-700"
          animate={{ x: [0, 4, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <ArrowRight size={16} weight="bold" />
        </motion.span>
        {/* One-shot light sweep when the menu lands. */}
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-white/25"
          initial={{ left: '-40%' }}
          animate={{ left: '140%' }}
          transition={{ duration: 0.9, delay: 0.75, ease: [0.16, 1, 0.3, 1] }}
        />
      </Link>
    </motion.div>
  )
}

function TopBar({ onClose, children, delay }: { onClose: () => void; children?: ReactNode; delay?: number }) {
  return (
    <div className="relative z-10 flex items-center justify-between px-5 pt-[max(0.75rem,env(safe-area-inset-top))] h-16">
      <Link to="/" onClick={onClose} aria-label="Rene Football">
        <BrandLogo size={32} variant="light" />
      </Link>
      <div className="flex items-center gap-2">
        {children}
        <CloseButton onClose={onClose} delay={delay} />
      </div>
    </div>
  )
}

/* ------------------------------------------------- 1 · Révélation */

const Monogram = memo(function Monogram() {
  return (
    <motion.svg
      aria-hidden="true"
      viewBox="0 0 200 200"
      className="pointer-events-none absolute -right-[35%] top-[18%] w-[130%] text-turf-500/[0.09]"
      initial={{ rotate: -20, scale: 0.8, opacity: 0 }}
      animate={{ rotate: 340, scale: 1, opacity: 1 }}
      transition={{ rotate: { duration: 90, ease: 'linear', repeat: Infinity }, scale: { duration: 1.2, ease: [0.16, 1, 0.3, 1] }, opacity: { duration: 1 } }}
    >
      <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="0.6" strokeDasharray="2 5" />
      <text x="100" y="128" textAnchor="middle" fontFamily="Outfit, sans-serif" fontWeight="700" fontSize="96" fill="none" stroke="currentColor" strokeWidth="1.2">RF</text>
    </motion.svg>
  )
})

function Reveal({ onClose, items, isAdmin, adminLabel }: Omit<MobileMenuProps, 'open'>) {
  const active = useActiveIndex(items)
  const reduce = useReducedMotion()
  const origin = 'at calc(100% - 2.6rem) 2rem'
  return (
    <motion.div
      key="menu-reveal"
      className="fixed inset-0 z-[95] flex flex-col bg-[#060912] text-stone-50 md:hidden overflow-hidden"
      initial={reduce ? { opacity: 0 } : { clipPath: `circle(0% ${origin})` }}
      animate={reduce ? { opacity: 1 } : { clipPath: `circle(150% ${origin})` }}
      exit={reduce ? { opacity: 0 } : { clipPath: `circle(0% ${origin})`, transition: { duration: 0.5, ease: [0.7, 0, 0.84, 0], delay: 0.15 } }}
      transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
    >
      <Monogram />
      <TopBar onClose={onClose} delay={0.3}>
        <ThemeToggle variant="rail" />
      </TopBar>

      <nav className="relative z-10 flex-1 flex flex-col justify-center px-6">
        <ul className="flex flex-col gap-1">
          {items.map((item, i) => {
            const isActive = i === active
            return (
              <li key={item.to} className="overflow-hidden">
                <motion.div
                  initial={{ y: '110%', rotate: 6 }}
                  animate={{ y: 0, rotate: 0 }}
                  exit={{ y: '-110%', transition: { duration: 0.25, delay: i * 0.025, ease: [0.7, 0, 0.84, 0] } }}
                  transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 0.25 + i * 0.06 }}
                  style={{ transformOrigin: 'left bottom' }}
                >
                  <NavLink to={item.to} end={item.end} onClick={onClose} className="group flex items-baseline gap-3 py-1">
                    <span className={`font-mono text-[0.7rem] tabular-nums ${isActive ? 'text-turf-400' : 'text-stone-600'}`}>
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <motion.span
                      whileTap={{ x: 10 }}
                      className={`font-display font-semibold tracking-[-0.04em] leading-[1.02] text-[clamp(1.9rem,9.6vw,3.2rem)] ${isActive ? 'text-turf-400' : 'text-stone-50'}`}
                    >
                      {item.label}
                    </motion.span>
                    {isActive && (
                      <motion.span
                        layoutId="reveal-dot"
                        className="self-center w-2 h-2 rounded-full bg-turf-400"
                        initial={{ scale: 0 }}
                        animate={{ scale: [0, 1.4, 1] }}
                        transition={{ delay: 0.8, duration: 0.5 }}
                      />
                    )}
                  </NavLink>
                </motion.div>
              </li>
            )
          })}
        </ul>
      </nav>

      <motion.div
        className="relative z-10 flex flex-col gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0, transition: { duration: 0.2 } }}
        transition={{ type: 'spring', stiffness: 160, damping: 22, delay: 0.55 }}
      >
        <ContactCta onClose={onClose} />
        <div className="flex items-center justify-between gap-3">
          <LanguagePills layoutId="lang-reveal" />
          <AdminLink isAdmin={isAdmin} label={adminLabel} onClose={onClose} />
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ------------------------------------------------- 2 · Rideaux */

const CURTAINS = ['bg-turf-500', 'bg-turf-800', 'bg-[#05070d]']

function Curtains({ onClose, items, isAdmin, adminLabel }: Omit<MobileMenuProps, 'open'>) {
  const active = useActiveIndex(items)
  const [touched, setTouched] = useState<number | null>(null)
  const { players } = usePublicPlayers()
  const highlight = touched ?? active

  return (
    <motion.div key="menu-curtains" className="fixed inset-0 z-[95] md:hidden text-stone-50" initial="closed" animate="open" exit="closed">
      {CURTAINS.map((bg, i) => (
        <motion.div
          key={bg}
          aria-hidden="true"
          className={`absolute inset-0 ${bg}`}
          variants={{
            closed: { y: '100%', transition: { duration: 0.45, ease: [0.7, 0, 0.84, 0], delay: (CURTAINS.length - 1 - i) * 0.07 } },
            open: { y: '0%', transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: i * 0.09 } },
          }}
        />
      ))}

      <motion.div
        className="relative h-full flex flex-col"
        variants={{ closed: { opacity: 0, transition: { duration: 0.15 } }, open: { opacity: 1, transition: { delay: 0.35 } } }}
      >
        <TopBar onClose={onClose} delay={0.4}>
          <ThemeToggle variant="rail" />
        </TopBar>

        <ul className="flex-1 flex flex-col justify-center px-5" onPointerLeave={() => setTouched(null)}>
          {items.map((item, i) => {
            const on = i === highlight
            const meta = item.to === '/joueurs' && players.length ? String(players.length) : null
            return (
              <li key={item.to} className="relative">
                {/* Rule that draws itself, row by row. */}
                <motion.span
                  aria-hidden="true"
                  className="absolute left-0 right-0 top-0 h-px bg-stone-50/15 origin-left"
                  variants={{ closed: { scaleX: 0 }, open: { scaleX: 1, transition: { duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: 0.45 + i * 0.06 } } }}
                />
                <NavLink
                  to={item.to}
                  end={item.end}
                  onClick={onClose}
                  onPointerDown={() => setTouched(i)}
                  onPointerEnter={() => setTouched(i)}
                  className="relative flex items-center justify-between gap-4 px-3 py-[0.9rem]"
                >
                  {on && (
                    <motion.span
                      layoutId="curtain-pill"
                      className="absolute inset-0 rounded-2xl bg-stone-50"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <motion.span
                    className={`relative font-display font-semibold tracking-[-0.03em] text-[clamp(1.6rem,8vw,2.6rem)] leading-none transition-colors duration-200 ${on ? 'text-zinc-950' : 'text-stone-50'}`}
                    variants={{ closed: { x: -24, opacity: 0 }, open: { x: 0, opacity: 1, transition: { type: 'spring', stiffness: 160, damping: 20, delay: 0.5 + i * 0.06 } } }}
                  >
                    {item.label}
                  </motion.span>
                  <motion.span
                    className={`relative flex items-center gap-2 font-mono text-xs transition-colors duration-200 ${on ? 'text-turf-700' : 'text-stone-500'}`}
                    variants={{ closed: { opacity: 0 }, open: { opacity: 1, transition: { delay: 0.65 + i * 0.06 } } }}
                  >
                    {meta}
                    <motion.span animate={{ rotate: on ? 0 : -45 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
                      <ArrowRight size={18} weight="bold" />
                    </motion.span>
                  </motion.span>
                </NavLink>
              </li>
            )
          })}
        </ul>

        <motion.div
          className="flex flex-col gap-4 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
          variants={{ closed: { y: 30, opacity: 0 }, open: { y: 0, opacity: 1, transition: { type: 'spring', stiffness: 160, damping: 22, delay: 0.85 } } }}
        >
          <ContactCta onClose={onClose} />
          <div className="flex items-center justify-between gap-3">
            <LanguagePills layoutId="lang-curtains" accent="bg-turf-500" />
            <AdminLink isAdmin={isAdmin} label={adminLabel} onClose={onClose} />
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

/* ------------------------------------------------- 3 · Roue */

const ITEM_H = 72

interface WheelItemProps {
  item: MobileMenuItem
  index: number
  scrollY: MotionValue<number>
  isCenter: boolean
  onPick: (index: number) => void
}

function WheelItem({ item, index, scrollY, isCenter, onPick }: WheelItemProps) {
  const d = useTransform(scrollY, (v) => (v - index * ITEM_H) / ITEM_H)
  const rotateX = useTransform(d, [-3, 0, 3], [62, 0, -62])
  const opacity = useTransform(d, [-3, -1, 0, 1, 3], [0.08, 0.35, 1, 0.35, 0.08])
  const scale = useTransform(d, [-2, 0, 2], [0.72, 1, 0.72])
  return (
    <motion.li
      style={{ height: ITEM_H, rotateX, opacity, scale, transformStyle: 'preserve-3d' }}
      className="snap-center flex items-center justify-center"
    >
      <button
        type="button"
        onClick={() => onPick(index)}
        className={`font-display font-semibold tracking-[-0.04em] text-[clamp(2rem,10vw,3.2rem)] leading-none ${isCenter ? 'text-white' : 'text-stone-300'}`}
      >
        {item.label}
      </button>
    </motion.li>
  )
}

function Wheel({ onClose, items, isAdmin, adminLabel }: Omit<MobileMenuProps, 'open'>) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const listRef = useRef<HTMLUListElement | null>(null)
  const activeRoute = useActiveIndex(items)
  const [center, setCenter] = useState(Math.max(0, activeRoute))
  const { players } = usePublicPlayers()
  // Real photos only (initials placeholders look flat full-screen).
  const withPhoto = players.filter((p) => !isPlaceholderPhoto(p.photo_url))
  const showcase = pickShowcase(withPhoto.length >= 3 ? withPhoto : players, 8)
  const { scrollY } = useScroll({ container: listRef })

  useMotionValueEvent(scrollY, 'change', (v) => {
    const i = Math.min(items.length - 1, Math.max(0, Math.round(v / ITEM_H)))
    if (i !== center) setCenter(i)
  })

  useLayoutEffect(() => {
    if (listRef.current) listRef.current.scrollTop = Math.max(0, activeRoute) * ITEM_H
    // Only when the menu opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const pick = (i: number) => {
    if (i === center) {
      onClose()
      navigate(items[i].to)
      return
    }
    listRef.current?.scrollTo({ top: i * ITEM_H, behavior: 'smooth' })
  }

  const bg = showcase.length ? showcase[center % showcase.length] : null

  return (
    <motion.div
      key="menu-wheel"
      className="fixed inset-0 z-[95] flex flex-col bg-[#04060c] text-stone-50 md:hidden overflow-hidden"
      initial={{ opacity: 0, scale: 1.06 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.04, transition: { duration: 0.25 } }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {/* Roster photo behind the wheel, swapped with the centred entry. */}
      <AnimatePresence mode="popLayout">
        {bg && (
          <motion.img
            key={bg.slug}
            src={playerImage(bg)}
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover object-top"
            initial={{ opacity: 0, scale: 1.25 }}
            animate={{ opacity: 0.32, scale: 1.08 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 0.6 }, scale: { duration: 6, ease: 'linear' } }}
          />
        )}
      </AnimatePresence>
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#04060c]/80 via-[#04060c]/30 to-[#04060c]" />

      <TopBar onClose={onClose} delay={0.2}>
        <ThemeToggle variant="rail" />
      </TopBar>

      <div className="relative flex-1 min-h-0" style={{ perspective: 700 }}>
        {/* Selection band */}
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute left-5 right-5 top-1/2 -translate-y-1/2 rounded-2xl border border-turf-400/40 bg-turf-500/10"
          style={{ height: ITEM_H - 6 }}
          initial={{ scaleX: 0.6, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ delay: 0.3, type: 'spring', stiffness: 200, damping: 22 }}
        />
        <ul
          ref={listRef}
          className="relative h-full overflow-y-auto snap-y snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Spacers so the first and last entries can reach the centre. */}
          <li aria-hidden="true" style={{ height: `calc(50% - ${ITEM_H / 2}px)` }} />
          {items.map((item, i) => (
            <WheelItem key={item.to} item={item} index={i} scrollY={scrollY} isCenter={i === center} onPick={pick} />
          ))}
          <li aria-hidden="true" style={{ height: `calc(50% - ${ITEM_H / 2}px)` }} />
        </ul>
        <motion.span
          key={center}
          aria-hidden="true"
          className="pointer-events-none absolute right-7 top-1/2 -translate-y-1/2 text-turf-300"
          initial={{ x: -8, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
        >
          <ArrowUpRight size={22} weight="bold" />
        </motion.span>
      </div>

      {showcase.length > 0 && (
        <div className="relative overflow-hidden px-5" aria-label={t('home.roster.eyebrow')}>
          <motion.div
            drag="x"
            dragConstraints={{ left: -Math.max(0, showcase.length * 92 - 300), right: 0 }}
            dragElastic={0.15}
            className="flex gap-3 cursor-grab active:cursor-grabbing"
            initial={{ x: 60, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 140, damping: 20, delay: 0.4 }}
          >
            {showcase.map((p) => (
              <Link
                key={p.slug}
                to={`/joueurs/${p.slug}`}
                onClick={onClose}
                draggable={false}
                className="shrink-0 w-20"
              >
                <img src={playerImage(p)} alt="" draggable={false} className="w-20 h-24 rounded-xl object-cover object-top border border-stone-50/10" />
                <span className="mt-1 block truncate text-[0.7rem] text-stone-300">{p.name}</span>
              </Link>
            ))}
          </motion.div>
        </div>
      )}

      <motion.div
        className="relative flex flex-col gap-4 px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 160, damping: 22, delay: 0.5 }}
      >
        <ContactCta onClose={onClose} />
        <div className="flex items-center justify-between gap-3">
          <LanguagePills layoutId="lang-wheel" />
          <AdminLink isAdmin={isAdmin} label={adminLabel} onClose={onClose} />
        </div>
      </motion.div>
    </motion.div>
  )
}

/* ------------------------------------------------------------ entry */

export default function MobileMenu({ open, variant, ...rest }: MobileMenuProps & { variant: MobileMenuVariant }) {
  return (
    <AnimatePresence>
      {open && (variant === 2 ? <Curtains {...rest} /> : variant === 3 ? <Wheel {...rest} /> : <Reveal {...rest} />)}
    </AnimatePresence>
  )
}
