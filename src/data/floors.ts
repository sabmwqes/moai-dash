import { ENEMY_REGISTRY, type EnemyId } from './enemies'

// ─────────────────────────────────────────────────────────────────────────────
// Floors — フロアごとの戦闘と、敵編成の候補
//
// battles の並びが戦う順番で、1つの戦闘につき lineups から2つを抽選して候補にする。
// 最後の boss だけは候補がなく、必ずこの編成と戦う。
// ─────────────────────────────────────────────────────────────────────────────

/** 並びの先頭が、プレイヤーに最も近い敵になる（1〜4体） */
type Lineup = EnemyId[]

export type FloorDef = {
  battles: Lineup[][]
  boss: Lineup
}

/** 編成は仮。勝ったあとの強化や回復の仕組みが決まったら調整する。 */
export const FLOORS: FloorDef[] = [
  {
    battles: [
      [['red_moai'], ['blue_moai']],
      [['red_moai', 'red_moai'], ['blue_moai', 'red_moai'], ['blue_moai', 'blue_moai']],
      [['red_moai', 'red_moai'], ['blue_moai', 'blue_moai'], ['red_moai', 'blue_moai', 'red_moai']],
    ],
    boss: ['big_moai'],
  },
]

/** 4体の配置と、すべての状態異常を確認するための編成。試すときは FLOORS の battles に入れる。 */
export const TEST_LINEUP: Lineup = ['red_moai', 'blue_moai', 'test_moai', 'red_moai']

export function getLineupEnemies(lineup: Lineup) {
  return lineup.map((id) => ENEMY_REGISTRY[id])
}
