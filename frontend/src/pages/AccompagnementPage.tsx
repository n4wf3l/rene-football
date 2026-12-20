import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import { ArrowLeft, ArrowRight, Check, CheckCircle, Warning } from '@phosphor-icons/react'
import { ApiError, api } from '../api/client'
import BrandLogo from '../components/BrandLogo'
import MeshGradient from '../components/MeshGradient'
import Seo from '../components/Seo'
import DateInput from '../components/ui/DateInput'
import { useToast } from '../components/ToastProvider'
import { useDarkHero } from '../hooks/useDarkHero'
import NotFoundPage from './NotFoundPage'
import type { GuardianRelation, PublicSupportPlan, SupportForm } from '../types/support'
import { intlLocale } from '../i18n/intlLocale'

type Errors = Partial<Record<keyof SupportForm, string>>
type Step = 1 | 2 | 3

const EMPTY_FORM: SupportForm = {
  plan: '',
  submitter_type: 'self',
  guardian_relation: '',
  player_first_name: '',
  player_last_name: '',
  date_of_birth: '',
  nationality: '',
  club: '',
  position: '',
  video_url: '',
  message: '',
  contact_name: '',
  email: '',
  phone: '',
  consent: false,
  guardian_consent: false,
  terms: false,
}

/** Which step shows each field (used to jump back to a server error). */
const FIELD_STEP: Record<keyof SupportForm, Step> = {
  plan: 1, submitter_type: 1, guardian_relation: 1,
  player_first_name: 2, player_last_name: 2, date_of_birth: 2, nationality: 2, club: 2, position: 2, video_url: 2, message: 2,
  contact_name: 3, email: 3, phone: 3, consent: 3, guardian_consent: 3, terms: 3,
}

const RELATIONS: GuardianRelation[] = ['parent', 'tutor', 'other']

const GRID_COLS: Record<number, string> = {
  1: 'lg:grid-cols-1 max-w-xl mx-auto',
  2: 'lg:grid-cols-2 max-w-4xl mx-auto',
  3: 'lg:grid-cols-3',
}

// 16px on phones: iOS zooms into any focused field under 16px.
const INPUT =
  'w-full rounded-xl border bg-white text-zinc-900 placeholder:text-zinc-400 dark:bg-zinc-900 dark:text-stone-100 dark:placeholder:text-stone-500 px-4 py-3 text-base sm:text-sm transition focus:outline-none focus:ring-2 focus:ring-turf-700/20 dark:focus:ring-turf-300/20'

function inputClass(invalid: boolean): string {
  return `${INPUT} ${invalid ? 'border-rose-400' : 'border-stone-300 focus:border-turf-700 dark:border-stone-50/15 dark:focus:border-turf-300'}`
}

function ageFrom(iso: string): number | null {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--
  return age
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const URL_RE = /^https?:\/\/\S+$/i

/* -------------------------------------------------------------------------- */

interface FieldProps {
  id: string
  label: string
  optional?: boolean
  hint?: string
  error?: string
  children: ReactNode
}

function Field({ id, label, optional, hint, error, children }: FieldProps) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-medium text-zinc-900 dark:text-stone-100">
        {label}
        {optional && <span className="ml-2 text-xs font-normal text-zinc-400 dark:text-stone-500">{t('support.form.optional')}</span>}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-zinc-500 dark:text-stone-400">{hint}</p>}
      {error && <p className="text-xs text-rose-700 dark:text-rose-400">{error}</p>}
    </div>
  )
}

interface ChoiceProps {
  active: boolean
  onClick: () => void
  children: ReactNode
}

function Choice({ active, onClick, children }: ChoiceProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm transition active:scale-[0.99] ${
        active
          ? 'border-turf-700 bg-turf-50 text-turf-950 dark:border-turf-300 dark:bg-turf-900/25 dark:text-stone-50'
          : 'border-stone-300 bg-white text-zinc-700 hover:border-zinc-400 dark:border-stone-50/15 dark:bg-zinc-900 dark:text-stone-300 dark:hover:border-stone-50/30'
      }`}
    >
      <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${active ? 'border-turf-700 bg-turf-700 dark:border-turf-300 dark:bg-turf-300' : 'border-stone-400 dark:border-stone-500'}`}>
        {active && <Check size={10} weight="bold" className="text-white dark:text-zinc-950" />}
      </span>
      <span className="min-w-0">{children}</span>
    </button>
  )
}

/* -------------------------------------------------------------------------- */
/*  Plans                                                                     */
/* -------------------------------------------------------------------------- */

function usePrice() {
  const { t, i18n } = useTranslation()
  return (plan: PublicSupportPlan): { amount: string; period: string } => {
    if (plan.price_on_request || plan.price_amount == null) return { amount: t('support.plans.onRequest'), period: '' }
    const amount = new Intl.NumberFormat(intlLocale(i18n.resolvedLanguage), {
      style: 'currency',
      currency: 'EUR',
      maximumFractionDigits: Number.isInteger(plan.price_amount) ? 0 : 2,
    }).format(plan.price_amount)
    return { amount, period: t(`support.period.${plan.price_period}`) }
  }
}

interface PlansProps {
  plans: PublicSupportPlan[]
  selected: string
  onChoose: (slug: string) => void
}

function Plans({ plans, selected, onChoose }: PlansProps) {
  const { t } = useTranslation()
  const price = usePrice()
  return (
    <div className={`grid grid-cols-1 overflow-hidden rounded-3xl border border-stone-200/80 bg-white shadow-diffusion dark:border-stone-50/10 dark:bg-zinc-900 ${GRID_COLS[Math.min(plans.length, 3)] ?? GRID_COLS[3]}`}>
      {plans.map((plan, i) => {
        const { amount, period } = price(plan)
        const dark = plan.is_highlighted
        const chosen = selected === plan.slug
        return (
          <section
            key={plan.slug}
            aria-labelledby={`plan-${plan.slug}`}
            className={`relative flex flex-col p-7 sm:p-9 ${i > 0 ? 'border-t border-stone-200/80 dark:border-stone-50/10 lg:border-l lg:border-t-0' : ''} ${
              dark ? 'bg-zinc-950 text-stone-100 dark:bg-turf-950/60 dark:shadow-[inset_0_0_0_1px_rgba(147,197,253,0.22)]' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id={`plan-${plan.slug}`} className={`font-display text-2xl font-semibold tracking-tight ${dark ? 'text-stone-50' : 'text-zinc-950 dark:text-stone-50'}`}>
                {plan.name}
              </h3>
              {dark && (
                <span className="rounded-full border border-turf-300/30 bg-turf-300/10 px-2.5 py-1 font-mono text-[0.6rem] uppercase tracking-[0.16em] text-turf-200">
                  {t('support.plans.recommended')}
                </span>
              )}
            </div>
            {plan.tagline && (
              <p className={`mt-2 text-sm leading-relaxed ${dark ? 'text-stone-400' : 'text-zinc-500 dark:text-stone-400'}`}>{plan.tagline}</p>
            )}

            <div className="mt-7 flex items-baseline gap-2">
              <span className={`${period ? 'font-mono text-3xl tabular-nums' : 'font-display text-2xl'} font-semibold tracking-tight ${dark ? 'text-stone-50' : 'text-zinc-950 dark:text-stone-50'}`}>{amount}</span>
              {period && <span className={`text-sm ${dark ? 'text-stone-400' : 'text-zinc-500 dark:text-stone-400'}`}>{period}</span>}
            </div>

            {plan.description && (
              <p className={`mt-5 text-sm leading-relaxed ${dark ? 'text-stone-300' : 'text-zinc-600 dark:text-stone-300'}`}>{plan.description}</p>
            )}

            {plan.features.length > 0 && (
              <ul className={`mt-6 flex flex-col gap-3 border-t pt-6 text-sm ${dark ? 'border-stone-50/10' : 'border-stone-200/80 dark:border-stone-50/10'}`}>
                {plan.features.map((f) => (
                  <li key={f} className="flex gap-3">
                    <Check size={16} weight="bold" className={`mt-0.5 shrink-0 ${dark ? 'text-turf-300' : 'text-turf-700 dark:text-turf-300'}`} />
                    <span className={dark ? 'text-stone-200' : 'text-zinc-700 dark:text-stone-300'}>{f}</span>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-auto pt-8">
              <button
                type="button"
                onClick={() => onChoose(plan.slug)}
                className={`w-full rounded-full px-5 py-3 text-sm font-semibold transition active:translate-y-[1px] ${
                  dark
                    ? 'bg-stone-50 text-zinc-950 hover:bg-white'
                    : 'bg-zinc-950 text-stone-50 hover:bg-zinc-800 dark:bg-stone-50 dark:text-zinc-950 dark:hover:bg-white'
                }`}
              >
                {chosen ? t('support.plans.chosen') : t('support.plans.choose', { name: plan.name })}
              </button>
            </div>
          </section>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Engagement & terms                                                        */
/* -------------------------------------------------------------------------- */

const LETTER_PARAGRAPHS = ['p1', 'p2', 'p3', 'p4'] as const
const TERM_ITEMS = ['1', '2', '3', '4', '5', '6'] as const

interface PlansAtGlanceProps {
  plans: PublicSupportPlan[]
  onChoose: (slug: string) => void
}

/** The formulas and their prices, beside the hero title. */
function PlansAtGlance({ plans, onChoose }: PlansAtGlanceProps) {
  const { t } = useTranslation()
  const price = usePrice()
  return (
    <div className="min-w-0 rounded-3xl border border-stone-50/10 bg-stone-50/[0.04] p-2 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur lg:col-span-5">
      <p className="px-4 pb-2 pt-3 font-mono text-[0.6rem] uppercase tracking-[0.18em] text-stone-400">{t('support.plans.eyebrow')}</p>
      <ul className="flex flex-col gap-1">
        {plans.map((plan) => {
          const { amount, period } = price(plan)
          return (
            <li key={plan.slug}>
              <button
                type="button"
                onClick={() => onChoose(plan.slug)}
                className={`group flex w-full items-center gap-4 rounded-2xl px-4 py-4 text-left transition hover:bg-stone-50/[0.07] active:translate-y-[1px] ${plan.is_highlighted ? 'bg-stone-50/[0.06] shadow-[inset_0_0_0_1px_rgba(147,197,253,0.25)]' : ''}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2 font-display text-lg font-semibold text-stone-50">
                    {plan.name}
                    {plan.is_highlighted && (
                      <span className="rounded-full bg-turf-300/15 px-2 py-0.5 font-mono text-[0.55rem] uppercase tracking-[0.14em] text-turf-200">{t('support.plans.recommended')}</span>
                    )}
                  </span>
                  {plan.tagline && <span className="mt-0.5 line-clamp-2 text-xs text-stone-400">{plan.tagline}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-mono text-xl font-semibold tabular-nums text-stone-50">{amount}</span>
                  {period && <span className="block text-xs text-stone-400">{period}</span>}
                </span>
                <ArrowRight size={14} weight="bold" className="shrink-0 text-stone-500 transition group-hover:translate-x-0.5 group-hover:text-stone-200" />
              </button>
            </li>
          )
        })}
      </ul>
      <p className="px-4 pb-3 pt-2 text-xs text-stone-400">{t('support.terms.short')}</p>
    </div>
  )
}

/** René's letter to the parents ("Renefootball – Propulseur de talents"), shown whole. */
function Engagement() {
  const { t } = useTranslation()
  return (
    <section aria-labelledby="lettre-title" className="relative z-10 -mt-14 pb-14 lg:-mt-20 lg:pb-20">
      <div className="container-page">
        <article className="grid gap-8 rounded-3xl border border-stone-200/80 bg-white p-7 shadow-diffusion dark:border-stone-50/10 dark:bg-zinc-900 sm:p-10 lg:grid-cols-12 lg:gap-12 lg:p-12">
          <header className="lg:col-span-4">
            <div className="flex items-center gap-3">
              <BrandLogo size={36} />
              <p className="font-mono text-[0.65rem] font-semibold uppercase tracking-[0.18em] text-turf-800 dark:text-turf-300">
                {t('support.engagement.eyebrow')}
              </p>
            </div>
            <h2 id="lettre-title" className="mt-6 font-display text-3xl font-semibold leading-tight tracking-tight text-zinc-950 dark:text-stone-50 lg:text-4xl">
              {t('support.engagement.title')}
            </h2>
            <p className="mt-6 hidden font-display text-base font-semibold text-zinc-950 dark:text-stone-50 lg:block">
              {t('support.engagement.signature')}
            </p>
          </header>
          <div className="lg:col-span-8">
            <div className="text-base leading-relaxed text-zinc-700 dark:text-stone-300 md:columns-2 md:gap-10">
              {LETTER_PARAGRAPHS.map((k) => <p key={k} className="mb-5 break-inside-avoid">{t(`support.engagement.${k}`)}</p>)}
            </div>
            <p className="mt-3 border-l-2 border-turf-700 pl-4 font-display text-xl font-semibold leading-snug text-zinc-950 dark:border-turf-300 dark:text-stone-50 lg:text-2xl">
              {t('support.engagement.p5')}
            </p>
            <p className="mt-6 font-display text-base font-semibold text-zinc-950 dark:text-stone-50 lg:hidden">
              {t('support.engagement.signature')}
            </p>
          </div>
        </article>
      </div>
    </section>
  )
}

/** Support terms, accepted with the sign-up. The French text prevails. */
function Terms() {
  const { t, i18n } = useTranslation()
  return (
    <section id="conditions" className="scroll-mt-24 border-t border-stone-200/70 bg-stone-50 py-16 dark:border-stone-50/10 dark:bg-zinc-950 lg:py-20">
      <div className="container-page grid gap-8 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <span className="eyebrow">{t('support.terms.eyebrow')}</span>
          <h2 className="mt-3 font-display text-2xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50 lg:text-3xl">{t('support.terms.title')}</h2>
          {i18n.resolvedLanguage !== 'fr' && (
            <p className="mt-4 max-w-[40ch] rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:bg-amber-400/10 dark:text-amber-200">
              {t('legal.authoritativeNotice')}
            </p>
          )}
        </div>
        <ol className="flex flex-col divide-y divide-stone-200/80 text-sm leading-relaxed text-zinc-700 dark:divide-stone-50/10 dark:text-stone-300 lg:col-span-8">
          {TERM_ITEMS.map((k, i) => (
            <li key={k} className="flex gap-4 py-3.5 first:pt-0">
              <span className="font-mono text-xs tabular-nums text-turf-700 dark:text-turf-300">{String(i + 1).padStart(2, '0')}</span>
              <span className="max-w-[70ch]">{t(`support.terms.items.${k}`)}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

/* -------------------------------------------------------------------------- */
/*  Page                                                                      */
/* -------------------------------------------------------------------------- */

export default function AccompagnementPage() {
  const { t, i18n } = useTranslation()
  const toast = useToast()
  useDarkHero()

  const [plans, setPlans] = useState<PublicSupportPlan[] | null>(null)
  const [form, setForm] = useState<SupportForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<Errors>({})
  const [step, setStep] = useState<Step>(1)
  const [sending, setSending] = useState(false)
  const [sentName, setSentName] = useState<string | null>(null)
  const formRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let cancelled = false
    api.get<{ data: PublicSupportPlan[] }>('/support/plans')
      .then((res) => { if (!cancelled) setPlans(res.data) })
      .catch(() => { if (!cancelled) setPlans([]) })
    return () => { cancelled = true }
  }, [])

  // One formula only: it is chosen already.
  useEffect(() => {
    if (plans?.length === 1) setForm((f) => (f.plan ? f : { ...f, plan: plans[0].slug }))
  }, [plans])

  const isGuardian = form.submitter_type === 'guardian'
  const age = useMemo(() => (form.date_of_birth ? ageFrom(form.date_of_birth) : null), [form.date_of_birth])

  const set = <K extends keyof SupportForm>(key: K, value: SupportForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e))
  }

  const scrollToForm = () => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  const choosePlan = (slug: string) => {
    set('plan', slug)
    setStep(1)
    scrollToForm()
  }

  const validate = (s: Step): Errors => {
    const e: Errors = {}
    const required = t('support.errors.required')
    if (s === 1) {
      if (!form.plan) e.plan = t('support.errors.plan')
      if (isGuardian && !form.guardian_relation) e.guardian_relation = required
    }
    if (s === 2) {
      if (form.player_first_name.trim().length < 2) e.player_first_name = required
      if (form.player_last_name.trim().length < 2) e.player_last_name = required
      if (!form.date_of_birth) e.date_of_birth = required
      else if (age == null || age < 3 || age > 40) e.date_of_birth = t('support.errors.dob')
      else if (age < 18 && !isGuardian) e.date_of_birth = t('support.errors.minor')
      if (form.video_url.trim() && !URL_RE.test(form.video_url.trim())) e.video_url = t('support.errors.url')
    }
    if (s === 3) {
      if (form.contact_name.trim().length < 2) e.contact_name = required
      if (!EMAIL_RE.test(form.email.trim())) e.email = t('support.errors.email')
      if (form.phone.trim().length < 6) e.phone = required
      if (!form.consent) e.consent = t('support.errors.consent')
      if (isGuardian && !form.guardian_consent) e.guardian_consent = t('support.errors.guardianConsent')
      if (!form.terms) e.terms = t('support.terms.error')
    }
    return e
  }

  // A new step starts at the top of the form when its top is off screen.
  const goTo = (s: Step) => {
    setStep(s)
    requestAnimationFrame(() => {
      const top = formRef.current?.getBoundingClientRect().top
      if (top != null && top < 0) scrollToForm()
    })
  }

  const next = () => {
    const e = validate(step)
    setErrors(e)
    if (Object.keys(e).length === 0 && step < 3) goTo((step + 1) as Step)
  }

  const switchToGuardian = () => {
    set('submitter_type', 'guardian')
    setErrors({})
    goTo(1)
  }

  const submit = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault()
    if (step < 3) { next(); return }
    const e = validate(3)
    setErrors(e)
    if (Object.keys(e).length) return

    setSending(true)
    try {
      await api.post('/support/applications', {
        ...form,
        guardian_relation: isGuardian ? form.guardian_relation : null,
        guardian_consent: isGuardian ? form.guardian_consent : undefined,
        locale: i18n.resolvedLanguage,
      })
      toast.success(t('support.toast.sent'))
      setSentName(form.player_first_name.trim())
      setForm(EMPTY_FORM)
      setStep(1)
      scrollToForm()
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const data = err.data as { errors?: Record<string, string[]> } | undefined
        const server: Errors = {}
        let first: Step = 3
        for (const [key, msgs] of Object.entries(data?.errors ?? {})) {
          if (key in FIELD_STEP) {
            const k = key as keyof SupportForm
            server[k] = msgs[0]
            first = Math.min(first, FIELD_STEP[k]) as Step
          }
        }
        setErrors(server)
        setStep(first)
        toast.error(t('support.errors.check'))
      } else if (err instanceof ApiError && err.status === 429) {
        toast.error(t('support.errors.throttled'))
      } else {
        toast.error(t('support.errors.submitFailed'))
      }
    } finally {
      setSending(false)
    }
  }

  if (plans && plans.length === 0) return <NotFoundPage />

  const stepLabels = [t('support.form.steps.plan'), t('support.form.steps.player'), t('support.form.steps.contact')]
  const chosenPlan = plans?.find((p) => p.slug === form.plan)

  return (
    <>
      <Seo title={t('support.seo.title')} description={t('support.seo.description')} path="/accompagnement" />

      {/* Hero */}
      <section className="relative overflow-hidden text-stone-100">
        <MeshGradient intensity="medium" />
        <div className="container-page grid items-center gap-10 pb-24 pt-12 lg:grid-cols-12 lg:gap-12 lg:pb-32 lg:pt-16">
          <div className="lg:col-span-7">
          <span className="font-mono text-[0.65rem] uppercase tracking-[0.18em] text-turf-300">{t('support.hero.eyebrow')}</span>
          <h1 className="mt-3 max-w-[22ch] font-display text-4xl font-semibold leading-[1.05] tracking-tightest text-stone-50 lg:text-6xl">
            {t('support.hero.title')}
          </h1>
          <p className="mt-6 max-w-[60ch] text-base leading-relaxed text-stone-400 lg:text-lg">{t('support.hero.paragraph')}</p>
          <button
            type="button"
            onClick={() => document.getElementById('formules')?.scrollIntoView({ behavior: 'smooth' })}
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-stone-50 px-5 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-white active:translate-y-[1px]"
          >
            {t('support.hero.cta')}
            <ArrowRight size={14} weight="bold" />
          </button>
          </div>
          {plans && plans.length > 0 && <PlansAtGlance plans={plans} onChoose={choosePlan} />}
        </div>
      </section>

      <Engagement />

      {/* Plans */}
      <section id="formules" className="scroll-mt-24 bg-stone-50 pb-16 pt-6 dark:bg-zinc-950 lg:pb-24 lg:pt-8">
        <div className="container-page">
          <div className="mb-10 max-w-2xl">
            <span className="eyebrow">{t('support.plans.eyebrow')}</span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50 lg:text-4xl">{t('support.plans.title')}</h2>
          </div>
          {plans ? (
            <Plans plans={plans} selected={form.plan} onChoose={choosePlan} />
          ) : (
            <div className="h-[420px] animate-pulse rounded-3xl bg-stone-200/60 dark:bg-zinc-900" />
          )}
          <p className="mt-5 max-w-[80ch] text-sm leading-relaxed text-zinc-500 dark:text-stone-400">
            {t('support.terms.plansNote')}{' '}
            <a href="#conditions" onClick={(e) => { e.preventDefault(); document.getElementById('conditions')?.scrollIntoView({ behavior: 'smooth' }) }} className="font-medium text-zinc-800 underline underline-offset-2 dark:text-stone-200">
              {t('support.terms.title')}
            </a>
          </p>

          {/* How it works */}
          <ol className="mt-16 grid gap-8 border-t border-stone-200/80 pt-10 dark:border-stone-50/10 md:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <li key={n} className="flex gap-4">
                <span className="font-mono text-sm tabular-nums text-turf-700 dark:text-turf-300">0{n}</span>
                <div>
                  <h3 className="font-medium text-zinc-950 dark:text-stone-50">{t(`support.steps.${n}.title`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-600 dark:text-stone-400">{t(`support.steps.${n}.body`)}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Terms />

      {/* Sign-up */}
      <section className="border-t border-stone-200/70 bg-white py-16 dark:border-stone-50/10 dark:bg-zinc-900/40 lg:py-24">
        <div ref={formRef} className="container-page grid scroll-mt-24 items-start gap-10 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-4">
            <span className="eyebrow">{t('support.form.eyebrow')}</span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-zinc-950 dark:text-stone-50">{t('support.form.title')}</h2>
            <p className="mt-4 max-w-[48ch] text-sm leading-relaxed text-zinc-600 dark:text-stone-400">{t('support.form.intro')}</p>
          </div>

          {sentName !== null ? (
            <div className="rounded-3xl border border-stone-200/80 bg-stone-50 p-8 dark:border-stone-50/10 dark:bg-zinc-900 lg:col-span-8 lg:p-10">
              <CheckCircle size={36} weight="duotone" className="text-turf-700 dark:text-turf-300" />
              <h3 className="mt-4 font-display text-2xl font-semibold text-zinc-950 dark:text-stone-50">{t('support.success.title')}</h3>
              <p className="mt-3 max-w-[56ch] text-sm leading-relaxed text-zinc-600 dark:text-stone-400">{t('support.success.body', { name: sentName })}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <button type="button" onClick={() => setSentName(null)} className="btn btn-outline">{t('support.success.again')}</button>
                <Link to="/" className="btn btn-primary">{t('support.success.home')}</Link>
              </div>
            </div>
          ) : (
            <form noValidate onSubmit={submit} className="rounded-3xl border border-stone-200/80 bg-stone-50 p-5 dark:border-stone-50/10 dark:bg-zinc-900 sm:p-8 lg:col-span-8 lg:p-10">
              {/* Progress */}
              <div>
                <div className="font-mono text-[0.65rem] uppercase tracking-[0.16em] text-zinc-500 dark:text-stone-400">
                  {t('support.form.stepOf', { current: step, total: 3 })} · {stepLabels[step - 1]}
                </div>
                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  {[1, 2, 3].map((n) => (
                    <span key={n} className={`h-1 rounded-full transition-colors ${n <= step ? 'bg-turf-700 dark:bg-turf-300' : 'bg-stone-200 dark:bg-stone-50/10'}`} />
                  ))}
                </div>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={step}
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="mt-8 flex flex-col gap-6"
                >
                  {step === 1 && (
                    <>
                      <fieldset className="flex flex-col gap-2">
                        <legend className="mb-2 text-sm font-medium text-zinc-900 dark:text-stone-100">{t('support.form.plan.label')}</legend>
                        <div className="grid gap-2 sm:grid-cols-3">
                          {(plans ?? []).map((p) => (
                            <Choice key={p.slug} active={form.plan === p.slug} onClick={() => set('plan', p.slug)}>
                              <span className="font-medium">{p.name}</span>
                            </Choice>
                          ))}
                        </div>
                        {errors.plan && <p className="text-xs text-rose-700 dark:text-rose-400">{errors.plan}</p>}
                      </fieldset>

                      <fieldset className="flex flex-col gap-2">
                        <legend className="mb-2 text-sm font-medium text-zinc-900 dark:text-stone-100">{t('support.form.who.label')}</legend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          <Choice active={!isGuardian} onClick={() => set('submitter_type', 'self')}>{t('support.form.who.self')}</Choice>
                          <Choice active={isGuardian} onClick={() => set('submitter_type', 'guardian')}>{t('support.form.who.guardian')}</Choice>
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-stone-400">{t('support.form.who.minorHint')}</p>
                        {errors.submitter_type && <p className="text-xs text-rose-700 dark:text-rose-400">{errors.submitter_type}</p>}
                      </fieldset>

                      {isGuardian && (
                        <fieldset className="flex flex-col gap-2">
                          <legend className="mb-2 text-sm font-medium text-zinc-900 dark:text-stone-100">{t('support.form.relation.label')}</legend>
                          <div className="grid gap-2 sm:grid-cols-3">
                            {RELATIONS.map((r) => (
                              <Choice key={r} active={form.guardian_relation === r} onClick={() => set('guardian_relation', r)}>
                                {t(`support.form.relation.${r}`)}
                              </Choice>
                            ))}
                          </div>
                          {errors.guardian_relation && <p className="text-xs text-rose-700 dark:text-rose-400">{errors.guardian_relation}</p>}
                        </fieldset>
                      )}
                    </>
                  )}

                  {step === 2 && (
                    <>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field id="sp-first" label={t('support.form.fields.firstName')} error={errors.player_first_name}>
                          <input id="sp-first" autoComplete={isGuardian ? 'off' : 'given-name'} value={form.player_first_name} onChange={(e) => set('player_first_name', e.target.value)} className={inputClass(!!errors.player_first_name)} />
                        </Field>
                        <Field id="sp-last" label={t('support.form.fields.lastName')} error={errors.player_last_name}>
                          <input id="sp-last" autoComplete={isGuardian ? 'off' : 'family-name'} value={form.player_last_name} onChange={(e) => set('player_last_name', e.target.value)} className={inputClass(!!errors.player_last_name)} />
                        </Field>
                      </div>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field id="sp-dob" label={t('support.form.fields.dob')} error={errors.date_of_birth === t('support.errors.minor') ? undefined : errors.date_of_birth}>
                          <DateInput id="sp-dob" value={form.date_of_birth} onChange={(v) => set('date_of_birth', v)} placeholder={t('support.form.datePlaceholder')} invalid={!!errors.date_of_birth} />
                        </Field>
                        <Field id="sp-nat" label={t('support.form.fields.nationality')} optional>
                          <input id="sp-nat" value={form.nationality} onChange={(e) => set('nationality', e.target.value)} className={inputClass(false)} />
                        </Field>
                      </div>
                      {errors.date_of_birth === t('support.errors.minor') && (
                        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-200/70 bg-amber-50/70 px-4 py-3 text-sm text-amber-900 dark:border-amber-400/20 dark:bg-amber-500/[0.08] dark:text-amber-200">
                          <Warning size={16} weight="bold" className="shrink-0" />
                          <span className="flex-1">{t('support.form.minorSwitch')}</span>
                          <button type="button" onClick={switchToGuardian} className="font-semibold underline underline-offset-2">{t('support.form.who.guardian')}</button>
                        </div>
                      )}
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field id="sp-club" label={t('support.form.fields.club')} optional>
                          <input id="sp-club" value={form.club} onChange={(e) => set('club', e.target.value)} className={inputClass(false)} />
                        </Field>
                        <Field id="sp-pos" label={t('support.form.fields.position')} optional>
                          <input id="sp-pos" value={form.position} onChange={(e) => set('position', e.target.value)} className={inputClass(false)} />
                        </Field>
                      </div>
                      <Field id="sp-video" label={t('support.form.fields.video')} optional hint={t('support.form.fields.videoHint')} error={errors.video_url}>
                        <input id="sp-video" type="url" inputMode="url" placeholder="https://" value={form.video_url} onChange={(e) => set('video_url', e.target.value)} className={inputClass(!!errors.video_url)} />
                      </Field>
                      <Field id="sp-msg" label={t('support.form.fields.message')} optional error={errors.message}>
                        <textarea id="sp-msg" rows={4} value={form.message} onChange={(e) => set('message', e.target.value)} className={inputClass(!!errors.message)} />
                      </Field>
                    </>
                  )}

                  {step === 3 && (
                    <>
                      <Field id="sp-contact" label={isGuardian ? t('support.form.fields.contactNameGuardian') : t('support.form.fields.contactName')} error={errors.contact_name}>
                        <input id="sp-contact" autoComplete="name" value={form.contact_name} onChange={(e) => set('contact_name', e.target.value)} className={inputClass(!!errors.contact_name)} />
                      </Field>
                      <div className="grid gap-5 sm:grid-cols-2">
                        <Field id="sp-email" label={t('support.form.fields.email')} error={errors.email}>
                          <input id="sp-email" type="email" autoComplete="email" value={form.email} onChange={(e) => set('email', e.target.value)} className={inputClass(!!errors.email)} />
                        </Field>
                        <Field id="sp-phone" label={t('support.form.fields.phone')} error={errors.phone}>
                          <input id="sp-phone" type="tel" autoComplete="tel" value={form.phone} onChange={(e) => set('phone', e.target.value)} className={inputClass(!!errors.phone)} />
                        </Field>
                      </div>

                      {chosenPlan && (
                        <div className="rounded-xl border border-stone-200/80 bg-white px-4 py-3 text-sm text-zinc-600 dark:border-stone-50/10 dark:bg-zinc-950 dark:text-stone-400">
                          {t('support.form.summary', { plan: chosenPlan.name, player: `${form.player_first_name} ${form.player_last_name}`.trim() })}
                        </div>
                      )}

                      <div className="flex flex-col gap-3">
                        <label className="flex items-start gap-3 text-sm text-zinc-700 dark:text-stone-300">
                          <input type="checkbox" checked={form.consent} onChange={(e) => set('consent', e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-turf-700" />
                          <span>
                            {t('support.form.consent')}{' '}
                            <Link to="/confidentialite" className="underline underline-offset-2">{t('support.form.consentLink')}</Link>.
                          </span>
                        </label>
                        {errors.consent && <p className="text-xs text-rose-700 dark:text-rose-400">{errors.consent}</p>}
                        <label className="flex items-start gap-3 text-sm text-zinc-700 dark:text-stone-300">
                          <input type="checkbox" checked={form.terms} onChange={(e) => set('terms', e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-turf-700" />
                          <span>
                            {t('support.terms.checkbox')}{' '}
                            <a href="#conditions" onClick={(e) => { e.preventDefault(); document.getElementById('conditions')?.scrollIntoView({ behavior: 'smooth' }) }} className="underline underline-offset-2">
                              {t('support.terms.checkboxLink')}
                            </a>.
                          </span>
                        </label>
                        {errors.terms && <p className="text-xs text-rose-700 dark:text-rose-400">{errors.terms}</p>}
                        {isGuardian && (
                          <>
                            <label className="flex items-start gap-3 text-sm text-zinc-700 dark:text-stone-300">
                              <input type="checkbox" checked={form.guardian_consent} onChange={(e) => set('guardian_consent', e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-turf-700" />
                              <span>{t('support.form.guardianConsent')}</span>
                            </label>
                            {errors.guardian_consent && <p className="text-xs text-rose-700 dark:text-rose-400">{errors.guardian_consent}</p>}
                          </>
                        )}
                      </div>
                    </>
                  )}
                </motion.div>
              </AnimatePresence>

              <div className="mt-10 flex items-center justify-between gap-3 border-t border-stone-200/80 pt-6 dark:border-stone-50/10">
                {step > 1 ? (
                  <button type="button" onClick={() => { setErrors({}); goTo((step - 1) as Step) }} className="inline-flex items-center gap-2 text-sm font-medium text-zinc-600 hover:text-zinc-950 dark:text-stone-400 dark:hover:text-stone-50">
                    <ArrowLeft size={14} weight="bold" />
                    {t('support.form.back')}
                  </button>
                ) : <span />}
                <button type="submit" disabled={sending} className="btn btn-primary inline-flex items-center gap-2 disabled:opacity-60">
                  {step < 3 ? t('support.form.next') : sending ? t('support.form.sending') : t('support.form.submit')}
                  {step < 3 && <ArrowRight size={14} weight="bold" />}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>
    </>
  )
}
