import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'

type Orientation = 'horizontal' | 'vertical'

type Props = {
  className: string
  orientation: Orientation
  children: ReactNode
}

type ScrollMetrics = {
  isScrollable: boolean
  thumbSize: number
  thumbPosition: number
  scrollPosition: number
  maxScrollPosition: number
}

const INITIAL_METRICS: ScrollMetrics = {
  isScrollable: false,
  thumbSize: 100,
  thumbPosition: 0,
  scrollPosition: 0,
  maxScrollPosition: 0,
}

/**
 * ネイティブのスクロールバーを隠し、レイアウトに影響しない位置に
 * 操作可能なスクロールバーを重ねて表示する。
 */
export function OverlayScrollArea({ className, orientation, children }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const trackRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ pointerId: number; startPosition: number; startScroll: number } | null>(null)
  const [metrics, setMetrics] = useState<ScrollMetrics>(INITIAL_METRICS)

  const updateMetrics = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const viewportSize = orientation === 'horizontal' ? viewport.clientWidth : viewport.clientHeight
    const contentSize = orientation === 'horizontal' ? viewport.scrollWidth : viewport.scrollHeight
    const scrollPosition = orientation === 'horizontal' ? viewport.scrollLeft : viewport.scrollTop
    const maxScrollPosition = Math.max(contentSize - viewportSize, 0)
    const isScrollable = maxScrollPosition > 1
    const thumbSize = isScrollable ? Math.max((viewportSize / contentSize) * 100, 12) : 100
    const thumbPosition = isScrollable
      ? (scrollPosition / maxScrollPosition) * (100 - thumbSize)
      : 0

    setMetrics({ isScrollable, thumbSize, thumbPosition, scrollPosition, maxScrollPosition })
  }, [orientation])

  useLayoutEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    const observer = new ResizeObserver(updateMetrics)
    observer.observe(viewport)
    viewport.addEventListener('scroll', updateMetrics, { passive: true })
    updateMetrics()

    return () => {
      observer.disconnect()
      viewport.removeEventListener('scroll', updateMetrics)
    }
  }, [children, updateMetrics])

  const scrollTo = useCallback((position: number) => {
    const viewport = viewportRef.current
    if (!viewport) return

    const clampedPosition = Math.max(0, Math.min(position, metrics.maxScrollPosition))
    if (orientation === 'horizontal') {
      viewport.scrollLeft = clampedPosition
    } else {
      viewport.scrollTop = clampedPosition
    }
  }, [metrics.maxScrollPosition, orientation])

  const getPointerPosition = useCallback((event: PointerEvent<HTMLDivElement>) => (
    orientation === 'horizontal' ? event.clientX : event.clientY
  ), [orientation])

  const handleTrackPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return

    const track = trackRef.current
    if (!track) return

    const rect = track.getBoundingClientRect()
    const trackSize = orientation === 'horizontal' ? rect.width : rect.height
    const trackStart = orientation === 'horizontal' ? rect.left : rect.top
    const thumbSize = (metrics.thumbSize / 100) * trackSize
    const availableTrackSize = Math.max(trackSize - thumbSize, 1)
    const pointerPosition = getPointerPosition(event) - trackStart
    const progress = Math.max(0, Math.min((pointerPosition - thumbSize / 2) / availableTrackSize, 1))
    scrollTo(progress * metrics.maxScrollPosition)
  }, [getPointerPosition, metrics.maxScrollPosition, metrics.thumbSize, orientation, scrollTo])

  const handleThumbPointerDown = useCallback((event: PointerEvent<HTMLDivElement>) => {
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerId: event.pointerId,
      startPosition: getPointerPosition(event),
      startScroll: metrics.scrollPosition,
    }
  }, [getPointerPosition, metrics.scrollPosition])

  const handleThumbPointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    const track = trackRef.current
    if (!drag || drag.pointerId !== event.pointerId || !track) return

    const rect = track.getBoundingClientRect()
    const trackSize = orientation === 'horizontal' ? rect.width : rect.height
    const thumbSize = (metrics.thumbSize / 100) * trackSize
    const availableTrackSize = Math.max(trackSize - thumbSize, 1)
    const pointerDelta = getPointerPosition(event) - drag.startPosition
    scrollTo(drag.startScroll + (pointerDelta / availableTrackSize) * metrics.maxScrollPosition)
  }, [getPointerPosition, metrics.maxScrollPosition, metrics.thumbSize, orientation, scrollTo])

  const handleThumbPointerUp = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null
      event.currentTarget.releasePointerCapture(event.pointerId)
    }
  }, [])

  const thumbStyle = orientation === 'horizontal'
    ? { width: `${metrics.thumbSize}%`, left: `${metrics.thumbPosition}%` }
    : { height: `${metrics.thumbSize}%`, top: `${metrics.thumbPosition}%` }

  return (
    <div className={`overlay-scroll-area overlay-scroll-area--${orientation} ${className}`}>
      <div className="overlay-scroll-area__viewport" ref={viewportRef}>
        {children}
      </div>
      {metrics.isScrollable && (
        <div
          ref={trackRef}
          className="overlay-scroll-area__track"
          onPointerDown={handleTrackPointerDown}
          role="scrollbar"
          aria-orientation={orientation}
          aria-valuemin={0}
          aria-valuemax={metrics.maxScrollPosition}
          aria-valuenow={metrics.scrollPosition}
        >
          <div
            className="overlay-scroll-area__thumb"
            style={thumbStyle}
            onPointerDown={handleThumbPointerDown}
            onPointerMove={handleThumbPointerMove}
            onPointerUp={handleThumbPointerUp}
            onPointerCancel={handleThumbPointerUp}
          />
        </div>
      )}
    </div>
  )
}
