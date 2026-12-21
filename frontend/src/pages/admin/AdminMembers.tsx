import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { ArrowsClockwise, Copy, EnvelopeSimple, Key, PencilSimple, Plus, TelegramLogo, Trash, X as XIcon } from '@phosphor-icons/react'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { ROLE_LABELS, type AdminRole } from '../../auth/permissions'
import { useTranslation } from 'react-i18next'
import { intlLocale } from '../../i18n/intlLocale'
import Skeleton from '../../components/Skeleton'
import { useConfirm } from '../../components/ConfirmProvider'
import { useToast } from '../../components/ToastProvider'

/**
 * Back-office members (superadmin only, backend AdminMemberController).
 * A new member gets a temporary password, set here and handed over by the
 * superadmin (they must replace it at the first login), and an access email
 * with a link to choose their own and a personal link to the Telegram bot. The
 * table shows whether each member chose their password and joined the
 * channel. A superadmin can also give a member a new temporary password
 * (lost password) or send the access email again. Founder accounts and the
 * founder role are reserved to a founder (the server enforces it too).
 */

interface Member {
  id: number
  name: string
  email: string
  role: AdminRole
  invitation_pending: boolean
  must_change_password: boolean
  password_changed_at: string | null
  telegram: {
    status: 'none' | 'invited' | 'joined' | 'left'
    invited_at: string | null
    joined_at: string | null
    left_at: string | null
  }
  created_at: string | null
}

const BADGE = 'inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[0.7rem]'
const BADGE_WAIT = `${BADGE} border-amber-300/70 bg-amber-50 text-amber-900 dark:border-amber-400/30 dark:bg-amber-500/10 dark:text-amber-200`
const BADGE_OK = `${BADGE} border-turf-200/70 bg-turf-50 text-turf-800 dark:border-turf-400/20 dark:bg-turf-900/30 dark:text-turf-200`
const BADGE_OFF = `${BADGE} border-stone-200 bg-stone-50 text-zinc-500 dark:border-stone-50/10 dark:bg-stone-50/5 dark:text-stone-400`
const BADGE_BAD = `${BADGE} border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-400/20 dark:bg-rose-500/10 dark:text-rose-200`

/** Readable temporary password: 12 characters, letters and digits (never 0/O, 1/l/I). */
function generatePassword(): string {
  const letters = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ'
  const digits = '23456789'
  const all = letters + digits
  const pick = (set: string) => set[crypto.getRandomValues(new Uint32Array(1))[0] % set.length]
  const chars = [pick(letters), pick(digits), ...Array.from({ length: 10 }, () => pick(all))]
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1)
    ;[chars[i], chars[j]] = [chars[j], chars[i]]
  }
  return chars.join('')
}

/** Same rule as the server (User::passwordRule). */
const passwordOk = (v: string) => v.length >= 10 && /\p{L}/u.test(v) && /\d/.test(v)

interface MembersResponse { data: Member[] }

const ROLES: AdminRole[] = ['fondateur', 'superadmin', 'admin', 'scout', 'analyst']
const FOUNDER_ONLY = 'Seul le fondateur peut modifier ce compte.'

/** What each role opens, as shown in the legend and the role picker. */
const ROLE_SCOPE: Record<AdminRole, string> = {
  fondateur: 'Tout, et le seul à lire les messages de contact (confidentiels).',
  superadmin: 'Tout sauf les messages de contact, et la gestion des membres.',
  admin: 'Le site et l’agence, sans Scouting ni Data analyse.',
  scout: 'Le site, l’agence et le Scouting, sans Data analyse.',
  analyst: 'Le site, l’agence et la Data analyse, sans Scouting.',
}

const INPUT =
  'w-full rounded-lg border border-stone-300 bg-white text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 dark:border-stone-50/15 dark:bg-zinc-900 dark:text-stone-50 dark:placeholder:text-stone-500 dark:focus:border-turf-300 px-3 py-2 text-sm focus:outline-none transition'
const LABEL = 'block text-[0.65rem] font-mono uppercase tracking-[0.16em] text-zinc-500 dark:text-stone-400 mb-1'
const ICON_BUTTON =
  'grid place-items-center w-8 h-8 rounded-md text-zinc-500 hover:bg-stone-200/60 hover:text-zinc-900 dark:text-stone-400 dark:hover:bg-stone-50/10 dark:hover:text-stone-50 disabled:opacity-30 disabled:cursor-not-allowed transition'

type FormState = { name: string; email: string; role: AdminRole; password: string }
type FieldErrors = Partial<Record<'name' | 'email' | 'role' | 'password', string>>
const EMPTY: FormState = { name: '', email: '', role: 'admin', password: '' }

function errorsFrom(err: unknown): { fields: FieldErrors; message: string } {
  const data = err instanceof ApiError
    ? (err.data as { errors?: Record<string, string[]>; message?: string } | null)
    : null
  const fields: FieldErrors = {
    name: data?.errors?.name?.[0],
    email: data?.errors?.email?.[0],
    role: data?.errors?.role?.[0],
    password: data?.errors?.password?.[0],
  }
  const first = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined
  return { fields, message: first || data?.message || (err instanceof Error ? err.message : 'Enregistrement impossible.') }
}

export default function AdminMembers() {
  const { user } = useAuth()
  const { i18n } = useTranslation()
  const date = (iso: string | null) => iso
    ? new Intl.DateTimeFormat(intlLocale(i18n.resolvedLanguage), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
    : ''
  const confirm = useConfirm()
  const toast = useToast()
  const [members, setMembers] = useState<Member[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<number | null>(null)
  /** null = form closed, 'new' = adding, a number = editing that member. */
  const [editing, setEditing] = useState<'new' | number | null>(null)
  const [form, setForm] = useState<FormState>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [saving, setSaving] = useState(false)
  /** Member receiving a new temporary password (inline panel), and its value. */
  const [tempFor, setTempFor] = useState<Member | null>(null)
  const [tempPassword, setTempPassword] = useState('')

  const reload = () =>
    api.get<MembersResponse>('/admin/members', { auth: true })
      .then((res) => setMembers(res.data))
      .catch((err: unknown) => toast.error(err instanceof Error ? err.message : 'Chargement impossible.'))
      .finally(() => setLoading(false))

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { reload() }, [])

  const openNew = () => { setTempFor(null); setEditing('new'); setForm({ ...EMPTY, password: generatePassword() }); setErrors({}) }
  const openEdit = (m: Member) => { setTempFor(null); setEditing(m.id); setForm({ ...EMPTY, name: m.name, email: m.email, role: m.role }); setErrors({}) }
  const openTemp = (m: Member) => { setEditing(null); setTempFor(m); setTempPassword(generatePassword()) }

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      toast.success('Mot de passe copié.')
    } catch {
      toast.error('Copie impossible : sélectionnez le mot de passe et copiez-le.')
    }
  }
  const closeForm = () => { setEditing(null); setErrors({}) }

  const isMe = (m: Member) => m.id === user?.id
  const iAmFounder = user?.role === 'fondateur'
  /** Roles this user may hand out: only a founder gives the founder role. */
  const assignable = ROLES.filter((r) => r !== 'fondateur' || iAmFounder)
  /** A founder's account is out of a superadmin's reach. */
  const locked = (m: Member) => m.role === 'fondateur' && !iAmFounder

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    try {
      if (editing === 'new') {
        const res = await api.post<{ email_sent: boolean; email_error: string | null; telegram_invited: boolean; founder: boolean }>('/admin/members', form, { auth: true })
        if (res.founder && res.email_sent) toast.success(`Compte du fondateur créé. ${form.email} reçoit un e-mail pour choisir lui-même son mot de passe : le mot de passe provisoire n’est pas utilisé.`)
        else if (!res.email_sent) toast.error(`Membre ajouté, mais l’e-mail d’accès n’a pas pu partir${res.email_error ? ` (${res.email_error})` : ''}. Renvoyez-le depuis la liste avec l’enveloppe.`)
        else if (!res.telegram_invited) toast.info(`Membre ajouté et e-mail envoyé à ${form.email}, sans lien Telegram (bot Telegram indisponible). Transmettez-lui son mot de passe provisoire.`)
        else toast.success(`Membre ajouté. E-mail envoyé à ${form.email} avec son lien de mot de passe et son lien vers le bot Telegram. Transmettez-lui son mot de passe provisoire.`)
      } else if (typeof editing === 'number') {
        const current = members.find((m) => m.id === editing)
        const payload = current && isMe(current) ? { name: form.name, email: form.email } : { name: form.name, email: form.email, role: form.role }
        await api.patch(`/admin/members/${editing}`, payload, { auth: true })
        toast.success('Membre modifié.')
      }
      closeForm()
      await reload()
    } catch (err: unknown) {
      const { fields, message } = errorsFrom(err)
      setErrors(fields)
      toast.error(message)
    } finally {
      setSaving(false)
    }
  }

  const changeRole = async (m: Member, role: AdminRole) => {
    if (role === m.role || busy != null) return
    const previous = members
    setBusy(m.id)
    setMembers((list) => list.map((x) => (x.id === m.id ? { ...x, role } : x)))
    try {
      await api.patch(`/admin/members/${m.id}`, { role }, { auth: true })
      toast.success(`${m.name} est maintenant ${ROLE_LABELS[role]}.`)
    } catch (err: unknown) {
      setMembers(previous)
      toast.error(errorsFrom(err).message)
    } finally {
      setBusy(null)
    }
  }

  const resendInvitation = async (m: Member) => {
    if (busy != null) return
    setBusy(m.id)
    try {
      const res = await api.post<{ sent: 'access' | 'telegram'; telegram_invited: boolean }>(`/admin/members/${m.id}/invitation`, {}, { auth: true })
      if (res.sent === 'telegram') toast.success(`Lien Telegram envoyé par e-mail à ${m.email}.`)
      else if (res.telegram_invited) toast.success(`E-mail d’accès renvoyé à ${m.email} (lien de mot de passe et lien vers le bot Telegram).`)
      else toast.success(`E-mail d’accès renvoyé à ${m.email}, sans lien Telegram (bot Telegram indisponible).`)
      await reload()
    } catch (err: unknown) {
      toast.error(errorsFrom(err).message)
    } finally {
      setBusy(null)
    }
  }

  // Own row: opens the bot straight away (no email). The tab is opened
  // before the request so the browser doesn't block it as a pop-up.
  const linkMyTelegram = async () => {
    if (busy != null) return
    const tab = window.open('', '_blank')
    setBusy(-1)
    try {
      const res = await api.post<{ link: string }>('/admin/telegram-link', {}, { auth: true })
      if (tab) {
        tab.opener = null
        tab.location.href = res.link
      } else {
        window.location.href = res.link
      }
      toast.info('Appuyez sur « Démarrer » dans Telegram, puis rafraîchissez cette page.')
    } catch (err: unknown) {
      tab?.close()
      toast.error(errorsFrom(err).message)
    } finally {
      setBusy(null)
    }
  }

  const saveTemp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!tempFor) return
    setBusy(tempFor.id)
    try {
      await api.post(`/admin/members/${tempFor.id}/temporary-password`, { password: tempPassword }, { auth: true })
      toast.success(`Nouveau mot de passe provisoire pour ${tempFor.name}. Il devra le changer à sa prochaine connexion.`)
      setTempFor(null)
      await reload()
    } catch (err: unknown) {
      toast.error(errorsFrom(err).message)
    } finally {
      setBusy(null)
    }
  }

  const remove = async (m: Member) => {
    if (!(await confirm({
      title: `Supprimer le compte de « ${m.name} » ?`,
      body: 'Ce membre ne pourra plus se connecter. Ses rapports et contributions restent dans la plateforme, sans son nom. Son espace scout personnel est supprimé. Cette action est définitive.',
      confirmLabel: 'Supprimer',
      danger: true,
    }))) return
    setBusy(m.id)
    try {
      await api.delete(`/admin/members/${m.id}`, { auth: true })
      setMembers((list) => list.filter((x) => x.id !== m.id))
      toast.success('Membre supprimé.')
    } catch (err: unknown) {
      toast.error(errorsFrom(err).message)
    } finally {
      setBusy(null)
    }
  }

  const editingMe = typeof editing === 'number' && editing === user?.id

  return (
    <div className="px-6 lg:px-10 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <span className="eyebrow">Agence</span>
          <h1 className="mt-2 font-display font-semibold text-3xl lg:text-4xl tracking-tight text-zinc-950 dark:text-stone-50">
            Membres
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-stone-400">
            Les comptes qui ont accès à cet espace, et ce que chaque rôle peut ouvrir.
          </p>
        </div>
        {editing === null && (
          <button type="button" onClick={openNew} className="btn btn-primary text-sm inline-flex items-center gap-1.5">
            <Plus size={14} weight="bold" /> Nouveau membre
          </button>
        )}
      </div>

      {editing !== null && (
        <form onSubmit={submit} className="mb-8 rounded-2xl border border-stone-200/80 dark:border-stone-50/10 bg-white dark:bg-zinc-900/40 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-lg text-zinc-950 dark:text-stone-50">
              {editing === 'new' ? 'Nouveau membre' : `Modifier « ${form.name} »`}
            </h2>
            <button type="button" onClick={closeForm} aria-label="Annuler" className="grid place-items-center w-8 h-8 rounded-full text-zinc-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-50/10 transition">
              <XIcon size={16} weight="bold" />
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <label className="block">
              <span className={LABEL}>Nom *</span>
              <input type="text" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={INPUT} required maxLength={120} autoFocus />
              {errors.name && <span className="mt-1 block text-[0.7rem] text-rose-600 dark:text-rose-400">{errors.name}</span>}
            </label>
            <label className="block">
              <span className={LABEL}>E-mail *</span>
              <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className={INPUT} required maxLength={190} />
              {errors.email && <span className="mt-1 block text-[0.7rem] text-rose-600 dark:text-rose-400">{errors.email}</span>}
            </label>
            <label className="block">
              <span className={LABEL}>Rôle *</span>
              <select
                value={form.role}
                onChange={(e) => setForm((f) => ({ ...f, role: e.target.value as AdminRole }))}
                className={INPUT}
                disabled={editingMe}
              >
                {assignable.map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
              </select>
              <span className="mt-1 block text-[0.7rem] text-zinc-500 dark:text-stone-400">
                {editingMe ? 'Vous ne pouvez pas changer votre propre rôle.' : ROLE_SCOPE[form.role]}
              </span>
              {errors.role && <span className="mt-1 block text-[0.7rem] text-rose-600 dark:text-rose-400">{errors.role}</span>}
            </label>
          </div>

          {editing === 'new' && (
            <fieldset className="space-y-2">
              <p className="text-xs text-zinc-500 dark:text-stone-400">
                Vous transmettez vous-même ce mot de passe provisoire au membre. Il reçoit aussi un e-mail avec un lien pour choisir le sien (valable 72 heures) et un lien personnel vers le bot Telegram de l’agence : en appuyant sur « Démarrer », il reçoit les alertes. À sa première connexion, il devra le changer.
              </p>
                <label className="block max-w-md">
                  <span className={LABEL}>Mot de passe provisoire *</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={form.password}
                      onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                      className={`${INPUT} font-mono`}
                      autoComplete="off"
                      spellCheck={false}
                      required
                    />
                    <button type="button" onClick={() => setForm((f) => ({ ...f, password: generatePassword() }))} className={ICON_BUTTON} aria-label="Générer un autre mot de passe" title="Générer un autre mot de passe">
                      <ArrowsClockwise size={15} />
                    </button>
                    <button type="button" onClick={() => copy(form.password)} className={ICON_BUTTON} aria-label="Copier le mot de passe" title="Copier le mot de passe">
                      <Copy size={15} />
                    </button>
                  </div>
                  <span className={`mt-1 block text-[0.7rem] ${passwordOk(form.password) ? 'text-zinc-500 dark:text-stone-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    10 caractères minimum, avec au moins une lettre et un chiffre.
                  </span>
                  {errors.password && <span className="mt-1 block text-[0.7rem] text-rose-600 dark:text-rose-400">{errors.password}</span>}
                </label>
            </fieldset>
          )}

          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={closeForm} className="btn btn-ghost text-sm">Annuler</button>
            <button
              type="submit"
              disabled={saving || (editing === 'new' && !passwordOk(form.password))}
              className="btn btn-primary text-sm"
            >
              {saving ? 'Enregistrement…' : editing === 'new' ? 'Ajouter et envoyer l’accès' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {tempFor && (
        <form onSubmit={saveTemp} className="mb-8 rounded-2xl border border-stone-200/80 dark:border-stone-50/10 bg-white dark:bg-zinc-900/40 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-lg text-zinc-950 dark:text-stone-50">
              Nouveau mot de passe provisoire pour « {tempFor.name} »
            </h2>
            <button type="button" onClick={() => setTempFor(null)} aria-label="Annuler" className="grid place-items-center w-8 h-8 rounded-full text-zinc-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-50/10 transition">
              <XIcon size={16} weight="bold" />
            </button>
          </div>
          <p className="text-xs text-zinc-500 dark:text-stone-400">
            Ses sessions ouvertes seront fermées. Transmettez-lui ce mot de passe : il devra le remplacer à sa prochaine connexion.
          </p>
          <label className="block max-w-md">
            <span className={LABEL}>Mot de passe provisoire *</span>
            <div className="flex gap-2">
              <input type="text" value={tempPassword} onChange={(e) => setTempPassword(e.target.value)} className={`${INPUT} font-mono`} autoComplete="off" spellCheck={false} required autoFocus />
              <button type="button" onClick={() => setTempPassword(generatePassword())} className={ICON_BUTTON} aria-label="Générer un autre mot de passe" title="Générer un autre mot de passe">
                <ArrowsClockwise size={15} />
              </button>
              <button type="button" onClick={() => copy(tempPassword)} className={ICON_BUTTON} aria-label="Copier le mot de passe" title="Copier le mot de passe">
                <Copy size={15} />
              </button>
            </div>
            <span className={`mt-1 block text-[0.7rem] ${passwordOk(tempPassword) ? 'text-zinc-500 dark:text-stone-400' : 'text-rose-600 dark:text-rose-400'}`}>
              10 caractères minimum, avec au moins une lettre et un chiffre.
            </span>
          </label>
          <div className="flex items-center justify-end gap-2">
            <button type="button" onClick={() => setTempFor(null)} className="btn btn-ghost text-sm">Annuler</button>
            <button type="submit" disabled={busy != null || !passwordOk(tempPassword)} className="btn btn-primary text-sm">
              {busy === tempFor.id ? 'Enregistrement…' : 'Enregistrer le mot de passe'}
            </button>
          </div>
        </form>
      )}

      <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white dark:bg-zinc-900 dark:border-stone-50/10">
        <table className="w-full min-w-[780px] text-sm">
          <thead className="bg-stone-100 dark:bg-zinc-950">
            <tr className="text-left text-[0.65rem] font-mono uppercase tracking-[0.16em] text-zinc-600 dark:text-stone-400">
              <th className="px-4 py-2.5">Membre</th>
              <th className="px-4 py-2.5">Rôle</th>
              <th className="px-4 py-2.5">Mot de passe</th>
              <th className="px-4 py-2.5">Telegram</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 dark:divide-stone-50/10">
            {loading && [0, 1, 2].map((i) => (
              <tr key={i}><td colSpan={5} className="px-4 py-3"><Skeleton className="h-10 w-full" /></td></tr>
            ))}
            {!loading && members.map((m) => (
              <tr key={m.id} className="hover:bg-stone-50 dark:hover:bg-stone-50/5 transition-colors">
                <td className="px-4 py-3">
                  <div className="font-medium text-zinc-950 dark:text-stone-50">
                    {m.name}
                    {isMe(m) && <span className="ml-2 text-[0.65rem] font-mono uppercase tracking-[0.12em] text-zinc-400 dark:text-stone-500">Vous</span>}
                  </div>
                  <div className="text-xs text-zinc-500 dark:text-stone-400">{m.email}</div>
                </td>
                <td className="px-4 py-3">
                  <select
                    value={m.role}
                    onChange={(e) => changeRole(m, e.target.value as AdminRole)}
                    disabled={isMe(m) || locked(m) || busy != null}
                    aria-label={`Rôle de ${m.name}`}
                    title={isMe(m) ? 'Vous ne pouvez pas changer votre propre rôle.' : locked(m) ? FOUNDER_ONLY : ROLE_SCOPE[m.role]}
                    className={`${INPUT} w-auto py-1.5 disabled:opacity-60`}
                  >
                    {(locked(m) ? ROLES : assignable).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                </td>
                <td className="px-4 py-3">
                  {m.must_change_password ? (
                    <span className={BADGE_WAIT} title="Il n’a pas encore choisi son propre mot de passe.">Provisoire, pas encore changé</span>
                  ) : m.password_changed_at ? (
                    <span className={BADGE_OK} title="Il a choisi son propre mot de passe.">Changé le {date(m.password_changed_at)}</span>
                  ) : m.invitation_pending ? (
                    <span className={BADGE_WAIT}>Invitation envoyée</span>
                  ) : (
                    <span className={BADGE_OK}>Défini</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  {m.telegram.status === 'joined' ? (
                    <span className={BADGE_OK}>Relié le {date(m.telegram.joined_at)}</span>
                  ) : m.telegram.status === 'invited' ? (
                    <span className={BADGE_WAIT} title={`Lien envoyé le ${date(m.telegram.invited_at)}`}>Lien envoyé, pas encore démarré</span>
                  ) : m.telegram.status === 'left' ? (
                    <span className={BADGE_BAD}>Bot bloqué le {date(m.telegram.left_at)}</span>
                  ) : (
                    <span className={BADGE_OFF} title="Aucun lien vers le bot envoyé depuis le site.">Non invité</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    {isMe(m) && m.telegram.status !== 'joined' && (
                      <button type="button" onClick={linkMyTelegram} disabled={busy != null} className={ICON_BUTTON} aria-label="Relier mon Telegram" title="Relier mon Telegram : ouvre le bot, appuyez sur « Démarrer »">
                        <TelegramLogo size={15} />
                      </button>
                    )}
                    {!isMe(m) && (m.must_change_password || m.telegram.status !== 'joined') && (
                      <button type="button" onClick={() => resendInvitation(m)} disabled={busy != null} className={ICON_BUTTON} aria-label={m.must_change_password ? `Renvoyer l’e-mail d’accès à ${m.name}` : `Envoyer le lien Telegram à ${m.name}`} title={m.must_change_password ? 'Renvoyer l’e-mail d’accès (lien de mot de passe et lien vers le bot Telegram)' : 'Envoyer le lien vers le bot Telegram par e-mail (mot de passe déjà choisi)'}>
                        <EnvelopeSimple size={15} />
                      </button>
                    )}
                    {!isMe(m) && !locked(m) && (
                      <button type="button" onClick={() => openTemp(m)} disabled={busy != null} className={ICON_BUTTON} aria-label={`Nouveau mot de passe provisoire pour ${m.name}`} title="Nouveau mot de passe provisoire">
                        <Key size={15} />
                      </button>
                    )}
                    <button type="button" onClick={() => openEdit(m)} disabled={locked(m) || busy != null} className={ICON_BUTTON} aria-label={`Modifier ${m.name}`} title={locked(m) ? FOUNDER_ONLY : 'Modifier'}>
                      <PencilSimple size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(m)}
                      disabled={isMe(m) || locked(m) || busy != null}
                      className={`${ICON_BUTTON} hover:!text-rose-600 dark:hover:!text-rose-400`}
                      aria-label={`Supprimer ${m.name}`}
                      title={isMe(m) ? 'Vous ne pouvez pas supprimer votre propre compte.' : locked(m) ? FOUNDER_ONLY : 'Supprimer'}
                    >
                      <Trash size={15} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {ROLES.map((r) => (
          <div key={r} className="rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-50/10 dark:bg-zinc-900">
            <div className="font-display font-semibold text-zinc-950 dark:text-stone-50">{ROLE_LABELS[r]}</div>
            <p className="mt-1 text-xs leading-relaxed text-zinc-600 dark:text-stone-400">{ROLE_SCOPE[r]}</p>
          </div>
        ))}
      </section>
    </div>
  )
}
