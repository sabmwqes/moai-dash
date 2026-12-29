import { useState, type CSSProperties } from 'react'
import './DashTransition.css'

type Props = {
  /** 飛び出す起点になる START GAME ボタンの位置（表示領域の左上からの px） */
  origin: DOMRect
  /** 画面全体を覆い終えたとき。この間に画面を差し替える */
  onCovered: () => void
  onFinished: () => void
}

/**
 * START GAME の「>」が画面を横切り、通り過ぎたあとに次の画面を残す切り替え。
 * 覆う → 画面を差し替える → 抜ける、の順に進む。
 */
export function DashTransition({ origin, onCovered, onFinished }: Props) {
  const [isCovered, setIsCovered] = useState(false)

  const handleCovered = () => {
    setIsCovered(true)
    onCovered()
  }

  const style = {
    '--dash-left': `${origin.left}px`,
    '--dash-top': `${origin.top}px`,
    '--dash-bottom': `${origin.bottom}px`,
  } as CSSProperties

  return (
    <div className={`dash${isCovered ? ' dash--leaving' : ''}`} style={style} aria-hidden="true">
      <span className="dash__slab" onAnimationEnd={isCovered ? undefined : handleCovered} />
      <span className="dash__line dash__line--ink" />
      <span className="dash__line dash__line--near" />
      <span className="dash__line dash__line--far" onAnimationEnd={onFinished} />
    </div>
  )
}
