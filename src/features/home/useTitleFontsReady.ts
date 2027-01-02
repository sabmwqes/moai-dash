import { useEffect, useState } from 'react'

/** タイトル画面で使う書体。index.css の @import と対応する */
const TITLE_FONTS = ['800 1em Orbitron', '700 1em Rajdhani', '400 1em "IBM Plex Mono"']

/** 通信が遅いときに、書体を待つのをあきらめて始めるまでの時間 (ms) */
const WAIT_LIMIT_MS = 1000

/**
 * タイトル画面の書体が使えるようになったかを返す。
 * 読み込みの途中で動かすと、題字の形が途中で入れ替わって見えるため、それを防ぐ。
 */
export function useTitleFontsReady(): boolean {
  const [isReady, setIsReady] = useState(false)

  useEffect(() => {
    let isActive = true
    const finish = () => {
      if (isActive) setIsReady(true)
    }

    const timer = window.setTimeout(finish, WAIT_LIMIT_MS)
    // 読み込みに失敗しても、代わりの書体で始める
    Promise.all(TITLE_FONTS.map((font) => document.fonts.load(font))).then(finish, finish)

    return () => {
      isActive = false
      window.clearTimeout(timer)
    }
  }, [])

  return isReady
}
