import { LAYOUT_PRESETS } from './layoutPresets'
import { parseLayout, type LayoutNode } from './layoutTree'

const STORAGE_KEY = 'moai-dash:battle-layout:v1'

/** これより低い画面（スマホの横向き）では、最初からパネルを絞って大きく見せる（px） */
const SMALL_SCREEN_HEIGHT = 500

/** 前回の配置を読む。なければ、または壊れていれば、画面の大きさに合う配置を返す。 */
export function loadLayout(): LayoutNode {
  return readSavedLayout() ?? getDefaultLayout()
}

function readSavedLayout(): LayoutNode | null {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    return saved === null ? null : parseLayout(JSON.parse(saved))
  } catch {
    // 保存が使えない環境や、壊れたデータでも遊べるようにする
    return null
  }
}

function getDefaultLayout(): LayoutNode {
  const isSmall = window.innerHeight < SMALL_SCREEN_HEIGHT
  return LAYOUT_PRESETS[isSmall ? 'focus' : 'standard'].layout
}

export function saveLayout(layout: LayoutNode) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(layout))
  } catch {
    // 保存できなくても、この画面の間はそのまま使える
  }
}
