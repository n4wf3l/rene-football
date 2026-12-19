import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ArrowSquareOut,
  EnvelopeSimple,
  Eye,
  EyeSlash,
  MagnifyingGlass,
  Phone,
  Star,
  Trash,
  VideoCamera,
} from '@phosphor-icons/react'
import { api } from '../../api/client'
import { useConfirm } from '../../components/ConfirmProvider'
import { useToast } from '../../components/ToastProvider'
import StickySaveBar from '../../components/admin/StickySaveBar'
import { FieldRow, INPUT_BASE, TextArea, TextInput } from '../../components/FormFields'
import type {
  AdminSupportPlan,
  SupportApplication,
  SupportApplicationStatus,
  SupportPeriod,
} from '../../types/support'

/* Admin of the paid support ("accompagnement"): sign-up requests sent from
   /accompagnement, and the formulas shown there. Back-office copy is French
   like the rest of the admin. */

type Tab = 'requests' | 'plans'

const STATUS_META: Record<SupportApplicationStatus, { label: string; className: string }> = {
  new:       { label: 'Nouvelle',  className: 'bg-rose-600 text-stone-50' },
  reviewing: { label: 'En étude',  className: 'bg-amber-500 text-zinc-950' },
  accepted:  { label: 'Acceptée',  className: 'bg-emerald-600 text-stone-50' },
  declined:  { label: 'Refusée',   className: 'bg-zinc-400 text-stone-50 dark:bg-zinc-700' },
}
const STATUSES = Object.keys(STATUS_META) as SupportApplicationStatus[]

const PERIODS: { value: SupportPeriod; label: string }[] = [
  { value: 'month',  label: 'par mois' },
  { value: 'season', label: 'par saison' },
  { value: 'year',   label: 'par an' },
  { value: 'once',   label: 'paiement unique' },
]

const RELATION_LABEL: Record<string, string> = { parent: 'parent', tutor: 'tuteur légal', other: 'proche' }

function fmtDate(iso: string | null, withTime = false): string {
  if (!iso) return '-'
  const d = new Date(iso)
  return d.toLocaleDateString('fr-FR', withTime ? { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function errMsg(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback
}

/* -------------------------------------------------------------------------- */
/*  Requests                                                                  */
/* -------------------------------------------------------------------------- */

function Requests() {
  const toast = useToast()
  const confirm = useConfirm()
  const [rows, setRows] = useState<SupportApplication[]>([])
  const [counts, setCounts] = useState<Record<SupportApplicationStatus, number>>({ new: 0, reviewing: 0, accepted: 0, declined: 0 })
  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState<SupportApplicationStatus | 'all'>('all')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [note, setNote] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const qs = new URLSearchParams()
      if (status !== 'all') qs.set('status', status)
      if (search.trim()) qs.set('search', search.trim())
      const res = await api.get<{ data: SupportApplication[]; meta: { counts: Record<SupportApplicationStatus, number> } }>(
        `/admin/support/applications?${qs.toString()}`, { auth: true },
      )
      setRows(res.data)
      setCounts(res.meta.counts)
    } catch (e) {
      toast.error(errMsg(e, 'Chargement des demandes impossible.'))
    } finally {
      setLoading(false)
    }
  }, [status, search, toast])

  useEffect(() => {
    const id = window.setTimeout(load, search ? 250 : 0)
    return () => window.clearTimeout(id)
  }, [load, search])

  const selected = rows.find((r) => r.id === selectedId) ?? null
  useEffect(() => { setNote(selected?.admin_note ?? '') }, [selected?.id, selected?.admin_note])

  const patch = async (row: SupportApplication, body: Partial<Pick<SupportApplication, 'status' | 'admin_note'>>, ok: string) => {
    try {
      const res = await api.patch<{ data: SupportApplication }>(`/admin/support/applications/${row.id}`, body, { auth: true })
      setRows((all) => all.map((r) => (r.id === row.id ? res.data : r)))
      if (body.status && body.status !== row.status) {
        setCounts((c) => ({ ...c, [row.status]: Math.max(0, c[row.status] - 1), [body.status as SupportApplicationStatus]: c[body.status as SupportApplicationStatus] + 1 }))
      }
      toast.success(ok)
    } catch (e) {
      toast.error(errMsg(e, 'Enregistrement impossible.'))
    }
  }

  const remove = async (row: SupportApplication) => {
    const ok = await confirm({
      title: `Supprimer la demande de ${row.player_first_name} ${row.player_last_name} ?`,
      body: 'Les informations du joueur et de sa famille seront effacées. Cette action est définitive.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await api.delete(`/admin/support/applications/${row.id}`, { auth: true })
      setRows((all) => all.filter((r) => r.id !== row.id))
      setCounts((c) => ({ ...c, [row.status]: Math.max(0, c[row.status] - 1) }))
      setSelectedId(null)
      toast.success('Demande supprimée.')
    } catch (e) {
      toast.error(errMsg(e, 'Suppression impossible.'))
    }
  }

  const total = STATUSES.reduce((n, s) => n + counts[s], 0)

  return (
    <>
      <div className="mb-5 grid grid-cols-1 gap-3 lg:grid-cols-[1fr_auto]">
        <div className="relative">
          <MagnifyingGlass size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 dark:text-stone-500" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un joueur, un parent, un club, un email…"
            className={`${INPUT_BASE} pl-9 py-2.5 rounded-xl`}
          />
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl border border-stone-300 bg-white p-1 dark:border-stone-50/15 dark:bg-zinc-900">
          {(['all', ...STATUSES] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                status === s ? 'bg-zinc-950 text-stone-50 dark:bg-stone-50 dark:text-zinc-950' : 'text-zinc-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-50/5'
              }`}
            >
              {s === 'all' ? `Toutes (${total})` : `${STATUS_META[s].label} (${counts[s]})`}
            </button>
          ))}
        </div>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-50/10 dark:bg-zinc-900">
          {loading && rows.length === 0 && <div className="p-8 text-sm text-zinc-500 dark:text-stone-400">Chargement…</div>}
          {!loading && rows.length === 0 && (
            <div className="p-8 text-sm text-zinc-500 dark:text-stone-400">
              {total === 0 ? 'Aucune demande pour l\u2019instant. Elles arriveront ici depuis la page Accompagnement du site.' : 'Aucune demande ne correspond aux filtres.'}
            </div>
          )}
          <ul className="divide-y divide-stone-200 dark:divide-stone-50/10">
            {rows.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(r.id)}
                  className={`flex w-full items-center gap-4 px-4 py-3 text-left transition-colors ${selectedId === r.id ? 'bg-stone-100 dark:bg-stone-50/5' : 'hover:bg-stone-50 dark:hover:bg-stone-50/[0.02]'}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-950 dark:text-stone-50">{r.player_first_name} {r.player_last_name}</span>
                      {r.age != null && <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-stone-400">{r.age} ans</span>}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-zinc-500 dark:text-stone-400">
                      {r.plan_name ?? 'Formule supprimée'}{r.club ? ` · ${r.club}` : ''}{r.position ? ` · ${r.position}` : ''}
                    </div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[0.65rem] font-medium ${STATUS_META[r.status].className}`}>{STATUS_META[r.status].label}</span>
                  <span className="hidden shrink-0 font-mono text-[0.7rem] tabular-nums text-zinc-400 dark:text-stone-500 sm:inline">{fmtDate(r.created_at, true)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <aside className="rounded-2xl border border-stone-200 bg-white p-6 dark:border-stone-50/10 dark:bg-zinc-900 xl:sticky xl:top-16">
          {!selected ? (
            <p className="text-sm text-zinc-500 dark:text-stone-400">Choisissez une demande pour voir le détail.</p>
          ) : (
            <div className="flex flex-col gap-6">
              <div>
                <div className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-zinc-500 dark:text-stone-400">Formule {selected.plan_name ?? '-'}</div>
                <h2 className="mt-1 font-display text-xl font-semibold text-zinc-950 dark:text-stone-50">{selected.player_first_name} {selected.player_last_name}</h2>
                <div className="mt-1 text-sm text-zinc-600 dark:text-stone-400">
                  {selected.age != null ? `${selected.age} ans · né le ${fmtDate(selected.date_of_birth)}` : '-'}
                  {selected.nationality ? ` · ${selected.nationality}` : ''}
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {STATUSES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => s !== selected.status && patch(selected, { status: s }, `Statut : ${STATUS_META[s].label}.`)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      selected.status === s ? `${STATUS_META[s].className} border-transparent` : 'border-stone-300 text-zinc-600 hover:border-zinc-400 dark:border-stone-50/15 dark:text-stone-400'
                    }`}
                  >
                    {STATUS_META[s].label}
                  </button>
                ))}
              </div>

              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                <dt className="text-zinc-500 dark:text-stone-400">Club</dt><dd className="text-zinc-900 dark:text-stone-100">{selected.club || '-'}</dd>
                <dt className="text-zinc-500 dark:text-stone-400">Poste</dt><dd className="text-zinc-900 dark:text-stone-100">{selected.position || '-'}</dd>
                <dt className="text-zinc-500 dark:text-stone-400">Reçue le</dt><dd className="text-zinc-900 dark:text-stone-100">{fmtDate(selected.created_at, true)}</dd>
              </dl>

              {selected.video_url && (
                <a href={selected.video_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-medium text-turf-700 hover:underline dark:text-turf-300">
                  <VideoCamera size={16} /> Voir la vidéo <ArrowSquareOut size={12} />
                </a>
              )}

              {selected.message && (
                <div>
                  <div className="mb-1 text-[0.65rem] font-mono uppercase tracking-[0.16em] text-zinc-500 dark:text-stone-400">Message</div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-700 dark:text-stone-300">{selected.message}</p>
                </div>
              )}

              <div className="rounded-xl border border-stone-200 p-4 dark:border-stone-50/10">
                <div className="text-[0.65rem] font-mono uppercase tracking-[0.16em] text-zinc-500 dark:text-stone-400">
                  {selected.submitter_type === 'guardian' ? `Demande faite par un ${RELATION_LABEL[selected.guardian_relation ?? 'other'] ?? 'proche'}` : 'Demande faite par le joueur'}
                </div>
                <div className="mt-1 text-sm font-medium text-zinc-950 dark:text-stone-50">{selected.contact_name}</div>
                <div className="mt-3 flex flex-col gap-1.5 text-sm">
                  <a href={`mailto:${selected.email}`} className="inline-flex items-center gap-2 text-zinc-700 hover:text-zinc-950 dark:text-stone-300 dark:hover:text-stone-50"><EnvelopeSimple size={15} /> {selected.email}</a>
                  {selected.phone && <a href={`tel:${selected.phone.replace(/\s+/g, '')}`} className="inline-flex items-center gap-2 font-mono text-zinc-700 hover:text-zinc-950 dark:text-stone-300 dark:hover:text-stone-50"><Phone size={15} /> {selected.phone}</a>}
                </div>
              </div>

              <div>
                <FieldRow label="Note interne" hint="visible seulement dans l'admin">
                  <TextArea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Appel prévu, retour de la famille…" />
                </FieldRow>
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    disabled={note === (selected.admin_note ?? '')}
                    onClick={() => patch(selected, { admin_note: note }, 'Note enregistrée.')}
                    className="btn btn-primary !py-1.5 !text-xs disabled:opacity-40"
                  >
                    Enregistrer la note
                  </button>
                </div>
              </div>

              <button type="button" onClick={() => remove(selected)} className="inline-flex items-center gap-2 self-start text-xs font-medium text-rose-700 hover:underline dark:text-rose-400">
                <Trash size={14} /> Supprimer la demande
              </button>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}

/* -------------------------------------------------------------------------- */
/*  Plans                                                                     */
/* -------------------------------------------------------------------------- */

interface PlanDraft extends AdminSupportPlan {
  /** Services edited as one per line. */
  featuresText: string
}

function toDraft(p: AdminSupportPlan): PlanDraft {
  return { ...p, featuresText: (p.features ?? []).join('\n') }
}

function Plans() {
  const toast = useToast()
  const [drafts, setDrafts] = useState<PlanDraft[] | null>(null)
  const [saved, setSaved] = useState<string>('')
  const [saving, setSaving] = useState(false)

  const serialize = (list: PlanDraft[]) => JSON.stringify(list.map(({ applications: _a, ...rest }) => rest))

  useEffect(() => {
    api.get<{ data: AdminSupportPlan[] }>('/admin/support/plans', { auth: true })
      .then((res) => {
        const d = res.data.map(toDraft)
        setDrafts(d)
        setSaved(serialize(d))
      })
      .catch((e) => toast.error(errMsg(e, 'Chargement des formules impossible.')))
  }, [toast])

  const dirty = useMemo(() => (drafts ? serialize(drafts) !== saved : false), [drafts, saved])
  const anyActive = drafts?.some((d) => d.is_active) ?? false

  const update = (id: number, patch: Partial<PlanDraft>) =>
    setDrafts((all) => all?.map((d) => (d.id === id ? { ...d, ...patch } : d)) ?? all)

  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!drafts) return
    setSaving(true)
    try {
      const res = await api.put<{ data: AdminSupportPlan[] }>('/admin/support/plans', {
        plans: drafts.map((d) => ({
          id: d.id,
          name: d.name,
          tagline: d.tagline || null,
          description: d.description || null,
          price_amount: d.price_amount,
          price_period: d.price_period,
          price_on_request: d.price_on_request,
          features: d.featuresText.split('\n').map((l) => l.trim()).filter(Boolean),
          is_highlighted: d.is_highlighted,
          is_active: d.is_active,
        })),
      }, { auth: true })
      const next = res.data.map(toDraft)
      setDrafts(next)
      setSaved(serialize(next))
      toast.success('Formules enregistrées.')
    } catch (err) {
      toast.error(errMsg(err, 'Enregistrement impossible.'))
    } finally {
      setSaving(false)
    }
  }

  if (!drafts) return <div className="h-96 animate-pulse rounded-2xl bg-stone-200/60 dark:bg-zinc-900" />

  return (
    <form onSubmit={save}>
      <div className={`mb-6 flex flex-wrap items-center gap-3 rounded-xl border px-4 py-3 text-sm ${
        anyActive
          ? 'border-emerald-200/70 bg-emerald-50/70 text-emerald-900 dark:border-emerald-400/20 dark:bg-emerald-500/[0.08] dark:text-emerald-200'
          : 'border-amber-200/70 bg-amber-50/70 text-amber-900 dark:border-amber-400/20 dark:bg-amber-500/[0.08] dark:text-amber-200'
      }`}>
        <span className="flex-1">
          {anyActive
            ? 'La page Accompagnement est en ligne et apparaît dans le menu du site.'
            : 'La page Accompagnement est cachée : rendez au moins une formule visible, puis enregistrez.'}
        </span>
        {anyActive && !dirty && (
          <a href="/accompagnement" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2">
            Voir la page <ArrowSquareOut size={12} />
          </a>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        {drafts.map((d) => (
          <section key={d.id} className={`flex flex-col gap-4 rounded-2xl border bg-white p-5 dark:bg-zinc-900 ${d.is_active ? 'border-stone-200 dark:border-stone-50/10' : 'border-dashed border-stone-300 dark:border-stone-50/15'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-zinc-500 dark:text-stone-400">{d.slug} · {d.applications} demande{d.applications === 1 ? '' : 's'}</span>
              <button
                type="button"
                onClick={() => update(d.id, { is_active: !d.is_active })}
                aria-pressed={d.is_active}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  d.is_active ? 'bg-emerald-600 text-stone-50' : 'border border-stone-300 text-zinc-600 dark:border-stone-50/15 dark:text-stone-400'
                }`}
              >
                {d.is_active ? <Eye size={13} /> : <EyeSlash size={13} />}
                {d.is_active ? 'Visible sur le site' : 'Cachée'}
              </button>
            </div>

            <FieldRow label="Nom">
              <TextInput value={d.name} onChange={(e) => update(d.id, { name: e.target.value })} maxLength={80} />
            </FieldRow>
            <FieldRow label="Accroche" hint="une phrase sous le nom">
              <TextInput value={d.tagline ?? ''} onChange={(e) => update(d.id, { tagline: e.target.value })} maxLength={160} placeholder="Pour démarrer un suivi sérieux" />
            </FieldRow>

            <div className="grid grid-cols-[1fr_auto] gap-3">
              <FieldRow label="Prix (€)">
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={d.price_amount ?? ''}
                  disabled={d.price_on_request}
                  onChange={(e) => update(d.id, { price_amount: e.target.value === '' ? null : Number(e.target.value) })}
                  className={`${INPUT_BASE} tabular-nums disabled:opacity-50`}
                />
              </FieldRow>
              <FieldRow label="Période">
                <select value={d.price_period} onChange={(e) => update(d.id, { price_period: e.target.value as SupportPeriod })} className={INPUT_BASE}>
                  {PERIODS.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
                </select>
              </FieldRow>
            </div>
            <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-stone-300">
              <input type="checkbox" checked={d.price_on_request} onChange={(e) => update(d.id, { price_on_request: e.target.checked })} className="h-4 w-4 accent-turf-700" />
              Afficher « Sur demande » au lieu du prix
            </label>

            <FieldRow label="Description" hint="facultatif">
              <TextArea rows={3} value={d.description ?? ''} onChange={(e) => update(d.id, { description: e.target.value })} maxLength={2000} />
            </FieldRow>
            <FieldRow label="Prestations" hint="une par ligne">
              <TextArea
                rows={7}
                value={d.featuresText}
                onChange={(e) => update(d.id, { featuresText: e.target.value })}
                placeholder={'Bilan vidéo chaque mois\nEntretien avec le joueur et sa famille\nConseils pour les détections'}
              />
            </FieldRow>

            <label className="mt-auto flex items-center gap-2 text-sm text-zinc-700 dark:text-stone-300">
              <input type="checkbox" checked={d.is_highlighted} onChange={(e) => update(d.id, { is_highlighted: e.target.checked })} className="h-4 w-4 accent-turf-700" />
              <Star size={14} weight={d.is_highlighted ? 'fill' : 'regular'} className="text-amber-500" />
              Mettre en avant (« Recommandée »)
            </label>
          </section>
        ))}
      </div>

      <StickySaveBar status={dirty ? <span className="text-sm text-amber-700 dark:text-amber-300">Modifications non enregistrées.</span> : null}>
        <button type="submit" disabled={!dirty || saving} className="btn btn-primary disabled:opacity-50">
          {saving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </StickySaveBar>
    </form>
  )
}

/* -------------------------------------------------------------------------- */

export default function AdminSupport() {
  const [tab, setTab] = useState<Tab>(() => (new URLSearchParams(window.location.search).get('onglet') === 'formules' ? 'plans' : 'requests'))

  const pick = (t: Tab) => {
    setTab(t)
    const url = new URL(window.location.href)
    if (t === 'plans') url.searchParams.set('onglet', 'formules')
    else url.searchParams.delete('onglet')
    window.history.replaceState(null, '', url.toString())
  }

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-6 lg:px-10 lg:py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50 lg:text-3xl">Accompagnement</h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-stone-400">Les demandes des jeunes joueurs et de leurs familles, et les formules affichées sur le site.</p>
        </div>
        <div className="flex gap-1 rounded-xl border border-stone-300 bg-white p-1 dark:border-stone-50/15 dark:bg-zinc-900">
          {([['requests', 'Demandes'], ['plans', 'Formules']] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => pick(key)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition-colors ${tab === key ? 'bg-zinc-950 text-stone-50 dark:bg-stone-50 dark:text-zinc-950' : 'text-zinc-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-50/5'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      {tab === 'requests' ? <Requests /> : <Plans />}
    </div>
  )
}
