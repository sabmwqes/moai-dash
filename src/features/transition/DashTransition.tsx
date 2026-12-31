import { useState, type CSSProperties } from 'react'
import './DashTransition.css'

type Props = {
  /** 飛び出す起点になる START GAME ボタンの位置（表示領域の左上からの px） */
  origin: DOMRect
  /** 画面全体を覆い、文字を見せ終えたとき。この間に画面を差し替える */
  onCovered: () => void
  onFinished: () => void
}

/**
 * START GAME の「>」が画面を横切り、通り過ぎたあとに戦闘画面を残す切り替え。
 * 覆う → 「MOAI BATTLE」を見せる → 画面を差し替える → 抜ける、の順に進む。
 */
export function DashTransition({ origin, onCovered, onFinished }: Props) {
  const [isLeaving, setIsLeaving] = useState(false)

  const handleTitleShown = () => {
    setIsLeaving(true)
    onCovered()
  }

  const style = {
    '--dash-left': `${origin.left}px`,
    '--dash-top': `${origin.top}px`,
    '--dash-bottom': `${origin.bottom}px`,
  } as CSSProperties

  return (
    <div className={`dash${isLeaving ? ' dash--leaving' : ''}`} style={style} aria-hidden="true">
      <div className="dash__slab">
        <div className="dash__title">
          <div className="dash__lockup">
            <span className="dash__word dash__word--moai">MOAI</span>
            <span
              className="dash__word dash__word--battle"
              onAnimationEnd={isLeaving ? undefined : handleTitleShown}
            >
              BATTLE
            </span>
            <span className="dash__caption">
              <span>ROLL FAST</span>
              <span>ROUTE SMART</span>
              <span>SURVIVE</span>
            </span>
          </div>
        </div>
      </div>
      <span className="dash__line dash__line--sweep" />
      <span className="dash__line dash__line--ink" />
      <span className="dash__line dash__line--near" />
      <span className="dash__line dash__line--far" onAnimationEnd={onFinished} />
    </div>
  )
}
