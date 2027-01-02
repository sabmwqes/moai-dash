import { useState } from 'react'
import type { PageId } from './types/game'
import { HomeScreen } from './features/home/HomeScreen'
import { BattleScreen } from './features/battle/BattleScreen'
import { EncyclopediaScreen } from './features/encyclopedia/EncyclopediaScreen'
import { DashTransition } from './features/transition/DashTransition'
import './App.css'

function App() {
  const [page, setPage] = useState<PageId>('home')
  // タイトル画面の立ち上がりは、ほかの画面から戻ったときには流さない
  const [hasLeftHome, setHasLeftHome] = useState(false)
  // 戦闘画面への切り替え中だけ、起点になるボタンの位置を持つ
  const [dashOrigin, setDashOrigin] = useState<DOMRect | null>(null)

  const leaveHome = (nextPage: PageId) => {
    setHasLeftHome(true)
    setPage(nextPage)
  }

  const handleStartGame = (origin: DOMRect) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      leaveHome('battle')
      return
    }
    setDashOrigin(origin)
  }

  return (
    <div className="app-viewport">
      {page === 'home' && (
        <HomeScreen
          playIntro={!hasLeftHome}
          onStartGame={handleStartGame}
          onOpenEncyclopedia={() => leaveHome('encyclopedia')}
        />
      )}
      {page === 'battle' && <BattleScreen onExit={() => setPage('home')} />}
      {page === 'encyclopedia' && <EncyclopediaScreen onExit={() => setPage('home')} />}
      {dashOrigin && (
        <DashTransition
          origin={dashOrigin}
          onCovered={() => leaveHome('battle')}
          onFinished={() => setDashOrigin(null)}
        />
      )}
    </div>
  )
}

export default App
