import { motion } from 'framer-motion'
import type { ReactNode } from 'react'
import { wrapIndex, type SwipePager } from '../lib/useSwipePager'

interface SwipeTrackProps {
  pager: SwipePager
  count: number
  /** Draws item `index`; `current` is the slide on screen. */
  children: (index: number, current: boolean) => ReactNode
}

/** Slides of a useSwipePager: the current one and its two neighbours. */
export default function SwipeTrack({ pager, count, children }: SwipeTrackProps) {
  // The page can render before its players have arrived.
  if (count === 0) return null
  const offsets = count > 1 ? [-1, 0, 1] : [0]
  return (
    <motion.div className="absolute inset-0 will-change-transform" style={{ x: pager.x }}>
      {offsets.map((o) => {
        const page = pager.page + o
        return (
          <div key={page} aria-hidden={o !== 0} className="absolute inset-y-0 w-full overflow-hidden" style={{ left: `${page * 100}%` }}>
            {children(wrapIndex(page, count), o === 0)}
          </div>
        )
      })}
    </motion.div>
  )
}
