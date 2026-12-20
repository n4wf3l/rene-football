import { Fragment, useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowClockwise,
  Copy,
  DownloadSimple,
  Key,
  LinkSimple,
  ListChecks,
  Plus,
  Trash,
  WhatsappLogo,
  X,
} from '@phosphor-icons/react'
import { api } from '../../api/client'
import { INPUT_BASE } from '../../components/FormFields'
import { useConfirm } from '../../components/ConfirmProvider'
import { useToast } from '../../components/ToastProvider'
import type { AdminQuestionnaire, QQuestion, QuestionnaireTemplate } from '../../types/questionnaire'

/**
 * Private questionnaires: create a link + code for someone (e.g. René for the
 * "accompagnement" wishes), send it, then read the answers as a ready-to-build
 * brief. The code is shown once; "Nouveau code" replaces a lost one.
 */

const fmt = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso)) : ''

function status(q: AdminQuestionnaire): { label: string; cls: string } {
  if (q.submitted_at) return { label: `Envoyé · ${fmt(q.submitted_at)}`, cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-300' }
  if (q.answered > 0) return { label: `En cours · ${q.answered} réponse${q.answered > 1 ? 's' : ''}`, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300' }
  if (q.opened_at) return { label: `Ouvert · ${fmt(q.opened_at)}`, cls: 'bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-300' }
  return { label: 'Pas encore ouvert', cls: 'bg-stone-200 text-zinc-700 dark:bg-stone-50/10 dark:text-stone-300' }
}

function message(q: AdminQuestionnaire, code: string): string {
  return `Bonjour ${q.recipient},\n\nVoici le questionnaire « ${q.title} ». Tu coches ce que tu veux, c'est enregistré au fur et à mesure, et à l'envoi on reçoit directement la liste à développer.\n\nLien : ${q.url}\nCode : ${code}`
}

export default function AdminQuestionnaires() {
  const toast = useToast()
  const confirm = useConfirm()
  const [rows, setRows] = useState<AdminQuestionnaire[] | null>(null)
  const [templates, setTemplates] = useState<QuestionnaireTemplate[]>([])
  const [template, setTemplate] = useState('')
  const [recipient, setRecipient] = useState('')
  const [creating, setCreating] = useState(false)
  const [fresh, setFresh] = useState<AdminQuestionnaire | null>(null)
  const [reading, setReading] = useState<AdminQuestionnaire | null>(null)
  const current = templates.find((t) => t.key === template) ?? null
  const questionCount = current?.sections.reduce((n, sec) => n + sec.questions.length, 0) ?? 0

  const load = useCallback(async () => {
    try {
      const res = await api.get<{ data: AdminQuestionnaire[]; templates: QuestionnaireTemplate[] }>('/admin/questionnaires', { auth: true })
      setRows(res.data)
      setTemplates(res.templates)
      setTemplate((cur) => cur || res.templates[0]?.key || '')
      setReading((cur) => (cur ? res.data.find((r) => r.id === cur.id) ?? null : null))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Chargement impossible.')
      setRows((cur) => cur ?? [])
    }
  }, [toast])

  useEffect(() => {
    void load()
    const onFocus = () => { void load() }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [load])

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${what} copié.`)
    } catch {
      toast.error('Copie impossible : sélectionnez le texte à la main.')
    }
  }

  const create = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!template || recipient.trim().length < 2) return
    setCreating(true)
    try {
      const res = await api.post<{ data: AdminQuestionnaire }>('/admin/questionnaires', { template, recipient: recipient.trim() }, { auth: true })
      setFresh(res.data)
      setRecipient('')
      toast.success('Lien créé.')
      void load()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Création impossible.')
    } finally {
      setCreating(false)
    }
  }

  const newCode = async (q: AdminQuestionnaire) => {
    const ok = await confirm({
      title: `Nouveau code pour ${q.recipient} ?`,
      body: 'L\u2019ancien code ne marchera plus. Le lien et les réponses ne changent pas.',
      confirmLabel: 'Créer un nouveau code',
    })
    if (!ok) return
    try {
      const res = await api.post<{ data: AdminQuestionnaire }>(`/admin/questionnaires/${q.id}/code`, {}, { auth: true })
      setFresh(res.data)
      toast.success('Nouveau code créé.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Impossible de changer le code.')
    }
  }

  const remove = async (q: AdminQuestionnaire) => {
    const ok = await confirm({
      title: `Supprimer le questionnaire de ${q.recipient} ?`,
      body: 'Le lien ne marchera plus et les réponses seront effacées. Cette action est définitive.',
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    try {
      await api.delete(`/admin/questionnaires/${q.id}`, { auth: true })
      setRows((cur) => cur?.filter((r) => r.id !== q.id) ?? null)
      if (reading?.id === q.id) setReading(null)
      if (fresh?.id === q.id) setFresh(null)
      toast.success('Questionnaire supprimé.')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Suppression impossible.')
    }
  }

  const download = (q: AdminQuestionnaire) => {
    if (!q.brief) return
    const url = URL.createObjectURL(new Blob([q.brief], { type: 'text/markdown;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `questionnaire-${q.template}-${q.recipient.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.md`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-6 lg:px-10 lg:py-8">
      <header className="mb-6">
        <h1 className="font-display text-2xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50 lg:text-3xl">Questionnaires</h1>
        <p className="mt-1 max-w-2xl text-sm text-zinc-600 dark:text-stone-400">
          Un lien privé et un code à envoyer : la personne coche ce qu’elle veut, et ses réponses arrivent ici sous forme de liste à développer.
        </p>
      </header>

      <form onSubmit={create} className="mb-6 grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 dark:border-stone-50/10 dark:bg-zinc-900/60 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
        <label className="block">
          <span className="text-xs font-medium text-zinc-600 dark:text-stone-400">Questionnaire</span>
          <select value={template} onChange={(e) => setTemplate(e.target.value)} className={`${INPUT_BASE} mt-1 py-2.5`}>
            {templates.map((t) => <option key={t.key} value={t.key}>{t.title}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="text-xs font-medium text-zinc-600 dark:text-stone-400">Pour qui</span>
          <input value={recipient} onChange={(e) => setRecipient(e.target.value)} maxLength={80} placeholder="ex. René" className={`${INPUT_BASE} mt-1 py-2.5`} />
        </label>
        <button type="submit" disabled={creating || recipient.trim().length < 2 || !template} className="btn btn-primary justify-center disabled:opacity-50">
          <Plus size={16} weight="bold" />
          {creating ? 'Création…' : 'Créer le lien'}
        </button>
      </form>

      {fresh?.code && (
        <SendPanel q={fresh} code={fresh.code} onCopy={copy} onClose={() => setFresh(null)} />
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
        <ul className="divide-y divide-stone-200 overflow-hidden rounded-2xl border border-stone-200 bg-white dark:divide-stone-50/10 dark:border-stone-50/10 dark:bg-zinc-900/60 self-start">
          {rows === null && <li className="p-6 text-sm text-zinc-500">Chargement…</li>}
          {rows?.length === 0 && (
            <li className="p-8 text-center text-sm text-zinc-500 dark:text-stone-400">
              Aucun lien envoyé pour l’instant.
              {current && <> Les {questionCount} questions de « {current.title} » sont prêtes, voir à droite.</>}
              <br />Tapez le prénom dans « Pour qui », créez le lien, puis envoyez-le avec son code.
            </li>
          )}
          {rows?.map((q) => {
            const s = status(q)
            const active = reading?.id === q.id
            return (
              <li key={q.id} className={`flex flex-wrap items-center gap-3 px-4 py-3.5 ${active ? 'bg-stone-50 dark:bg-stone-50/[0.04]' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-zinc-950 dark:text-stone-50">{q.recipient}</p>
                  <p className="truncate text-sm text-zinc-500 dark:text-stone-400">{q.title} · créé le {fmt(q.created_at)}</p>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${s.cls}`}>{s.label}</span>
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => setReading(active ? null : q)} disabled={!q.brief} className="btn btn-ghost px-3 py-1.5 text-sm disabled:opacity-40" title={q.brief ? 'Voir les réponses' : 'Pas encore de réponse'}>
                    <ListChecks size={16} /> Réponses
                  </button>
                  <IconButton label="Copier le lien" onClick={() => copy(q.url, 'Lien')}><LinkSimple size={16} /></IconButton>
                  <IconButton label="Nouveau code" onClick={() => newCode(q)}><Key size={16} /></IconButton>
                  <IconButton label="Supprimer" danger onClick={() => remove(q)}><Trash size={16} /></IconButton>
                </div>
              </li>
            )
          })}
        </ul>

        {reading?.brief && (
          <aside className="rounded-2xl border border-stone-200 bg-white dark:border-stone-50/10 dark:bg-zinc-900/60 xl:sticky xl:top-16 xl:max-h-[calc(100dvh-5rem)] xl:overflow-y-auto self-start">
            <div className="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-stone-50/10 dark:bg-zinc-900/95">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-zinc-950 dark:text-stone-50">Réponses de {reading.recipient}</p>
                <p className="text-xs text-zinc-500 dark:text-stone-400">
                  {reading.submitted_at ? `Envoyé le ${fmt(reading.submitted_at)}` : `Pas encore envoyé · dernière modification ${fmt(reading.updated_at)}`}
                </p>
              </div>
              <IconButton label="Actualiser" onClick={() => { void load() }}><ArrowClockwise size={16} /></IconButton>
              <button type="button" onClick={() => copy(reading.brief ?? '', 'Cahier des charges')} className="btn btn-ghost px-3 py-1.5 text-sm"><Copy size={16} /> Copier</button>
              <button type="button" onClick={() => download(reading)} className="btn btn-ghost px-3 py-1.5 text-sm"><DownloadSimple size={16} /> .md</button>
              <IconButton label="Fermer" onClick={() => setReading(null)}><X size={16} /></IconButton>
            </div>
            <Brief text={reading.brief} />
          </aside>
        )}

        {!reading?.brief && current && <Questions template={current} count={questionCount} />}
      </div>
    </div>
  )
}

interface SendPanelProps {
  q: AdminQuestionnaire
  code: string
  onCopy: (text: string, what: string) => void
  onClose: () => void
}

function SendPanel({ q, code, onCopy, onClose }: SendPanelProps) {
  const text = message(q, code)
  return (
    <section className="mb-6 rounded-2xl border border-turf-300 bg-turf-50 p-5 dark:border-turf-700/60 dark:bg-turf-950/40">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-lg font-semibold text-zinc-950 dark:text-stone-50">À envoyer à {q.recipient}</h2>
          <p className="mt-0.5 text-sm text-zinc-700 dark:text-stone-300">
            Le code ne sera plus affiché après. Envoyez-le maintenant, de préférence par un autre canal que le lien.
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Fermer" className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/70 dark:hover:bg-stone-50/10"><X size={16} /></button>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-stone-300 bg-white px-3 py-2 dark:border-stone-50/15 dark:bg-zinc-900">
          <LinkSimple size={16} className="shrink-0 text-zinc-400" />
          <span className="min-w-0 flex-1 truncate font-mono text-sm text-zinc-800 dark:text-stone-200">{q.url}</span>
          <button type="button" onClick={() => onCopy(q.url, 'Lien')} className="shrink-0 text-sm font-medium text-turf-800 hover:underline dark:text-turf-300">Copier</button>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-stone-300 bg-white px-3 py-2 dark:border-stone-50/15 dark:bg-zinc-900">
          <Key size={16} className="shrink-0 text-zinc-400" />
          <span className="font-mono text-lg font-semibold tracking-[0.3em] text-zinc-950 dark:text-stone-50">{code}</span>
          <button type="button" onClick={() => onCopy(code, 'Code')} className="text-sm font-medium text-turf-800 hover:underline dark:text-turf-300">Copier</button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={() => onCopy(text, 'Message')} className="btn btn-primary px-4 py-2 text-sm"><Copy size={16} /> Copier le message complet</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost px-4 py-2 text-sm">
          <WhatsappLogo size={16} /> Envoyer par WhatsApp
        </a>
      </div>
    </section>
  )
}

interface IconButtonProps {
  label: string
  danger?: boolean
  onClick: () => void
  children: ReactNode
}

function IconButton({ label, danger, onClick, children }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={`grid size-8 place-items-center rounded-lg transition-colors ${
        danger ? 'text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:text-stone-400 dark:hover:bg-red-500/10 dark:hover:text-red-400'
          : 'text-zinc-500 hover:bg-stone-100 hover:text-zinc-900 dark:text-stone-400 dark:hover:bg-stone-50/10 dark:hover:text-stone-100'}`}
    >
      {children}
    </button>
  )
}

interface QuestionsProps {
  template: QuestionnaireTemplate
  count: number
}

/** What the person will see: every section, question and choice of the template. */
function Questions({ template, count }: QuestionsProps) {
  return (
    <aside className="self-start rounded-2xl border border-stone-200 bg-white dark:border-stone-50/10 dark:bg-zinc-900/60 xl:sticky xl:top-16 xl:max-h-[calc(100dvh-5rem)] xl:overflow-y-auto">
      <div className="sticky top-0 z-10 border-b border-stone-200 bg-white/95 px-5 py-3 backdrop-blur dark:border-stone-50/10 dark:bg-zinc-900/95">
        <p className="font-medium text-zinc-950 dark:text-stone-50">Les questions envoyées</p>
        <p className="text-xs text-zinc-500 dark:text-stone-400">
          {template.title} · {template.sections.length} parties · {count} questions, tout se coche
        </p>
      </div>
      <div className="space-y-6 px-5 py-5 text-sm text-zinc-700 dark:text-stone-300">
        <p className="text-zinc-500 dark:text-stone-400">{template.intro}</p>
        {template.sections.map((sec, i) => (
          <section key={sec.id}>
            <h4 className="border-b border-stone-200 pb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-turf-800 dark:border-stone-50/10 dark:text-turf-300">
              <span className="mr-2 font-mono text-zinc-400">{String(i + 1).padStart(2, '0')}</span>{sec.title}
            </h4>
            <ol className="mt-3 space-y-4">
              {sec.questions.map((q) => <QuestionPreview key={q.id} q={q} />)}
            </ol>
          </section>
        ))}
      </div>
    </aside>
  )
}

const KIND: Record<QQuestion['type'], string> = {
  multi: 'plusieurs choix',
  single: 'un seul choix',
  matrix: 'grille à cocher',
  fields: 'à remplir',
  text: 'texte libre',
}

function QuestionPreview({ q }: { q: QQuestion }) {
  const chips = (labels: string[]) => (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {labels.map((l) => (
        <span key={l} className="rounded-md border border-stone-200 bg-stone-50 px-2 py-1 text-xs text-zinc-700 dark:border-stone-50/10 dark:bg-stone-50/[0.04] dark:text-stone-300">{l}</span>
      ))}
    </div>
  )
  return (
    <li>
      <p className="font-medium text-zinc-950 dark:text-stone-50">
        {q.label}
        <span className="ml-2 text-xs font-normal text-zinc-400">
          {KIND[q.type]}{q.type === 'multi' && q.max ? `, ${q.max} au plus` : ''}
        </span>
      </p>
      {q.help && <p className="mt-0.5 text-xs text-zinc-500 dark:text-stone-400">{q.help}</p>}
      {(q.type === 'multi' || q.type === 'single') && chips(q.options.map((o) => o.label))}
      {q.type === 'fields' && chips(q.fields.map((f) => f.label + (f.placeholder ? ` (${f.placeholder})` : '')))}
      {q.type === 'matrix' && (
        <>
          <p className="mt-1 text-xs text-zinc-500 dark:text-stone-400">Une case par formule : {q.columns.map((c) => c.label).join(' / ')}</p>
          {chips(q.rows.map((r) => r.label))}
        </>
      )}
    </li>
  )
}

/** Renders the brief's small Markdown subset (#, ##, **bold**, - lists). */
function Brief({ text }: { text: string }) {
  const bold = (line: string) =>
    line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith('**') && part.endsWith('**')
        ? <strong key={i} className="font-semibold text-zinc-950 dark:text-stone-50">{part.slice(2, -2)}</strong>
        : <Fragment key={i}>{part.replace(/^_(.*)_$/, '$1')}</Fragment>)

  const out: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (!list.length) return
    out.push(
      <ul key={`ul${out.length}`} className="mt-1.5 space-y-1">
        {list.map((l, i) => (
          <li key={i} className="flex gap-2"><span className="mt-[9px] size-1 shrink-0 rounded-full bg-turf-600 dark:bg-turf-400" /><span>{bold(l)}</span></li>
        ))}
      </ul>,
    )
    list = []
  }

  text.split('\n').forEach((line, i) => {
    if (line.startsWith('- ')) { list.push(line.slice(2)); return }
    flush()
    if (line.startsWith('# ')) out.push(<h3 key={i} className="font-display text-xl font-semibold text-zinc-950 dark:text-stone-50">{line.slice(2)}</h3>)
    else if (line.startsWith('## ')) out.push(<h4 key={i} className="mt-6 border-b border-stone-200 pb-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-turf-800 dark:border-stone-50/10 dark:text-turf-300">{line.slice(3)}</h4>)
    else if (line.trim()) out.push(<p key={i} className="mt-3">{bold(line)}</p>)
  })
  flush()

  return <div className="px-5 py-5 text-sm leading-relaxed text-zinc-700 dark:text-stone-300">{out}</div>
}
