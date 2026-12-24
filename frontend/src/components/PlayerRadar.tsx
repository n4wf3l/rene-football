import { motion } from 'framer-motion'
import { useTranslation } from 'react-i18next'
import type { Player, PlayerCategory } from '../types/player'

export interface RadarAxis {
  /** Player numeric field to read. */
  key: keyof Player
  /** Short label rendered around the polygon. */
  label: string
  /** Theoretical max for normalization (value/max → 0..1). */
  max: number
}

export interface PlayerRadarProps {
  players: Player[]
  /** Override axes - defaults to a per-category preset. */
  axes?: RadarAxis[]
  size?: number
  /** Show a faint comparison label (default true when 2+ players). */
  showLegend?: boolean
  /** Optional benchmark overlay. Keys must match axis.key. Values are the
   *  reference (e.g. elite) value for that axis, normalised the same way
   *  as the player polygons - drawn as a dashed silhouette so the reader
   *  can eyeball "elite = the dashed shape". */
  benchmark?: { label?: string; values: Partial<Record<keyof Player, number>> } | null
}

/* ---- Per-category axes - six dimensions that matter for the position. ----
   `label` holds the i18n key stem under `playerRadar.axes.*`, resolved at
   render time so the radar polygon respects the active locale. */
const ATTACKER_AXES: RadarAxis[] = [
  { key: 'goals',              label: 'goals',            max: 25 },
  { key: 'xg',                 label: 'xg',               max: 18 },
  { key: 'shots_on_target',    label: 'shotsOnTarget',    max: 50 },
  { key: 'dribbles_completed', label: 'dribbles',         max: 80 },
  { key: 'key_passes',         label: 'keyPasses',        max: 60 },
  { key: 'assists',            label: 'assists',          max: 15 },
]

const MIDFIELD_AXES: RadarAxis[] = [
  { key: 'key_passes',         label: 'keyPasses',        max: 60 },
  { key: 'pass_accuracy',      label: 'passAccuracy',     max: 100 },
  { key: 'dribbles_completed', label: 'dribbles',         max: 80 },
  { key: 'tackles',            label: 'tackles',          max: 80 },
  { key: 'interceptions',      label: 'interceptions',    max: 60 },
  { key: 'assists',            label: 'assists',          max: 15 },
]

const DEFENDER_AXES: RadarAxis[] = [
  { key: 'tackles',            label: 'tackles',          max: 80 },
  { key: 'interceptions',      label: 'interceptions',    max: 60 },
  { key: 'duels_won',          label: 'duelsWon',         max: 100 },
  { key: 'pass_accuracy',      label: 'passAccuracy',     max: 100 },
  { key: 'clean_sheets',       label: 'cleanSheets',      max: 15 },
  { key: 'matches_played',     label: 'matches',          max: 38 },
]

const KEEPER_AXES: RadarAxis[] = [
  { key: 'saves',              label: 'saves',            max: 150 },
  { key: 'clean_sheets',       label: 'cleanSheets',      max: 15 },
  { key: 'pass_accuracy',      label: 'passAccuracy',     max: 100 },
  { key: 'matches_played',     label: 'matches',          max: 38 },
  { key: 'minutes_played',     label: 'minutes',          max: 3500 },
]

function axesFor(category: string | undefined): RadarAxis[] {
  switch (category) {
    case 'Gardien':    return KEEPER_AXES
    case 'Defenseur':
    case 'Défenseur':  return DEFENDER_AXES
    case 'Milieu':     return MIDFIELD_AXES
    case 'Attaquant':  return ATTACKER_AXES
    default:           return MIDFIELD_AXES
  }
}

/* Up to 4 superimposed polygons. Each player gets a distinct hue, fill at low alpha
   for overlap readability, stroke at higher alpha. */
const PLAYER_COLORS = [
  { stroke: '#60a5fa', fill: 'rgba(96, 165, 250,0.20)',  legend: 'bg-turf-500' },   // turf
  { stroke: '#e11d48', fill: 'rgba(225,29,72,0.18)',   legend: 'bg-rose-600' },   // rose
  { stroke: '#d97706', fill: 'rgba(217,119,6,0.18)',   legend: 'bg-amber-600' },  // amber
  { stroke: '#0284c7', fill: 'rgba(2,132,199,0.18)',   legend: 'bg-sky-600' },    // sky
]

function readNumeric(p: Player, key: keyof Player): number {
  const v = p[key]
  return typeof v === 'number' ? v : 0
}

export default function PlayerRadar({
  players,
  axes,
  size = 320,
  showLegend = true,
  benchmark = null,
}: PlayerRadarProps) {
  const { t } = useTranslation()
  if (!players.length) return null

  // Auto-pick axes from the first player's category if not explicitly given.
  const effectiveAxes = axes ?? axesFor((players[0].category as PlayerCategory) ?? 'Milieu')
  const N = effectiveAxes.length
  const center = size / 2
  const maxR = size * 0.36
  const labelR = size * 0.46
  // Room on each side for the axis names, which start outside the polygon.
  const labelPad = 60

  // Concentric grid (4 levels) for readability.
  const gridLevels = [0.25, 0.5, 0.75, 1]

  const angle = (i: number) => (Math.PI * 2 * i) / N - Math.PI / 2

  const pointFor = (radiusFactor: number, i: number) => {
    const r = radiusFactor * maxR
    return [center + r * Math.cos(angle(i)), center + r * Math.sin(angle(i))] as const
  }

  // Polygon points string for one player.
  const polygonFor = (player: Player) =>
    effectiveAxes
      .map((axis, i) => {
        const value = readNumeric(player, axis.key)
        const norm = Math.max(0, Math.min(1, value / axis.max))
        const [x, y] = pointFor(norm, i)
        return `${x.toFixed(2)},${y.toFixed(2)}`
      })
      .join(' ')

  // Same normalization for the benchmark overlay. Values missing from the
  // benchmark map default to 0 so the silhouette contracts on that axis
  // instead of vanishing.
  const benchmarkPolygon = benchmark
    ? effectiveAxes
        .map((axis, i) => {
          const raw  = benchmark.values[axis.key]
          const val  = typeof raw === 'number' ? raw : 0
          const norm = Math.max(0, Math.min(1, val / axis.max))
          const [x, y] = pointFor(norm, i)
          return `${x.toFixed(2)},${y.toFixed(2)}`
        })
        .join(' ')
    : null

  const playersToRender = players.slice(0, 4)

  return (
    <div className="flex flex-col items-center gap-4">
      <svg
        width={size + labelPad * 2}
        height={size}
        viewBox={`${-labelPad} 0 ${size + labelPad * 2} ${size}`}
        className="h-auto max-w-full"
        role="img"
        aria-label={t('playerRadar.aria')}
      >
        {/* Grid rings */}
        {gridLevels.map((lvl) => (
          <polygon
            key={lvl}
            points={effectiveAxes
              .map((_, i) => {
                const [x, y] = pointFor(lvl, i)
                return `${x.toFixed(2)},${y.toFixed(2)}`
              })
              .join(' ')}
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
            className="text-stone-300 dark:text-stone-50/10"
          />
        ))}

        {/* Axis lines from center */}
        {effectiveAxes.map((_, i) => {
          const [x, y] = pointFor(1, i)
          return (
            <line
              key={i}
              x1={center}
              y1={center}
              x2={x.toFixed(2)}
              y2={y.toFixed(2)}
              stroke="currentColor"
              strokeWidth="1"
              className="text-stone-300 dark:text-stone-50/10"
            />
          )
        })}

        {/* Benchmark silhouette (drawn under the player polygons so it reads
            as a subtle reference target). Uses a stroke-dash so it's clearly
            differentiated from a "real" player polygon in the same view. */}
        {benchmarkPolygon && (
          <polygon
            points={benchmarkPolygon}
            fill="rgba(148,163,184,0.10)"
            stroke="rgba(148,163,184,0.85)"
            strokeWidth={1.5}
            strokeDasharray="4 3"
            strokeLinejoin="round"
          />
        )}

        {/* Player polygons (back-to-front so the first player sits on top) */}
        {[...playersToRender].reverse().map((player, idxRev) => {
          const idx = playersToRender.length - 1 - idxRev
          const c = PLAYER_COLORS[idx]
          return (
            <motion.polygon
              key={player.slug}
              points={polygonFor(player)}
              fill={c.fill}
              stroke={c.stroke}
              strokeWidth={2}
              strokeLinejoin="round"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 110, damping: 18, delay: idx * 0.08 }}
              style={{ transformOrigin: `${center}px ${center}px` }}
            />
          )
        })}

        {/* Axis labels around the polygon */}
        {effectiveAxes.map((axis, i) => {
          const [x, y] = pointFor(labelR / maxR, i)
          // Anchor based on horizontal position so labels don't drift outside the SVG.
          const anchor = x < center - 4 ? 'end' : x > center + 4 ? 'start' : 'middle'
          return (
            <text
              key={axis.label}
              x={x.toFixed(2)}
              y={y.toFixed(2)}
              fill="currentColor"
              fontSize="10"
              fontFamily="Geist Mono, ui-monospace, monospace"
              textAnchor={anchor}
              dominantBaseline="middle"
              className="text-zinc-600 dark:text-stone-400 uppercase tracking-wider"
            >
              {t(`playerRadar.axes.${axis.label}`, axis.label)}
            </text>
          )
        })}
      </svg>

      {showLegend && playersToRender.length > 0 && (
        <ul className="flex flex-wrap items-center justify-center gap-3 text-xs">
          {playersToRender.map((p, i) => (
            <li key={p.slug} className="inline-flex items-center gap-2 text-zinc-700 dark:text-stone-300">
              <span className={`w-2.5 h-2.5 rounded-full ${PLAYER_COLORS[i].legend}`} />
              <span className="font-medium">{p.name}</span>
            </li>
          ))}
          {benchmark && (
            <li className="inline-flex items-center gap-2 text-zinc-500 dark:text-stone-400">
              <svg width="14" height="8" aria-hidden="true">
                <line x1="0" y1="4" x2="14" y2="4" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 3" />
              </svg>
              <span className="font-medium italic">{benchmark.label ?? t('playerRadar.eliteBenchmark')}</span>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}

export { axesFor as defaultRadarAxesFor, PLAYER_COLORS as RADAR_PLAYER_COLORS }
