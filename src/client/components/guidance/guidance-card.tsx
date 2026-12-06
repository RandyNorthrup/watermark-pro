import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'

import { Button } from '../ui/button'
import { PRODUCT_TOUR_STEPS } from './product-tour'

const SWIPE_DISTANCE_PX = 40
const VIEWPORT_INSET_PX = 12

/** The phone layout's bottom tab bar (app-shell), which the card must never cover. */
const TAB_BAR_SELECTOR = '[data-mobile-tools]'

/** The visual viewport; DOM implementations without one (jsdom) leave it undefined, not null. */
function visibleViewport(): VisualViewport | null {
  const viewport: VisualViewport | null | undefined = window.visualViewport
  return viewport ?? null
}

/**
 * How far above the layout viewport's bottom edge the card must end: above
 * the part of the viewport an on-screen keyboard or pinch zoom hides, and
 * above the phone tab bar whenever that bar is on screen (fixed at the
 * bottom, or in the page flow on the video studio; hidden at wider layouts).
 */
function bottomClearance(): number {
  const viewport = visibleViewport()
  const visibleBottom =
    viewport === null ? window.innerHeight : viewport.offsetTop + viewport.height
  const bar = document.querySelector(TAB_BAR_SELECTOR)?.getBoundingClientRect()
  const floor =
    bar === undefined || bar.height === 0 ? visibleBottom : Math.min(visibleBottom, bar.top)
  return Math.max(0, window.innerHeight - floor)
}

/** The card's bottom offset, following the visual viewport and page scroll. */
function useBottomOffset(): number | null {
  const [offset, setOffset] = useState<number | null>(null)
  useEffect(() => {
    let frame: number | undefined
    const update = () => setOffset(bottomClearance() + VIEWPORT_INSET_PX)
    // Measure after paint so mounting the card never forces synchronous layout during commit;
    // CSS positions it above `--app-tab-bar-height` on the very first frame.
    frame = requestAnimationFrame(() => {
      frame = undefined
      update()
    })
    const viewport = visibleViewport()
    viewport?.addEventListener('resize', update)
    viewport?.addEventListener('scroll', update)
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      viewport?.removeEventListener('resize', update)
      viewport?.removeEventListener('scroll', update)
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [])
  return offset
}

interface GuidanceCardProps {
  step: number | null
  isMoving: boolean
  hasError: boolean
  onStart: () => void
  onBack: () => void
  onNext: () => void
  onExit: () => void
}

/**
 * The optional tour stays compact, exits at any point, and never captures canvas gestures.
 *
 * A non-modal dialog pinned to the bottom centre of the visible viewport. It
 * was a Radix popover on a virtual anchor at that point; positioning it with
 * CSS instead drops floating-ui's measurements and the presence check, which
 * cost a long task on phones when the card first opened (production-readiness
 * §1a). Escape exits, clicks outside are ignored, and a tour step takes focus
 * without scrolling, as before, and it rests above the phone tab bar.
 */
export function GuidanceCard({
  step,
  isMoving,
  hasError,
  onStart,
  onBack,
  onNext,
  onExit,
}: GuidanceCardProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const descriptionId = useId()
  const contentRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null)
  const bottom = useBottomOffset()
  const item = step === null ? undefined : PRODUCT_TOUR_STEPS[step]
  const isInvitation = item === undefined
  const isLast = step === PRODUCT_TOUR_STEPS.length - 1
  const next = () => {
    if (isMoving) return
    if (isLast) onExit()
    else onNext()
  }
  // A tour step takes focus when it opens (the card remounts per step); the
  // invitation leaves focus where the user is.
  useEffect(() => {
    if (!isInvitation) contentRef.current?.focus({ preventScroll: true })
  }, [isInvitation])
  // Escape exits from anywhere on the page, as the popover's dismissable layer did.
  const exitRef = useRef(onExit)
  useEffect(() => {
    exitRef.current = onExit
  }, [onExit])
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      exitRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])
  return createPortal(
    <div
      ref={contentRef}
      role="dialog"
      tabIndex={-1}
      data-first-use-tip=""
      data-product-tour={isInvitation ? 'invitation' : 'step'}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      style={bottom === null ? undefined : { bottom }}
      className="glass-popover tour-card fixed inset-x-0 bottom-[calc(var(--app-tab-bar-height,0px)+0.75rem)] z-40 mx-auto flex max-h-[calc(100dvh-1.5rem)] w-88 max-w-[calc(100vw-1.5rem)] touch-pan-y flex-col overflow-hidden rounded-2xl border border-line bg-surface-raised p-4 text-ink shadow-card outline-none md:bottom-3"
      onKeyDown={(event) => {
        if (isInvitation || isMoving || event.target !== event.currentTarget) return
        if (event.key === 'ArrowRight') {
          event.preventDefault()
          next()
        }
        if (step === 0 || event.key !== 'ArrowLeft') {
          return
        }

        event.preventDefault()
        onBack()
      }}
      onPointerDown={(event) => {
        if (
          isInvitation ||
          isMoving ||
          event.pointerType !== 'touch' ||
          (event.target instanceof Element && event.target.closest('button') !== null)
        )
          return
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
      }}
      onPointerUp={(event) => {
        const start = gesture.current
        gesture.current = null
        if (isMoving || start?.id !== event.pointerId) return
        const dx = event.clientX - start.x
        const dy = event.clientY - start.y
        if (Math.abs(dx) < SWIPE_DISTANCE_PX || Math.abs(dx) <= Math.abs(dy)) return
        if (dx < 0) next()
        else if (step !== 0) onBack()
      }}
      onPointerCancel={() => {
        gesture.current = null
      }}
    >
      <div className="flex shrink-0 items-start justify-between gap-2">
        <h2 id={titleId} className="text-base font-semibold">
          {t(item?.title ?? 'tour.invitationTitle')}
        </h2>
        <Button
          variant="ghost"
          size="icon"
          className="-me-1 -mt-1 size-8 shrink-0"
          aria-label={t('tour.close')}
          onClick={onExit}
        >
          <X aria-hidden="true" className="size-4" />
        </Button>
      </div>
      <div className="min-h-0 touch-pan-y overflow-y-auto" aria-live="polite" aria-atomic="true">
        <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-ink">
          {t(item?.body ?? 'tour.invitationBody')}
        </p>
        {hasError ? (
          <p role="alert" className="mt-2 text-sm text-ink">
            {t('tour.navigationError')}
          </p>
        ) : null}
        {step === null ? null : (
          <p className="mt-3 text-xs text-ink-muted">
            {t('tour.progress', { current: step + 1, total: PRODUCT_TOUR_STEPS.length })}
          </p>
        )}
      </div>
      <div className="mt-4 flex shrink-0 flex-wrap items-center justify-center gap-2">
        {isInvitation ? (
          <>
            <Button size="sm" variant="secondary" onClick={onExit}>
              {t('tour.decline')}
            </Button>
            <Button size="sm" onClick={onStart}>
              {t('tour.start')}
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={onExit}>
              {t('tour.exit')}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={step === 0 || isMoving}
              onClick={onBack}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              {t('tour.back')}
            </Button>
            <Button size="sm" isPending={isMoving} onClick={next}>
              {t(isLast ? 'tour.finish' : 'tour.next')}
              {isLast ? null : <ChevronRight aria-hidden="true" className="size-4" />}
            </Button>
          </>
        )}
      </div>
    </div>,
    document.body,
  )
}
