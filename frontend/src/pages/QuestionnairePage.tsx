import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import { Check, CheckCircle, LockKey, PaperPlaneTilt, Question } from '@phosphor-icons/react'
import { api, ApiError } from '../api/client'
import BrandLogo from '../components/BrandLogo'
import RFLoader from '../components/RFLoader'
import { useToast } from '../components/ToastProvider'
import type {
  QAnswer,
  QAnswers,
  QQuestion,
  QSection,
  QuestionnaireMeta,
  QuestionnaireOpen,
} from '../types/questionnaire'
import { intlLocale } from '../i18n/intlLocale'

/**
 * Private questionnaire (/q/:token), sent with a code. The person ticks what
 * they want; answers are saved as they go, and sending turns them into a
 * brief in the back-office. The questions are the agency's own content
 * (French); the page around them is translated.
 */

type SaveState = 'idle' | 'saving' | 'saved' | 'error'

const codeKey = (token: string) => `rene_q_${token}`

function isAnswered(a: QAnswer | undefined): boolean {
  if (a == null) return false
  if (typeof a === 'string') return a.trim() !== ''
  if (Array.isArray(a)) return a.length > 0
  return Object.values(a).some((v) => (Array.isArray(v) ? v.length > 0 : String(v).trim() !== ''))
}

export default function QuestionnairePage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  const { token = '' } = useParams<{ token: string }>()

  const [meta, setMeta] = useState<QuestionnaireMeta | null>(null)
  const [failure, setFailure] = useState<'gone' | 'error' | null>(null)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string | null>(null)
  const [opening, setOpening] = useState(false)
  const [data, setData] = useState<QuestionnaireOpen | null>(null)
  const [answers, setAnswers] = useState<QAnswers>({})
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [submittedAt, setSubmittedAt] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const [justSent, setJustSent] = useState(false)

  const codeRef = useRef('')
  const answersRef = useRef<QAnswers>({})
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    document.title = `${t('questionnaire.seoTitle')} · Rene Football`
    // Private page: keep it out of search engines.
    const robots = document.createElement('meta')
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    document.head.appendChild(robots)
    return () => { robots.remove() }
  }, [t])

  const open = useCallback(async (value: string, silent = false) => {
    setOpening(true)
    setCodeError(null)
    try {
      const res = await api.post<{ data: QuestionnaireOpen }>(`/questionnaires/${token}/open`, { code: value })
      codeRef.current = value
      try { sessionStorage.setItem(codeKey(token), value) } catch { /* private mode */ }
      const initial = Array.isArray(res.data.answers) ? {} : res.data.answers
      answersRef.current = initial
      setAnswers(initial)
      setSubmittedAt(res.data.submitted_at)
      setData(res.data)
    } catch (err) {
      try { sessionStorage.removeItem(codeKey(token)) } catch { /* private mode */ }
      if (silent) return
      if (err instanceof ApiError && err.status === 429) setCodeError(t('questionnaire.code.tooMany'))
      else if (err instanceof ApiError && err.status === 422) setCodeError(t('questionnaire.code.wrong'))
      else setCodeError(t('questionnaire.error'))
    } finally {
      setOpening(false)
    }
  }, [token, t])

  useEffect(() => {
    api.get<{ data: QuestionnaireMeta }>(`/questionnaires/${token}`)
      .then((res) => {
        setMeta(res.data)
        let saved: string | null = null
        try { saved = sessionStorage.getItem(codeKey(token)) } catch { /* private mode */ }
        if (saved) void open(saved, true)
      })
      .catch((err: unknown) => setFailure(err instanceof ApiError && err.status === 404 ? 'gone' : 'error'))
  }, [token, open])

  const save = useCallback(async (submit: boolean) => {
    if (timer.current) { clearTimeout(timer.current); timer.current = null }
    dirty.current = false
    setSaveState('saving')
    try {
      const res = await api.post<{ data: { submitted_at: string | null } }>(
        `/questionnaires/${token}/answers`,
        { code: codeRef.current, answers: answersRef.current, submit },
      )
      setSubmittedAt(res.data.submitted_at)
      setSaveState('saved')
      return true
    } catch {
      dirty.current = true
      setSaveState('error')
      if (!submit) toast.error(t('questionnaire.toast.saveFailed'))
      return false
    }
  }, [token, toast, t])

  const update = useCallback((id: string, value: QAnswer | undefined) => {
    setAnswers((prev) => {
      const next = { ...prev }
      if (value === undefined || !isAnswered(value)) delete next[id]
      else next[id] = value
      answersRef.current = next
      return next
    })
    dirty.current = true
    setSaveState('idle')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => { void save(false) }, 1000)
  }, [save])

  // Last changes are not lost when the tab closes.
  useEffect(() => {
    const flush = () => {
      if (!dirty.current || !codeRef.current) return
      const body = JSON.stringify({ code: codeRef.current, answers: answersRef.current })
      navigator.sendBeacon?.(`/api/questionnaires/${token}/answers`, new Blob([body], { type: 'application/json' }))
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [token])

  const send = async () => {
    setSending(true)
    const ok = await save(true)
    setSending(false)
    if (ok) {
      toast.success(t('questionnaire.toast.sent'))
      setJustSent(true)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } else {
      toast.error(t('questionnaire.toast.sendFailed'))
    }
  }

  const questions = useMemo(() => data?.sections.flatMap((s) => s.questions) ?? [], [data])
  const done = questions.filter((q) => isAnswered(answers[q.id])).length

  if (failure) {
    return (
      <Shell>
        <div className="max-w-md mx-auto text-center py-24 space-y-4">
          <Question size={44} className="mx-auto text-zinc-400 dark:text-stone-600" />
          <h1 className="font-display text-2xl font-semibold tracking-tight">
            {failure === 'gone' ? t('questionnaire.gone.title') : t('questionnaire.error')}
          </h1>
          {failure === 'gone' && <p className="text-zinc-600 dark:text-stone-400">{t('questionnaire.gone.hint')}</p>}
          <Link to="/" className="btn btn-ghost">{t('questionnaire.backToSite')}</Link>
        </div>
      </Shell>
    )
  }

  if (!meta) {
    return <div className="min-h-[100dvh] grid place-items-center bg-stone-50 dark:bg-zinc-950"><RFLoader /></div>
  }

  if (!data) {
    return (
      <Shell>
        <motion.form
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 22 }}
          onSubmit={(e) => { e.preventDefault(); if (code.trim()) void open(code.trim()) }}
          className="max-w-md mx-auto py-16 md:py-24"
        >
          <span className="grid place-items-center size-12 rounded-2xl bg-zinc-950 text-stone-50 dark:bg-stone-100 dark:text-zinc-950">
            <LockKey size={22} weight="bold" />
          </span>
          <p className="eyebrow mt-8">{t('questionnaire.code.eyebrow')}</p>
          <h1 className="mt-3 font-display text-3xl md:text-4xl font-semibold tracking-tight leading-tight">{meta.title}</h1>
          <p className="mt-3 text-zinc-600 dark:text-stone-400">{t('questionnaire.code.for', { name: meta.recipient })}</p>

          <label htmlFor="q-code" className="mt-10 block text-sm font-medium">{t('questionnaire.code.label')}</label>
          <input
            id="q-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={12}
            autoFocus
            aria-invalid={codeError ? true : undefined}
            aria-describedby="q-code-help"
            className={`mt-2 w-full rounded-xl border bg-white dark:bg-zinc-900 px-4 py-3.5 font-mono text-2xl tracking-[0.4em] uppercase outline-none transition-colors focus:border-turf-600 dark:focus:border-turf-400 ${
              codeError ? 'border-red-500' : 'border-zinc-300 dark:border-zinc-700'}`}
          />
          <p id="q-code-help" className={`mt-2 text-sm ${codeError ? 'text-red-600 dark:text-red-400' : 'text-zinc-500 dark:text-stone-500'}`}>
            {codeError ?? t('questionnaire.code.hint')}
          </p>
          <button type="submit" disabled={opening || !code.trim()} className="btn btn-primary mt-6 w-full justify-center disabled:opacity-50">
            {opening ? t('questionnaire.code.opening') : t('questionnaire.code.submit')}
          </button>
        </motion.form>
      </Shell>
    )
  }

  const sentDate = submittedAt
    ? new Intl.DateTimeFormat(intlLocale(i18n.resolvedLanguage), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }).format(new Date(submittedAt))
    : null

  if (justSent) {
    return (
      <Shell>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="max-w-lg mx-auto text-center py-20 md:py-28"
        >
          <CheckCircle size={56} weight="fill" className="mx-auto text-turf-600 dark:text-turf-400" />
          <h1 className="mt-6 font-display text-3xl md:text-4xl font-semibold tracking-tight">{t('questionnaire.sent.title')}</h1>
          <p className="mt-4 text-zinc-600 dark:text-stone-400 leading-relaxed">{t('questionnaire.sent.body')}</p>
          <p className="mt-2 font-mono text-sm text-zinc-500 dark:text-stone-500">{t('questionnaire.progress', { done, total: questions.length })}</p>
          <button type="button" onClick={() => setJustSent(false)} className="btn btn-ghost mt-8">{t('questionnaire.sent.edit')}</button>
        </motion.div>
      </Shell>
    )
  }

  return (
    <Shell>
      <div className="grid gap-10 lg:grid-cols-[220px_minmax(0,1fr)] pt-10 md:pt-14 pb-40">
        <nav aria-label={t('questionnaire.sections')} className="hidden lg:block">
          <ol className="sticky top-24 space-y-1">
            {data.sections.map((s, i) => {
              const answered = s.questions.filter((q) => isAnswered(answers[q.id])).length
              return (
                <li key={s.id}>
                  <a href={`#${s.id}`} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-stone-400 dark:hover:bg-zinc-900 dark:hover:text-stone-100 transition-colors">
                    <span className={`grid place-items-center size-5 shrink-0 rounded-full font-mono text-[10px] ${
                      answered > 0 ? 'bg-turf-700 text-white dark:bg-turf-500' : 'border border-zinc-300 text-zinc-500 dark:border-zinc-700'}`}>
                      {answered > 0 ? <Check size={11} weight="bold" /> : i + 1}
                    </span>
                    <span className="truncate">{s.title}</span>
                  </a>
                </li>
              )
            })}
          </ol>
        </nav>

        <div className="min-w-0 max-w-3xl">
          <p className="eyebrow">{t('questionnaire.code.for', { name: data.recipient })}</p>
          <h1 className="mt-3 font-display text-3xl md:text-5xl font-semibold tracking-tight leading-[1.05]">{data.title}</h1>
          <p className="mt-5 text-zinc-600 dark:text-stone-400 leading-relaxed max-w-[65ch]">{data.intro}</p>
          {sentDate && (
            <p className="mt-6 rounded-xl border border-turf-200 bg-turf-50 px-4 py-3 text-sm text-turf-900 dark:border-turf-800/60 dark:bg-turf-950/40 dark:text-turf-100">
              {t('questionnaire.sentBanner', { date: sentDate })}
            </p>
          )}

          <div className="mt-12 space-y-16">
            {data.sections.map((s, i) => (
              <SectionBlock key={s.id} section={s} index={i} answers={answers} onChange={update} />
            ))}
          </div>
        </div>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200/80 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
        <div className="container-page flex items-center gap-4 py-3">
          <div className="min-w-0 flex-1">
            <p className="font-mono text-xs text-zinc-500 dark:text-stone-500">{t('questionnaire.progress', { done, total: questions.length })}</p>
            <p aria-live="polite" className={`text-sm truncate ${saveState === 'error' ? 'text-red-600 dark:text-red-400' : 'text-zinc-700 dark:text-stone-300'}`}>
              {saveState === 'saving' ? t('questionnaire.saving')
                : saveState === 'error' ? t('questionnaire.saveFailed')
                : saveState === 'saved' ? t('questionnaire.saved')
                : t('questionnaire.autosave')}
            </p>
          </div>
          <button type="button" onClick={send} disabled={sending} className="btn btn-primary shrink-0 disabled:opacity-60">
            <PaperPlaneTilt size={16} weight="bold" />
            {sending ? t('questionnaire.sending') : submittedAt ? t('questionnaire.sendAgain') : t('questionnaire.send')}
          </button>
        </div>
      </div>
    </Shell>
  )
}

interface ShellProps {
  children: React.ReactNode
}

function Shell({ children }: ShellProps) {
  return (
    <div className="min-h-[100dvh] bg-stone-50 text-zinc-950 dark:bg-zinc-950 dark:text-stone-100">
      <header className="border-b border-zinc-200/70 dark:border-zinc-800/80">
        <div className="container-page flex items-center gap-3 py-4">
          <BrandLogo size={30} />
          <span className="font-display font-semibold tracking-tight">Rene Football</span>
        </div>
      </header>
      <main className="container-page">{children}</main>
    </div>
  )
}

interface SectionBlockProps {
  section: QSection
  index: number
  answers: QAnswers
  onChange: (id: string, value: QAnswer | undefined) => void
}

function SectionBlock({ section, index, answers, onChange }: SectionBlockProps) {
  return (
    <section id={section.id} className="scroll-mt-24">
      <div className="flex items-baseline gap-3 border-b border-zinc-200 pb-3 dark:border-zinc-800">
        <span className="font-mono text-sm text-turf-700 dark:text-turf-400">{String(index + 1).padStart(2, '0')}</span>
        <h2 className="font-display text-xl md:text-2xl font-semibold tracking-tight">{section.title}</h2>
      </div>
      <div className="mt-8 space-y-10">
        {section.questions.map((q) => (
          <QuestionBlock key={q.id} question={q} value={answers[q.id]} onChange={(v) => onChange(q.id, v)} />
        ))}
      </div>
    </section>
  )
}

interface QuestionBlockProps {
  question: QQuestion
  value: QAnswer | undefined
  onChange: (value: QAnswer | undefined) => void
}

function QuestionBlock({ question: q, value, onChange }: QuestionBlockProps) {
  const { t } = useTranslation()
  const inputCls = 'w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-[15px] outline-none transition-colors focus:border-turf-600 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-turf-400'

  return (
    <fieldset className="min-w-0">
      <legend className="font-medium text-[17px] leading-snug">{q.label}</legend>
      {q.help && <p className="mt-1 text-sm text-zinc-500 dark:text-stone-500">{q.help}</p>}

      <div className="mt-4">
        {q.type === 'multi' && (() => {
          const picked = Array.isArray(value) ? value : []
          const full = q.max != null && picked.length >= q.max
          return (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {q.options.map((o) => {
                  const on = picked.includes(o.id)
                  return (
                    <Choice
                      key={o.id}
                      kind="checkbox"
                      on={on}
                      disabled={!on && full}
                      label={o.label}
                      onClick={() => onChange(on ? picked.filter((x) => x !== o.id) : [...picked, o.id])}
                    />
                  )
                })}
              </div>
              {q.max != null && (
                <p className={`mt-2 text-xs font-mono ${full ? 'text-turf-700 dark:text-turf-400' : 'text-zinc-500 dark:text-stone-500'}`}>
                  {t('questionnaire.maxChoices', { count: picked.length, max: q.max })}
                </p>
              )}
            </>
          )
        })()}

        {q.type === 'single' && (
          <div role="radiogroup" aria-label={q.label} className="grid gap-2">
            {q.options.map((o) => {
              const on = value === o.id
              return <Choice key={o.id} kind="radio" on={on} label={o.label} onClick={() => onChange(on ? undefined : o.id)} />
            })}
          </div>
        )}

        {q.type === 'matrix' && (() => {
          const grid = value && !Array.isArray(value) && typeof value === 'object' ? (value as Record<string, string[]>) : {}
          // Narrow check columns on phones so the labels keep room.
          const cols = `minmax(0,1fr) repeat(${q.columns.length}, var(--qcol))`
          const toggle = (row: string, col: string) => {
            const cur = grid[row] ?? []
            const nextRow = cur.includes(col) ? cur.filter((c) => c !== col) : [...cur, col]
            const next = { ...grid, [row]: nextRow }
            if (nextRow.length === 0) delete next[row]
            onChange(next)
          }
          return (
            <div role="table" aria-label={q.label} className="[--qcol:3.25rem] sm:[--qcol:5.5rem] rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/60">
              <div role="row" className="sticky top-0 z-10 grid items-end gap-1 rounded-t-2xl border-b border-zinc-200 bg-white/95 px-3 py-3 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95" style={{ gridTemplateColumns: cols }}>
                <span role="columnheader" />
                {q.columns.map((c) => (
                  <span key={c.id} role="columnheader" className="text-center text-[11px] font-semibold text-zinc-600 dark:text-stone-300 sm:text-xs sm:uppercase sm:tracking-wide">{c.label}</span>
                ))}
              </div>
              {q.rows.map((r) => (
                <div key={r.id} role="row" className="grid items-center gap-1 border-b border-zinc-100 px-3 py-2 last:border-b-0 dark:border-zinc-800/70" style={{ gridTemplateColumns: cols }}>
                  <span role="rowheader" className="pr-2 text-[14px] leading-snug text-zinc-800 dark:text-stone-200">{r.label}</span>
                  {q.columns.map((c) => {
                    const on = (grid[r.id] ?? []).includes(c.id)
                    return (
                      <span key={c.id} role="cell" className="grid place-items-center">
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          aria-label={`${r.label} : ${c.label}`}
                          onClick={() => toggle(r.id, c.id)}
                          className={`grid place-items-center size-9 rounded-lg border transition-all active:scale-95 ${
                            on ? 'border-turf-700 bg-turf-700 text-white dark:border-turf-500 dark:bg-turf-500'
                              : 'border-zinc-300 hover:border-zinc-500 dark:border-zinc-700 dark:hover:border-zinc-500'}`}
                        >
                          {on && <Check size={16} weight="bold" />}
                        </button>
                      </span>
                    )
                  })}
                </div>
              ))}
            </div>
          )
        })()}

        {q.type === 'fields' && (() => {
          const vals = value && !Array.isArray(value) && typeof value === 'object' ? (value as Record<string, string>) : {}
          return (
            <div className="grid gap-3 sm:grid-cols-3">
              {q.fields.map((f) => (
                <label key={f.id} className="block">
                  <span className="text-sm text-zinc-600 dark:text-stone-400">{f.label}</span>
                  <input
                    value={vals[f.id] ?? ''}
                    maxLength={200}
                    placeholder={f.placeholder}
                    onChange={(e) => onChange({ ...vals, [f.id]: e.target.value })}
                    className={`mt-1.5 ${inputCls}`}
                  />
                </label>
              ))}
            </div>
          )
        })()}

        {q.type === 'text' && (q.long ? (
          <textarea
            value={typeof value === 'string' ? value : ''}
            maxLength={5000}
            rows={5}
            placeholder={q.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={inputCls}
          />
        ) : (
          <input
            value={typeof value === 'string' ? value : ''}
            maxLength={300}
            placeholder={q.placeholder}
            onChange={(e) => onChange(e.target.value)}
            className={`${inputCls} sm:max-w-md`}
          />
        ))}
      </div>
    </fieldset>
  )
}

interface ChoiceProps {
  kind: 'checkbox' | 'radio'
  on: boolean
  label: string
  disabled?: boolean
  onClick: () => void
}

function Choice({ kind, on, label, disabled, onClick }: ChoiceProps) {
  return (
    <button
      type="button"
      role={kind}
      aria-checked={on}
      disabled={disabled}
      onClick={onClick}
      className={`flex items-start gap-3 rounded-xl border px-3.5 py-3 text-left text-[15px] leading-snug transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40 ${
        on ? 'border-turf-700 bg-turf-50 text-zinc-950 dark:border-turf-500 dark:bg-turf-950/50 dark:text-stone-50'
          : 'border-zinc-200 bg-white hover:border-zinc-400 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-600'}`}
    >
      <span className={`mt-0.5 grid place-items-center size-[18px] shrink-0 border transition-colors ${kind === 'radio' ? 'rounded-full' : 'rounded-[5px]'} ${
        on ? 'border-turf-700 bg-turf-700 text-white dark:border-turf-500 dark:bg-turf-500' : 'border-zinc-400 dark:border-zinc-600'}`}>
        {on && (kind === 'radio' ? <span className="size-1.5 rounded-full bg-white" /> : <Check size={12} weight="bold" />)}
      </span>
      <span>{label}</span>
    </button>
  )
}
