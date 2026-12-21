import { useState } from 'react'
import { ArrowClockwise, DeviceMobile } from '@phosphor-icons/react'

/**
 * Side-by-side viewer of the three full-screen mobile menus
 * (components/MobileMenu.tsx). Each phone is an iframe of the real site at
 * phone width, opened with `?menu=N&open=1` so the menu plays its opening
 * animation; « Rejouer » reloads it. Temporary: removed once one is chosen.
 */

const MENUS = [
  { id: 1, name: 'Révélation', hint: 'Ouverture en cercle, grands titres qui montent, monogramme qui tourne.' },
  { id: 2, name: 'Rideaux', hint: 'Trois rideaux qui montent, lignes qui se dessinent, pastille sous le doigt.' },
  { id: 3, name: 'Roue 3D', hint: 'Liens en roue 3D à faire défiler, photo de joueur en fond, joueurs à glisser.' },
] as const

const PAGES = [
  { path: '/', label: 'Accueil' },
  { path: '/joueurs', label: 'Joueurs' },
  { path: '/actualites', label: 'Actualités' },
] as const

const PHONE_W = 390
const PHONE_H = 844
const SCALE = 0.58

export default function AdminMenuPreview() {
  const [page, setPage] = useState<string>('/')
  const [runs, setRuns] = useState<Record<number, number>>({ 1: 0, 2: 0, 3: 0 })

  const replay = (id?: number) =>
    setRuns((r) => (id ? { ...r, [id]: r[id] + 1 } : { 1: r[1] + 1, 2: r[2] + 1, 3: r[3] + 1 }))

  return (
    <div className="px-6 lg:px-10 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div>
          <span className="eyebrow">Site</span>
          <h1 className="mt-2 font-display font-semibold text-3xl lg:text-4xl tracking-tight text-zinc-950 dark:text-stone-50">
            Menus mobiles
          </h1>
          <p className="mt-1.5 text-sm text-zinc-600 dark:text-stone-400">
            Les trois menus plein écran, sur le vrai site en taille téléphone. Touchez-les comme sur un mobile.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-zinc-900/10 dark:border-stone-50/10 p-1">
            {PAGES.map((p) => (
              <button
                key={p.path}
                type="button"
                onClick={() => setPage(p.path)}
                className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                  page === p.path
                    ? 'bg-zinc-900 text-stone-50 dark:bg-stone-50 dark:text-zinc-900'
                    : 'text-zinc-600 hover:text-zinc-900 dark:text-stone-400 dark:hover:text-stone-50'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => replay()} className="btn btn-primary">
            <ArrowClockwise size={16} />
            Rejouer les trois
          </button>
        </div>
      </div>

      <div className="flex flex-wrap justify-center gap-x-6 gap-y-10">
        {MENUS.map((m) => (
          <figure key={m.id} className="flex flex-col items-center">
            <div
              className="relative rounded-[2.6rem] bg-zinc-900 p-2.5 shadow-[0_30px_60px_-30px_rgba(0,0,0,0.6)] ring-1 ring-zinc-900/20 dark:ring-stone-50/10"
              style={{ width: PHONE_W * SCALE + 20, height: PHONE_H * SCALE + 20 }}
            >
              <div className="overflow-hidden rounded-[2.1rem] bg-zinc-950" style={{ width: PHONE_W * SCALE, height: PHONE_H * SCALE }}>
                <iframe
                  key={`${m.id}-${page}-${runs[m.id]}`}
                  title={`Menu ${m.id} · ${m.name}`}
                  src={`${page}?menu=${m.id}&open=1`}
                  style={{ width: PHONE_W, height: PHONE_H, transform: `scale(${SCALE})`, transformOrigin: 'top left', border: 0 }}
                />
              </div>
            </div>
            <figcaption className="mt-4 w-full max-w-[19rem] text-center">
              <div className="flex items-center justify-center gap-2">
                <DeviceMobile size={16} className="text-turf-500" />
                <span className="font-display font-semibold text-zinc-950 dark:text-stone-50">
                  {m.id} · {m.name}
                </span>
              </div>
              <p className="mt-1 text-xs text-zinc-500 dark:text-stone-400">{m.hint}</p>
              <button
                type="button"
                onClick={() => replay(m.id)}
                className="mt-3 inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-900/5 dark:text-stone-300 dark:hover:bg-stone-50/5"
              >
                <ArrowClockwise size={14} />
                Rejouer l’ouverture
              </button>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  )
}
