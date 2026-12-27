// ============================================================
// 敵の型と定数
// ============================================================

import type { DiceSum } from './dice'
import type { CharacterIconDef } from './icon'
import type { StatusEffectId, ActiveStatusEffect } from './status'
import type { Rarity } from './rarity'

/** 敵が発生させる単一の効果。 */
export type EnemyAction =
  | { kind: 'damage'; value: number }
  /** target を省略した場合はプレイヤーに付与する。 */
  | { kind: 'status'; statusId: StatusEffectId; value: number; target?: 'player' | 'self' }
  /** この出目で攻撃された持ち主のダメージを factor 倍にする（0.3 なら70%軽減）。 */
  | { kind: 'reduce'; factor: number }
  /** この出目で攻撃された持ち主のダメージを0にする。 */
  | { kind: 'nullify' }

/** 出目（2〜8）ごとの狙いやすさ。値が大きいほど選ばれやすく、0なら選ばれない。書かなかった出目は1。 */
export type DiceSumWeights = Partial<Record<DiceSum, number>>

/**
 * 1つの出目に配置する敵の行動。
 * `actions` 内の効果は、プレイヤーがその出目を選んだときに定義順で実行される。
 *
 * 例: 攻撃と凍結を同時に仕掛ける場合
 * `{ actions: [{ kind: 'damage', value: 5 }, { kind: 'status', statusId: 'freeze', value: 2 }] }`
 */
export type EnemyDiceAction = {
  actions: EnemyAction[]
  /** 出目ごとの狙いやすさ。省略時は2〜8を同じ確率で狙う。 */
  weights?: DiceSumWeights
}

/** 敵の分類 */
export type EnemyKind = 'normal' | 'boss' | 'special'

export type EnemyData = {
  name: string
  description: string
  icon: CharacterIconDef
  hp: number
  /**
   * ターンごとの行動パターン。外側の配列をターンごとに順番に繰り返す。
   * 各 EnemyDiceAction は1つの出目に配置され、複数の EnemyAction をまとめられる。
   */
  actions: EnemyDiceAction[][]
  exp: number
  gold: number
  rarity: Rarity
  kind: EnemyKind
  /** 戦闘開始時に敵へ付与する状態異常 */
  initialStatusEffects?: ActiveStatusEffect[]
}

/**
 * Big や Fast など、基本の敵に重ねる派生特性。
 * 各倍率は基本HP・ダメージ・報酬に適用される。
 */
export type EnemyVariant = {
  name: string
  hpMultiplier?: number
  damageMultiplier?: number
  rewardMultiplier?: number
}

export type EnemyInstance = {
  data: EnemyData
  variants: EnemyVariant[]
  state: EnemyState
}

export type EnemyState = {
  currentHp: number
  statusEffects: ActiveStatusEffect[]
}

/** 戦闘中に敵を識別するための表示マーカー（記号と色） */
export type EnemyMarker = {
  symbol: string
  color: string
}

export const ENEMY_MARKERS: EnemyMarker[] = [
  { symbol: '■', color: '#00f0ff' },  // cyan
  { symbol: '▲', color: '#00ff66' },  // lime
  { symbol: '◆', color: '#ffff00' },  // yellow
  { symbol: '▼', color: '#ff00ff' },  // magenta
]
