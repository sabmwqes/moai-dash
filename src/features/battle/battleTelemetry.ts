import type { BattleState, DiceSum } from '../../types/game'
import { battleReducer, type BattleAction } from './battleReducer'
import { computeSums } from './battleUtils'

// グラフ用に、1ターンごとの結果を記録する。戦闘のルールそのものには影響しない。

export type TurnSample = {
  turn: number
  playerHp: number
  enemyHps: number[]
  /** このターンに敵全体・自分の HP が減った量（Burn を含み、回復した分は差し引く） */
  dealt: number
  taken: number
  /** このターンに作った2つの出目 */
  sums: DiceSum[]
}

export type MonitoredBattle = {
  battle: BattleState
  /** 先頭は戦闘開始時（0ターン目）の状態 */
  samples: TurnSample[]
}

export function monitorBattle(battle: BattleState): MonitoredBattle {
  return {
    battle,
    samples: [{ turn: 0, ...readHps(battle), dealt: 0, taken: 0, sums: [] }],
  }
}

/** battleReducer を包み、ターンが解決したときだけ結果を1件足す。 */
export function monitoredBattleReducer(state: MonitoredBattle, action: BattleAction): MonitoredBattle {
  const battle = battleReducer(state.battle, action)
  if (battle === state.battle) return state
  if (action.type !== 'resolve_turn' || !state.battle.selectedPairing) return { ...state, battle }

  const before = readHps(state.battle)
  const after = readHps(battle)
  const sample: TurnSample = {
    turn: state.battle.turnNumber,
    ...after,
    dealt: before.enemyHps.reduce((total, hp, i) => total + Math.max(0, hp - after.enemyHps[i]), 0),
    taken: Math.max(0, before.playerHp - after.playerHp),
    sums: computeSums(state.battle.player.dice, state.battle.selectedPairing),
  }
  return { battle, samples: [...state.samples, sample] }
}

function readHps(battle: BattleState): Pick<TurnSample, 'playerHp' | 'enemyHps'> {
  return {
    playerHp: battle.player.currentHp,
    enemyHps: battle.enemies.map((enemy) => enemy.state.currentHp),
  }
}
