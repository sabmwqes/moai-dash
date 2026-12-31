import { useLayoutEffect, useState, type RefObject } from 'react'
import type { LayoutArea } from './layoutTree'
import { getMinPanelSize } from './panelFit'

/** パネル同士の間隔（rem） */
const PANEL_GAP = 0.75

export type MeasuredArea = LayoutArea & {
  /** 1rem の大きさ（px） */
  rem: number
}

/**
 * パネルを並べる場所の大きさを測る。
 * 枠線がにじんだり間隔が1pxずれたりしないよう、配置は整数の px で計算する。
 */
export function useLayoutArea(ref: RefObject<HTMLElement | null>): MeasuredArea | null {
  const [measured, setMeasured] = useState<{ width: number; height: number; rem: number } | null>(null)

  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return

    const measure = () => {
      setMeasured({
        width: Math.floor(element.clientWidth),
        height: Math.floor(element.clientHeight),
        rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
      })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    measure()
    return () => observer.disconnect()
  }, [ref])

  if (measured === null) return null
  const { width, height, rem } = measured
  return {
    size: { width, height },
    gap: Math.round(PANEL_GAP * rem),
    getMinSize: (id) => {
      const min = getMinPanelSize(id)
      return { width: Math.ceil(min.width * rem), height: Math.ceil(min.height * rem) }
    },
    rem,
  }
}
