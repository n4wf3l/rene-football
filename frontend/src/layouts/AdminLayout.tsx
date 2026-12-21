import { useEffect, useState } from 'react'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowSquareOut,
  Binoculars,
  CaretDoubleLeft,
  CaretDoubleRight,
  ChartLineUp,
  EnvelopeSimple,
  Eye,
  Gear,
  Globe,
  DeviceMobile,
  Handshake,
  HandHeart,
  House,
  List as ListIcon,
  ListChecks,
  FilePdf,
  MagnifyingGlass,
  Newspaper,
  SignOut,
  SoccerBall,
  Strategy,
  UserGear,
  UsersThree,
  X as XIcon,
} from '@phosphor-icons/react'
import { useAuth } from '../auth/AuthContext'
import { usePermissions, type Permission } from '../auth/permissions'
import { api } from '../api/client'
import ThemeToggle from '../theme/ThemeToggle'
import BrandLogo from '../components/BrandLogo'
import LanguageSwitcher from '../components/LanguageSwitcher'
import PageTransition from '../components/PageTransition'
import AdminStatusBar from '../components/admin/AdminStatusBar'
import type { AdminStatusBarBadges } from '../components/admin/AdminStatusBar'
import { rememberSpacePage, spaceEntry, spaceOf, type AdminSpace } from '../lib/adminSpaces'

const SIDEBAR_STATE_KEY = 'rene_admin_sidebar_open'

type BadgeKey = 'scouting' | 'contact' | 'support'

interface AdminNavItem {
  to: string
  label: string
  icon: PhosphorIcon
  end?: boolean
  /** Optional badge slot - looked up in the SidebarBadges map. */
  badgeKey?: BadgeKey
  /** Shown only to roles with this permission (auth/permissions). */
  need?: Permission
}

interface AdminNavGroup { title: string; items: AdminNavItem[] }

/* Two spaces (lib/adminSpaces): running the website, and the sporting work.
   URLs are unchanged; the menu follows the page that is open. */
const NAV: Record<AdminSpace, AdminNavGroup[]> = {
  site: [
    { title: 'Vue d\u2019ensemble', items: [
      { to: '/admin',               label: 'Tableau de bord', icon: House, end: true },
      { to: '/admin/frequentation', label: 'Fréquentation',   icon: Eye },
    ] },
    { title: 'Contenu du site', items: [
      { to: '/admin/joueurs',       label: 'Joueurs',       icon: SoccerBall },
      { to: '/admin/articles',      label: 'Actualités',    icon: Newspaper },
      { to: '/admin/presentations', label: 'Présentations', icon: FilePdf },
      { to: '/admin/equipe',        label: 'Équipe',        icon: UsersThree },
      { to: '/admin/partenaires',   label: 'Partenaires',   icon: Handshake },
      { to: '/admin/menus-mobiles', label: 'Menus mobiles', icon: DeviceMobile },
    ] },
    { title: 'Agence', items: [
      { to: '/admin/contact',  label: 'Contact',  icon: EnvelopeSimple, badgeKey: 'contact', need: 'messages' },
      { to: '/admin/questionnaires', label: 'Questionnaires', icon: ListChecks },
      { to: '/admin/membres',  label: 'Membres',  icon: UserGear, need: 'members' },
      { to: '/admin/reglages', label: 'Réglages', icon: Gear },
    ] },
  ],
  sport: [
    { title: 'Vue d\u2019ensemble', items: [
      { to: '/admin/sportif', label: 'Tableau de bord', icon: Strategy, end: true },
    ] },
    { title: 'Outils', items: [
      { to: '/admin/analyse',   label: 'Data analyse',        icon: ChartLineUp, need: 'analysis' },
      { to: '/admin/scouting',  label: 'Scouting',            icon: Binoculars, badgeKey: 'scouting', need: 'scouting' },
      { to: '/admin/recherche', label: 'Centre de recherche', icon: MagnifyingGlass },
    ] },
    { title: 'Jeunes joueurs', items: [
      { to: '/admin/accompagnement', label: 'Accompagnement', icon: HandHeart, badgeKey: 'support' },
    ] },
  ],
}

/* Each space has its own accent so it is always clear where you are. */
const TONE: Record<AdminSpace, { link: string; bar: string; icon: string; badgeOn: string; badgeOff: string }> = {
  site: {
    link: 'bg-turf-50 text-turf-900 border border-turf-200/70 dark:bg-turf-900/25 dark:text-stone-50 dark:border-turf-400/15',
    bar: 'bg-turf-600 dark:bg-turf-300',
    icon: 'text-turf-700 dark:text-turf-300',
    badgeOn: 'bg-turf-600 text-stone-50 dark:bg-turf-300 dark:text-zinc-950',
    badgeOff: 'bg-turf-50 text-turf-700 border border-turf-200/70 dark:bg-turf-900/40 dark:text-turf-200 dark:border-turf-400/20',
  },
  sport: {
    link: 'bg-emerald-50 text-emerald-900 border border-emerald-200/70 dark:bg-emerald-900/25 dark:text-stone-50 dark:border-emerald-400/15',
    bar: 'bg-emerald-600 dark:bg-emerald-300',
    icon: 'text-emerald-700 dark:text-emerald-300',
    badgeOn: 'bg-emerald-600 text-stone-50 dark:bg-emerald-300 dark:text-zinc-950',
    badgeOff: 'bg-emerald-50 text-emerald-700 border border-emerald-200/70 dark:bg-emerald-900/40 dark:text-emerald-200 dark:border-emerald-400/20',
  },
}

interface SidebarLinkProps {
  to: string
  label: string
  icon: PhosphorIcon
  end?: boolean
  /** Numeric count displayed as a pill on the right of the link. 0/null = hidden. */
  badge?: number | null
  space: AdminSpace
}

function SidebarLink({ to, label, icon: Icon, end, badge, space }: SidebarLinkProps) {
  const tone = TONE[space]
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        `group relative flex items-center gap-3 pl-5 pr-4 py-2.5 rounded-xl text-sm transition-colors duration-200 ease-premium ${
          isActive
            ? tone.link
            : 'text-zinc-600 border border-transparent hover:bg-stone-200/50 hover:text-zinc-950 dark:text-stone-400 dark:hover:bg-stone-50/5 dark:hover:text-stone-100'
        }`
      }
    >
      {({ isActive }) => (
        <>
          {isActive && (
            <motion.span
              layoutId="admin-nav-active"
              className={`absolute inset-y-1.5 left-0 w-[3px] rounded-r-full ${tone.bar}`}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            />
          )}
          <Icon
            size={18}
            weight={isActive ? 'duotone' : 'regular'}
            className={isActive
              ? tone.icon
              : 'text-zinc-500 group-hover:text-zinc-800 dark:text-stone-500 dark:group-hover:text-stone-200'}
          />
          <span className={`flex-1 ${isActive ? 'font-medium' : ''}`}>{label}</span>
          {badge != null && badge > 0 && (
            <span
              aria-label={`${badge} en attente`}
              className={`inline-grid place-items-center min-w-[18px] h-[18px] px-1 rounded-full text-[0.6rem] font-mono tabular-nums shrink-0 ${
                isActive ? tone.badgeOn : tone.badgeOff
              }`}
            >
              {badge > 99 ? '99+' : badge}
            </span>
          )}
        </>
      )}
    </NavLink>
  )
}

interface SidebarProps {
  /** Mobile drawer close (X button on small screens). */
  onCloseMobile?: () => void
  /** Desktop collapse (chevron in the header). */
  onCollapseDesktop?: () => void
  /** Pending counts for the sidebar badges, polled by the parent layout
   *  and shared with AdminStatusBar (single source of truth, single fetch). */
  badges: Record<BadgeKey, number>
}

/** Site / Sportif switch at the top of the menu. The other space's pending
 *  count shows on its button, so nothing waits unseen. */
function SpaceSwitcher({ space, badges }: { space: AdminSpace; badges: Record<BadgeKey, number> }) {
  const navigate = useNavigate()
  const items: Array<{ key: AdminSpace; label: string; Icon: PhosphorIcon; pending: number }> = [
    { key: 'site', label: 'Site', Icon: Globe, pending: badges.contact },
    { key: 'sport', label: 'Sportif', Icon: Strategy, pending: badges.scouting + badges.support },
  ]
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl border border-stone-200 bg-stone-100/70 p-1 dark:border-stone-50/10 dark:bg-stone-50/[0.03]" role="tablist" aria-label="Espace du back-office">
      {items.map(({ key, label, Icon, pending }) => {
        const active = space === key
        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => { if (!active) navigate(spaceEntry(key)) }}
            className={`relative inline-flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
              active
                ? `bg-white shadow-sm dark:bg-zinc-800 ${key === 'sport' ? 'text-emerald-800 dark:text-emerald-200' : 'text-turf-800 dark:text-turf-200'}`
                : 'text-zinc-500 hover:text-zinc-900 dark:text-stone-400 dark:hover:text-stone-100'
            }`}
          >
            <Icon size={14} weight={active ? 'duotone' : 'regular'} />
            {label}
            {!active && pending > 0 && (
              <span
                aria-label={`${pending} en attente`}
                className={`ml-0.5 inline-grid h-4 min-w-4 place-items-center rounded-full px-1 font-mono text-[0.55rem] tabular-nums text-stone-50 ${key === 'sport' ? 'bg-emerald-600' : 'bg-turf-600'}`}
              >
                {pending > 99 ? '99+' : pending}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

function Sidebar({ onCloseMobile, onCollapseDesktop, badges }: SidebarProps) {
  const { user, logout } = useAuth()
  const perms = usePermissions()
  const navigate = useNavigate()
  const space = spaceOf(useLocation().pathname)

  const handleLogout = async () => {
    await logout()
    navigate('/admin/login', { replace: true })
  }

  return (
    <aside className="flex flex-col h-full w-64 bg-white text-zinc-900 border-r border-stone-200 dark:bg-zinc-950 dark:text-stone-100 dark:border-stone-50/10">
      <div className="flex items-center justify-between px-5 h-16 border-b border-stone-200 dark:border-stone-50/10">
        <div className="inline-flex items-center gap-2.5 min-w-0">
          <BrandLogo size={32} />
          <div className="leading-tight min-w-0">
            <div className="font-display font-semibold text-zinc-950 dark:text-stone-50 text-sm truncate">Rene Football</div>
            <div className={`text-[0.65rem] font-mono uppercase tracking-wider ${space === 'sport' ? 'text-emerald-700 dark:text-emerald-300' : 'text-turf-700 dark:text-turf-300'}`}>
              {space === 'sport' ? 'Espace sportif' : 'Back-office · Site'}
            </div>
          </div>
        </div>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden text-zinc-500 hover:text-zinc-900 dark:text-stone-300 dark:hover:text-stone-50 transition shrink-0"
            aria-label="Fermer le menu"
          >
            <XIcon size={18} weight="regular" />
          </button>
        )}
        {onCollapseDesktop && (
          <button
            type="button"
            onClick={onCollapseDesktop}
            className="hidden lg:grid place-items-center w-7 h-7 rounded-md text-zinc-500 hover:bg-stone-200/60 hover:text-zinc-900 dark:text-stone-400 dark:hover:bg-stone-50/10 dark:hover:text-stone-50 transition shrink-0"
            aria-label="Replier la sidebar"
            title="Replier la sidebar"
          >
            <CaretDoubleLeft size={14} weight="bold" />
          </button>
        )}
      </div>

      <div className="px-3 pt-4">
        <SpaceSwitcher space={space} badges={badges} />
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {NAV[space].map((group) => ({ ...group, items: group.items.filter((i) => !i.need || perms[i.need]) }))
          .filter((group) => group.items.length > 0)
          .map((group) => (
          <div key={group.title} className="space-y-1">
            <div className="px-3 mb-2 text-[0.6rem] font-mono uppercase tracking-[0.2em] text-zinc-400 dark:text-stone-500">
              {group.title}
            </div>
            {group.items.map((item) => (
              <SidebarLink
                key={item.to}
                {...item}
                space={space}
                badge={item.badgeKey ? badges[item.badgeKey] : null}
              />
            ))}
          </div>
        ))}
      </nav>

      <div className="border-t border-stone-200 dark:border-stone-50/10 p-4">
        {/* User identity row — avatar + name + email */}
        <div className="flex items-center gap-3 mb-3">
          <div className="grid place-items-center w-9 h-9 rounded-full bg-stone-200 text-zinc-700 dark:bg-stone-50/10 dark:text-stone-100 text-xs font-medium shrink-0">
            {(user?.name || '?').slice(0, 2).toUpperCase()}
          </div>
          <div className="leading-tight overflow-hidden flex-1 min-w-0">
            <div className="text-sm text-zinc-900 dark:text-stone-100 truncate">{user?.name}</div>
            <div className="text-[0.65rem] font-mono text-zinc-500 dark:text-stone-500 truncate">{user?.email}</div>
          </div>
        </div>

        {/* Utility row — language, theme, view-public-site. Grouped here
            instead of sprinkled through the nav so the sidebar body stays
            focused on actual back-office destinations. */}
        <div className="flex items-center justify-between gap-2 mb-3 rounded-xl border border-stone-200 dark:border-stone-50/10 bg-stone-50/60 dark:bg-stone-50/[0.02] px-2 py-1.5">
          <LanguageSwitcher
            variant="chip"
            direction="up"
            align="start"
            lockedTo="fr"
            lockedNote="Le back-office est disponible uniquement en français. Les autres langues sont réservées au site public."
          />
          <ThemeToggle variant="header" className="!w-8 !h-8" />
          <a
            href="/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Voir le site public (nouvel onglet)"
            title="Voir le site public (nouvel onglet)"
            className="grid place-items-center w-8 h-8 rounded-full text-zinc-600 hover:text-zinc-900 hover:bg-zinc-900/5 dark:text-stone-400 dark:hover:text-stone-50 dark:hover:bg-stone-50/5 transition-colors"
          >
            <ArrowSquareOut size={14} weight="regular" />
          </a>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-mono uppercase tracking-[0.16em] text-zinc-600 border border-stone-300 hover:border-zinc-900 hover:text-zinc-900 dark:text-stone-300 dark:border-stone-50/10 dark:hover:border-stone-50/30 dark:hover:text-stone-50 transition"
        >
          <SignOut size={14} weight="bold" />
          Déconnexion
        </button>
      </div>
    </aside>
  )
}

interface ReopenHandleProps {
  onClick: () => void
}

/**
 * Floating handle on the left edge - only rendered when the desktop sidebar
 * is collapsed. Visually echoes the BrandLogo + a chevron, so the user
 * always has a recognizable way back to the menu.
 */
function ReopenHandle({ onClick }: ReopenHandleProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ x: -32, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: -32, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 280, damping: 28 }}
      whileHover={{ x: 2 }}
      aria-label="Rouvrir la sidebar"
      title="Rouvrir la sidebar"
      className="hidden lg:flex fixed left-3 top-1/2 -translate-y-1/2 z-30 flex-col items-center gap-1.5 rounded-full bg-white/95 backdrop-blur border border-stone-200 dark:bg-zinc-900/95 dark:border-stone-50/10 px-2 py-3 shadow-diffusion text-zinc-700 dark:text-stone-300 hover:text-zinc-950 dark:hover:text-stone-50 transition-colors"
    >
      <BrandLogo size={22} />
      <CaretDoubleRight size={12} weight="bold" />
    </motion.button>
  )
}

function readInitialDesktopOpen(): boolean {
  if (typeof window === 'undefined') return true
  try {
    const v = window.localStorage.getItem(SIDEBAR_STATE_KEY)
    if (v === 'closed') return false
    if (v === 'open') return true
  } catch { /* ignore */ }
  return true
}

/* Routes that auto-collapse the sidebar so the editor gets the full width.
   The user keeps control: they can re-open it via the floating handle, and the
   choice is NOT persisted to localStorage so leaving the route restores their
   regular preference. */
const FOCUS_ROUTES: RegExp[] = [
  /^\/admin\/joueurs\/nouveau$/,
  /^\/admin\/joueurs\/[^/]+\/edit$/,
  /^\/admin\/articles\/nouveau$/,
  /^\/admin\/articles\/[^/]+\/edit$/,
  /^\/admin\/equipe\/nouveau$/,
  /^\/admin\/equipe\/[^/]+\/edit$/,
  /^\/admin\/presentations\/nouvelle$/,
  /^\/admin\/presentations\/annonce$/,
  /^\/admin\/presentations\/[^/]+\/edit$/,
  // Scouting cockpit has its own internal sidebar - collapse the outer one.
  /^\/admin\/scouting$/,
]

function isFocusRoute(pathname: string): boolean {
  return FOCUS_ROUTES.some((rx) => rx.test(pathname))
}

function AdminLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [desktopOpen, setDesktopOpen] = useState<boolean>(() => readInitialDesktopOpen())
  const [badges, setBadges] = useState<Record<BadgeKey, number>>({ scouting: 0, contact: 0, support: 0 })
  const location = useLocation()

  /**
   * Shared inbox poll for the sidebar badges AND the top status bar.
   * Lifted here so there's a single fetch per route change instead of
   * each consumer polling its own copy.
   *
   *  - Fires once on mount.
   *  - Refires whenever the route changes (cheap, gives the impression of "live").
   *  - 401-tolerant so the layout doesn't blow up if the token expires mid-session.
   */
  const { scouting: canScout, messages: canReadMessages } = usePermissions()
  useEffect(() => {
    let cancelled = false
    // Scouting inbox: only for roles that can open the cockpit.
    if (canScout) {
      api.get<{ to_validate: number; my_reports_needing_changes: number }>('/admin/scouting/inbox', { auth: true })
        .then((d) => {
          if (cancelled) return
          const count = (d?.to_validate ?? 0) + (d?.my_reports_needing_changes ?? 0)
          setBadges((prev) => ({ ...prev, scouting: count }))
        })
        .catch(() => { /* silently ignore - badge falls back to 0 */ })
    }

    // Contact messages are confidential: only the founder sees them, or their count.
    if (canReadMessages) {
      api.get<{ meta?: { counts?: Record<string, number> } }>('/admin/contact-submissions?per_page=1&status=new', { auth: true })
        .then((d) => {
          if (cancelled) return
          const count = d?.meta?.counts?.new ?? 0
          setBadges((prev) => ({ ...prev, contact: count }))
        })
        .catch(() => { /* silently ignore */ })
    }

    api.get<{ meta?: { counts?: Record<string, number> } }>('/admin/support/applications?status=new', { auth: true })
      .then((d) => {
        if (cancelled) return
        setBadges((prev) => ({ ...prev, support: d?.meta?.counts?.new ?? 0 }))
      })
      .catch(() => { /* silently ignore */ })
    return () => { cancelled = true }
  }, [location.pathname, canScout, canReadMessages])

  // Switching space leads back to the page last opened there.
  useEffect(() => {
    rememberSpacePage(location.pathname + location.search)
  }, [location.pathname, location.search])

  const statusBarBadges: AdminStatusBarBadges = badges
  const inFocusRoute = isFocusRoute(location.pathname)

  // Persist user-driven open/close (but skip when we're on a focus route - the
  // collapse there is route-driven, not user-driven, and shouldn't overwrite
  // their default preference).
  useEffect(() => {
    if (isFocusRoute(location.pathname)) return
    try {
      window.localStorage.setItem(SIDEBAR_STATE_KEY, desktopOpen ? 'open' : 'closed')
    } catch { /* ignore */ }
  }, [desktopOpen, location.pathname])

  // Auto-collapse the sidebar when we enter an editor route; restore the saved
  // preference when we leave it. Reads each time the path changes.
  useEffect(() => {
    if (isFocusRoute(location.pathname)) {
      setDesktopOpen(false)
    } else {
      setDesktopOpen(readInitialDesktopOpen())
    }
  }, [location.pathname])

  return (
    <div className="flex min-h-[100dvh] bg-stone-100 dark:bg-zinc-950">
      {/* Desktop sidebar - collapsible, persisted state. */}
      <AnimatePresence initial={false}>
        {desktopOpen && (
          <motion.div
            key="admin-sidebar"
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 256, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 32 }}
            className="hidden lg:block sticky top-0 h-[100dvh] overflow-hidden shrink-0"
          >
            <Sidebar onCollapseDesktop={() => setDesktopOpen(false)} badges={badges} />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {!desktopOpen && <ReopenHandle key="admin-reopen" onClick={() => setDesktopOpen(true)} />}
      </AnimatePresence>

      {/* Mobile drawer (independent of the desktop collapse state). */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-zinc-950/60"
              onClick={() => setMobileOpen(false)}
            />
            <motion.div
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ type: 'spring', stiffness: 300, damping: 32 }}
              className="relative h-full"
            >
              <Sidebar onCloseMobile={() => setMobileOpen(false)} badges={badges} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="lg:hidden flex items-center justify-between bg-white text-zinc-900 border-stone-200 dark:bg-zinc-950 dark:text-stone-100 dark:border-stone-50/10 h-14 px-4 border-b">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="text-zinc-700 hover:text-zinc-900 dark:text-stone-200 dark:hover:text-stone-50 transition"
            aria-label="Ouvrir le menu"
          >
            <ListIcon size={22} weight="regular" />
          </button>
          <div className="font-display font-semibold text-sm">
            Rene <span className="text-turf-700 dark:text-turf-300">Football</span>
          </div>
          <ThemeToggle variant="header" className="!w-8 !h-8" />
        </header>

        {/* Desktop-only status bar : wayfinding + chips cliquables vers les
            inboxes qui ont du contenu en attente. Masqué sur les focus-routes
            (éditeurs) pour maximiser la zone de travail. */}
        {!inFocusRoute && <AdminStatusBar badges={statusBarBadges} />}

        <main className="flex-1 min-w-0">
          <PageTransition>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  )
}

export default AdminLayout
