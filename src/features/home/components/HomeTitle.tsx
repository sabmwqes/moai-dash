import type { CSSProperties } from 'react'
import './HomeTitle.css'

export function HomeHeroTitle() {
  return (
    <div className="home-hero-title">
      <p className="home-hero-title__tagline"></p>
      <h1 className="home-hero-title__main" aria-label="MOAI DASH">
        <TitleWord text="MOAI" />
        <TitleWord text="DASH" isAccent />
      </h1>
      <p className="home-hero-title__lead">
        Your monolith enters endless duels. Roll fast, route smart, survive.
      </p>
      <p className="home-hero-title__note">🗿</p>
    </div>
  )
}

/** 立ち上がりの動きで1文字ずつずらせるように、文字を分けて並べる */
function TitleWord({ text, isAccent = false }: { text: string; isAccent?: boolean }) {
  return (
    <span className={`home-hero-title__word${isAccent ? ' home-hero-title__word--accent' : ''}`}>
      {[...text].map((letter, index) => (
        <span
          key={index}
          className="home-hero-title__letter"
          style={{ '--letter-index': index } as CSSProperties}
        >
          {letter}
        </span>
      ))}
    </span>
  )
}
