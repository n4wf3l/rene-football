import { useState } from 'react'
import type { FormEvent } from 'react'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Eye, EyeSlash, Key, SignOut } from '@phosphor-icons/react'
import { api, ApiError } from '../../api/client'
import { useAuth } from '../../auth/AuthContext'
import { useToast } from '../../components/ToastProvider'
import AuthLayout, { AUTH_BUTTON, AUTH_ERROR, AUTH_INPUT, AUTH_LABEL, AuthSpinner } from '../../components/admin/login/AuthLayout'

/**
 * Shown instead of the back-office to a member signed in with a temporary
 * password (given by the superadmin): they choose their own before going
 * further. The server refuses every other admin request until then.
 * Same rules as everywhere else: 10+ characters, a letter and a digit.
 */

type Field = 'current_password' | 'password'
type FieldErrors = Partial<Record<Field, string>>

const RULES = [
  { label: '10 caractères minimum', test: (v: string) => v.length >= 10 },
  { label: 'Au moins une lettre', test: (v: string) => /\p{L}/u.test(v) },
  { label: 'Au moins un chiffre', test: (v: string) => /\d/.test(v) },
]

export default function AdminChangePassword() {
  const { user, refresh, logout } = useAuth()
  const toast = useToast()

  const [current, setCurrent] = useState('')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [show, setShow] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})

  const rulesOk = RULES.every((r) => r.test(password))
  const matches = confirmation.length > 0 && confirmation === password
  const sameAsCurrent = password.length > 0 && password === current

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrors({})
    setSubmitting(true)
    try {
      await api.post('/admin/password', {
        current_password: current,
        password,
        password_confirmation: confirmation,
      }, { auth: true })
      toast.success('Mot de passe enregistré. Bienvenue !')
      await refresh()
    } catch (err) {
      const data = err instanceof ApiError
        ? (err.data as { errors?: Record<string, string[]>; message?: string } | null)
        : null
      const next: FieldErrors = {
        current_password: data?.errors?.current_password?.[0],
        password: data?.errors?.password?.[0],
      }
      if (!next.current_password && !next.password) {
        next.password = data?.message || 'Enregistrement impossible pour le moment.'
      }
      setErrors(next)
      toast.error(next.current_password || next.password || 'Enregistrement impossible.')
    } finally {
      setSubmitting(false)
    }
  }

  const eye = (
    <button
      type="button"
      onClick={() => setShow((v) => !v)}
      aria-label={show ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}
      className="absolute right-2.5 top-1/2 -translate-y-1/2 grid place-items-center w-8 h-8 rounded-lg text-zinc-500 dark:text-stone-400 hover:text-zinc-900 dark:hover:text-stone-50 hover:bg-stone-100 dark:hover:bg-stone-50/5 transition"
    >
      {show ? <EyeSlash size={16} weight="regular" /> : <Eye size={16} weight="regular" />}
    </button>
  )

  return (
    <AuthLayout>
      <span className="inline-flex items-center gap-2 font-mono uppercase tracking-[0.2em] text-[0.62rem] text-turf-700 dark:text-turf-300">
        <Key size={12} weight="bold" /> Première connexion
      </span>
      <h2 className="mt-3 font-display font-semibold text-3xl lg:text-[2.4rem] tracking-tight text-zinc-950 dark:text-stone-50">
        Choisissez votre mot de passe.
      </h2>
      <p className="mt-2 text-sm text-zinc-600 dark:text-stone-400 leading-relaxed">
        Votre compte{' '}
        {user?.email && <><span className="font-medium text-zinc-900 dark:text-stone-100">{user.email}</span> </>}
        utilise un mot de passe provisoire. Pour la sécurité de l&apos;espace agence, remplacez-le par un mot de passe
        que vous seul connaissez.
      </p>

      <form onSubmit={onSubmit} className="mt-9 space-y-5">
        <label className="block">
          <span className={AUTH_LABEL}>Mot de passe provisoire</span>
          <div className="relative mt-2">
            <input
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
              autoFocus
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className={`${AUTH_INPUT} pr-11`}
            />
            {eye}
          </div>
          {errors.current_password && (
            <span className="mt-1.5 block text-xs text-rose-700 dark:text-rose-300">{errors.current_password}</span>
          )}
        </label>

        <label className="block">
          <span className={AUTH_LABEL}>Nouveau mot de passe</span>
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={`mt-2 ${AUTH_INPUT}`}
          />
        </label>

        <ul className="grid gap-1.5 text-xs" aria-label="Règles du mot de passe">
          {[...RULES, { label: 'Différent du mot de passe provisoire', test: (v: string) => v.length > 0 && v !== current }].map((r) => {
            const ok = r.test(password)
            return (
              <li key={r.label} className={`flex items-center gap-2 transition-colors ${ok ? 'text-turf-700 dark:text-turf-300' : 'text-zinc-500 dark:text-stone-500'}`}>
                <span className={`grid place-items-center w-4 h-4 rounded-full border ${ok ? 'border-transparent bg-turf-600 text-stone-50 dark:bg-turf-400 dark:text-zinc-950' : 'border-stone-300 dark:border-stone-50/15'}`}>
                  {ok && <Check size={9} weight="bold" />}
                </span>
                {r.label}
              </li>
            )
          })}
        </ul>

        <label className="block">
          <span className={AUTH_LABEL}>Confirmation</span>
          <input
            type={show ? 'text' : 'password'}
            autoComplete="new-password"
            required
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            className={`mt-2 ${AUTH_INPUT}`}
          />
          {confirmation.length > 0 && !matches && (
            <span className="mt-1.5 block text-xs text-rose-700 dark:text-rose-300">Les deux mots de passe ne correspondent pas.</span>
          )}
        </label>

        {errors.password && (
          <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className={AUTH_ERROR} role="alert">
            {errors.password}
          </motion.div>
        )}

        <button type="submit" disabled={submitting || !current || !rulesOk || !matches || sameAsCurrent} className={AUTH_BUTTON}>
          {submitting ? <><AuthSpinner /> Enregistrement…</> : <>Enregistrer et continuer <ArrowRight size={15} weight="bold" /></>}
        </button>
      </form>

      <button
        type="button"
        onClick={() => { void logout() }}
        className="mt-6 inline-flex items-center gap-2 self-start text-sm text-zinc-600 dark:text-stone-400 hover:text-zinc-950 dark:hover:text-stone-50 transition"
      >
        <SignOut size={13} weight="bold" />
        Se déconnecter
      </button>
    </AuthLayout>
  )
}
