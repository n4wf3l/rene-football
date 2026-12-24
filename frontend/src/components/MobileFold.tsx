import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { Plus } from '@phosphor-icons/react'

interface MobileFoldProps {
  /** Folds only when true (phones); otherwise title and text are both shown. */
  fold: boolean
  title: string
  titleClassName: string
  children: ReactNode
}

/**
 * A title with its text. On phones the text opens when the title is tapped, so
 * a long page stays short to scroll without losing any content.
 */
export default function MobileFold({ fold, title, titleClassName, children }: MobileFoldProps) {
  const [open, setOpen] = useState(false)
  const id = useId()

  if (!fold) {
    return (
      <>
        <h3 className={titleClassName}>{title}</h3>
        {children}
      </>
    )
  }

  return (
    <>
      <h3 className={titleClassName}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="flex min-h-[44px] w-full items-center justify-between gap-4 text-left"
        >
          <span className="min-w-0 hyphens-auto break-words">{title}</span>
          <Plus
            size={18}
            weight="bold"
            aria-hidden="true"
            className={`shrink-0 text-turf-700 transition-transform duration-300 ease-premium dark:text-turf-300 ${open ? 'rotate-45' : ''}`}
          />
        </button>
      </h3>
      <div
        id={id}
        inert={!open}
        className={`grid transition-[grid-template-rows,opacity] duration-300 ease-premium motion-reduce:transition-none ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">{children}</div>
      </div>
    </>
  )
}
