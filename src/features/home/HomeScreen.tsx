import { HomeHeroTitle as HomeTitle } from './components/HomeTitle'
import { HomeMenuButton } from './components/HomeMenuButton'
import { HomeOpening } from './HomeOpening'
import { utilityMenuItems } from './homeMenuData'
import { useTitleFontsReady } from './useTitleFontsReady'
import './HomeScreen.css'
import './HomeIntro.css'

type HomeScreenProps = {
  /** ゲームを開いた直後だけ、大きな題字から枠が組み上がる動きを流す */
  playIntro: boolean
  /** 切り替えの起点にするため、押したボタンの位置を渡す */
  onStartGame: (origin: DOMRect) => void
  onOpenEncyclopedia: () => void
}

export function HomeScreen({ playIntro, onStartGame, onOpenEncyclopedia }: HomeScreenProps) {
  const areFontsReady = useTitleFontsReady()
  const introClass = playIntro
    ? ` home-screen--intro${areFontsReady ? '' : ' home-screen--intro-waiting'}`
    : ''

  return (
    <main className={`home-screen${introClass}`} aria-label="MOAI DASH home screen">
      <section className="home-screen__section--left">
        <HomeTitle />
        <button
          type="button"
          className="home-screen__left-button-section"
          onClick={(event) => onStartGame(event.currentTarget.getBoundingClientRect())}
        >
          START GAME (WIP)
        </button>
      </section>

      <section className="home-screen__section--right" aria-label="Utility menu">
        {utilityMenuItems.map((item) => (
          <HomeMenuButton
            key={item.id}
            label={item.label}
            description={item.description}
            variant={item.variant}
            onClick={item.id === 'encyclopedia' ? onOpenEncyclopedia : undefined}
          />
        ))}
      </section>

      {playIntro && <HomeOpening />}
    </main>
  )
}
