import { useState } from 'react'
import './HomeOpening.css'

/**
 * ゲームを開いた直後、枠が組み上がる前に見せる画面いっぱいの題字。
 * 流れ終わったら消える。動きと長さは HomeOpening.css で決める。
 */
export function HomeOpening() {
  const [isFinished, setIsFinished] = useState(false)

  if (isFinished) return null

  return (
    <div className="home-opening" aria-hidden="true">
      <span className="home-opening__prompt">
        &gt;<span className="home-opening__cursor">_</span>
      </span>
      <div className="home-opening__stage">
        <div className="home-opening__reveal">
          <span className="home-opening__moai">🗿</span>
          <div className="home-opening__lockup">
            <span className="home-opening__word home-opening__word--moai">MOAI</span>
            <span className="home-opening__word home-opening__word--dash">DASH</span>
          </div>
        </div>
      </div>
      <span className="home-opening__line home-opening__line--band" />
      <span className="home-opening__line home-opening__line--thin" />
      {/* 最後に抜ける線。これが終わったら全体を片付ける */}
      <span
        className="home-opening__line home-opening__line--cut"
        onAnimationEnd={() => setIsFinished(true)}
      />
    </div>
  )
}
