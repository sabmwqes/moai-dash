// ============================================================
// 連戦（ラン）の型
// ============================================================

import type { EnemyData } from './enemy'
import type { PlayerState } from './player'

export type RunPhase =
  | 'encounter'   // 次に戦う敵を候補から選ぶ
  | 'battle'      // 戦闘中
  | 'cleared'     // 用意されているフロアをすべて突破した

/** 1回の戦闘の敵編成。並びの先頭が、プレイヤーに最も近い敵になる（1〜4体）。 */
export type Encounter = {
  enemies: EnemyData[]
  /** たまに出る、少し強くて報酬の多い編成 */
  isRare: boolean
}

/** 戦闘をまたいで持ち越すもの */
export type RunProgress = {
  player: PlayerState
  floorNumber: number
  /** フロア内で何戦目か（1から数える） */
  battleNumber: number
  exp: number
  gold: number
}

export type RunState = RunProgress & {
  phase: RunPhase
  /** 次の戦闘の候補。ボス戦では1つだけになる。 */
  candidates: Encounter[]
  /** 選んだ戦闘。選ぶ前は null */
  encounter: Encounter | null
}
