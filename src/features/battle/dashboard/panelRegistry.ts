// ============================================================
// ダッシュボードに置けるパネルの定義
// ============================================================

import type { IconName } from './dashIcons'

/** 幅と高さ。単位は使う側で決める（ここでは rem） */
export type Size = { width: number; height: number }

export type PanelDef = {
  title: string
  /** 外すとゲームを進められないパネル。移動とサイズ変更だけできる */
  isRequired: boolean
  /** 出し入れするボタンの絵。中身のグラフを小さくした形にする。外せないパネルにはボタンがない */
  icon?: IconName
  /** 中身を等倍で見せるのに必要な大きさ（rem、見出しと枠は含まない） */
  full: Size
  /** 情報を減らした簡略表示に必要な大きさ。なければ簡略表示を持たない */
  compact?: Size
  /**
   * 広げた分だけ情報を多く見せられるパネル（グラフやログ）で使う。
   * この大きさまでは文字の大きさを変えず、これを超えたら中身ごと拡大する。
   */
  roomy?: Size
}

/** パネル定義の source of truth。並び順は、編集バーのボタンの順になる。 */
export const PANEL_REGISTRY = {
  battle: {
    title: 'BATTLE',
    isRequired: true,
    full: { width: 28.5, height: 20 },
    // 自分の状態異常が3段（9個）になっても入る高さ
    compact: { width: 27, height: 8.5 },
  },
  actions: {
    title: 'ACTIONS',
    isRequired: true,
    full: { width: 27, height: 15.5 },
  },
  dice: {
    title: 'DICE',
    isRequired: true,
    full: { width: 27, height: 17.25 },
    compact: { width: 26, height: 12.5 },
  },
  hp_trend: {
    title: 'HP TREND',
    isRequired: false,
    icon: 'trend',
    full: { width: 14, height: 6.5 },
    roomy: { width: 24, height: 13 },
  },
  damage: {
    title: 'DAMAGE',
    isRequired: false,
    icon: 'bars',
    full: { width: 14, height: 6.5 },
    roomy: { width: 24, height: 13 },
  },
  forecast: {
    title: 'FORECAST',
    isRequired: false,
    icon: 'branch',
    full: { width: 15, height: 6.5 },
    roomy: { width: 22, height: 12 },
  },
  rolls: {
    title: 'ROLLS',
    isRequired: false,
    icon: 'die',
    full: { width: 14, height: 6.5 },
    roomy: { width: 24, height: 13 },
  },
  log: {
    title: 'LOG',
    isRequired: false,
    icon: 'list',
    full: { width: 18, height: 6.5 },
    roomy: { width: 32, height: 16 },
  },
  skills: {
    title: 'SKILLS',
    isRequired: false,
    icon: 'bolt',
    full: { width: 12, height: 3.75 },
  },
} satisfies Record<string, PanelDef>

export type PanelId = keyof typeof PANEL_REGISTRY

export const PANEL_IDS = Object.keys(PANEL_REGISTRY) as PanelId[]

export function getPanelDef(id: PanelId): PanelDef {
  return PANEL_REGISTRY[id]
}

export function isPanelId(value: unknown): value is PanelId {
  return typeof value === 'string' && Object.hasOwn(PANEL_REGISTRY, value)
}
