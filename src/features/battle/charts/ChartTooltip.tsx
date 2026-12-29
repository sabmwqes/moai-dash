import type { ReactNode } from 'react'

type Props = {
  /** グラフの幅に対する横位置（0〜1） */
  position: number
  children: ReactNode
}

/** 指しているターンの値を、グラフに重ねて表示する。右半分では左側に出し、はみ出さないようにする。 */
export function ChartTooltip({ position, children }: Props) {
  const side = position > 0.5 ? 'left' : 'right'
  return (
    <div
      className={`chart-tooltip chart-tooltip--${side}`}
      style={{ left: `${position * 100}%` }}
    >
      {children}
    </div>
  )
}
