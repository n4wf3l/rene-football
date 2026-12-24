import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, RefObject } from 'react'
import { animate, useMotionValue, useReducedMotion } from 'framer-motion'
import type { MotionValue, PanInfo } from 'framer-motion'

/** A quick flick turns the page even over a short distance (px/s). */
const FLICK_VELOCITY = 250
/** A slow drag turns the page past this share of the width. */
const DRAG_SHARE = 0.35
/** Below this the finger was tapping, not swiping (px). */
const TAP_SLOP = 8

export interface SwipePager {
  /** Unbounded page number: the pager loops, so it goes past `count` and below 0. */
  page: number
  /** Item shown, 0..count-1. */
  index: number
  dragging: boolean
  x: MotionValue<number>
  stageRef: RefObject<HTMLDivElement | null>
  /** ±1 slides; a longer step jumps straight there. */
  step: (delta: number) => void
  /** Spread on the element that receives the finger. */
  panHandlers: {
    onPointerDownCapture: () => void
    onPan: (e: PointerEvent, info: PanInfo) => void
    onPanEnd: (e: PointerEvent, info: PanInfo) => void
    onClickCapture: (e: ReactMouseEvent) => void
  }
}

/** Index of an unbounded page in a list of `count`. */
export function wrapIndex(page: number, count: number): number {
  return count > 0 ? ((page % count) + count) % count : 0
}

/**
 * iOS-style paging: the slides stick to the finger, a flick is enough to turn
 * the page and a spring settles it with the finger's own speed. Loops both ways.
 * Draw the slides with <SwipeTrack>; without it, it is a plain looping index.
 */
export function useSwipePager(count: number): SwipePager {
  const reduce = useReducedMotion()
  const stageRef = useRef<HTMLDivElement | null>(null)
  const x = useMotionValue(0)
  const [page, setPage] = useState(0)
  const [dragging, setDragging] = useState(false)
  /** Slide position when the finger took over; null when no drag is running. */
  const startX = useRef<number | null>(null)
  const velocity = useRef(0)
  const jump = useRef(false)
  const swiped = useRef(false)
  const pageRef = useRef(page)
  pageRef.current = page

  const width = () => stageRef.current?.clientWidth ?? 0

  const settle = useCallback((target: number) => {
    if (reduce || jump.current) {
      jump.current = false
      x.stop()
      x.set(target)
      return
    }
    animate(x, target, { type: 'spring', stiffness: 320, damping: 36, velocity: velocity.current })
    velocity.current = 0
  }, [reduce, x])

  useLayoutEffect(() => {
    const w = width()
    const target = -page * w
    // Only the neighbours are drawn: never start further than one page away.
    const gap = x.get() - target
    if (Math.abs(gap) > w) x.set(target + Math.sign(gap) * w)
    settle(target)
  }, [page, settle, x])

  // Rotation / resize: stay on the current slide.
  useEffect(() => {
    const el = stageRef.current
    if (!el) return
    let last = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === last) return
      last = el.clientWidth
      x.stop()
      x.set(-pageRef.current * last)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [x])

  const step = useCallback((delta: number) => {
    if (delta === 0) return
    jump.current = Math.abs(delta) > 1
    setPage((p) => p + delta)
  }, [])

  return {
    page,
    index: wrapIndex(page, count),
    dragging,
    x,
    stageRef,
    step,
    panHandlers: {
      onPointerDownCapture: () => { swiped.current = false },
      onPan: (_e, info) => {
        if (count < 2) return
        // Taken here and not in onPanStart: framer-motion defers onPanStart, so
        // the first onPan runs before it and would use the previous drag's start.
        if (startX.current === null) {
          x.stop()
          startX.current = x.get()
          setDragging(true)
        }
        if (Math.abs(info.offset.x) > TAP_SLOP) swiped.current = true
        // Only the neighbours are drawn: never drag past them into the void.
        const w = width()
        const rest = -pageRef.current * w
        x.set(Math.max(rest - w, Math.min(rest + w, startX.current + info.offset.x)))
      },
      onPanEnd: (_e, info) => {
        if (count < 2) return
        startX.current = null
        setDragging(false)
        const w = width()
        const v = info.velocity.x
        const moved = info.offset.x
        const flicked = Math.abs(v) > FLICK_VELOCITY
        // Flicked back the other way: the visitor changed their mind.
        const turns = flicked ? Math.sign(v) === Math.sign(moved) : Math.abs(moved) > w * DRAG_SHARE
        velocity.current = v
        if (turns) step(moved < 0 ? 1 : -1)
        else settle(-pageRef.current * w)
      },
      // A swipe that ends on a link must not open it.
      onClickCapture: (e) => {
        if (!swiped.current) return
        swiped.current = false
        e.preventDefault()
        e.stopPropagation()
      },
    },
  }
}
