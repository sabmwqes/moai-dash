import type { ActiveStatusEffect, BattleState, DicePairing, DiceSum } from '../../types/game'
import {
  createTurnDraft,
  judgeOutcome,
  planPlayerAttacks,
  resolveEnemyActions,
  resolvePlayerAttacks,
  resolveTurnEnd,
} from './battleTurn'
import { getAllPairings } from './battleUtils'
import { getStatusValue } from './statusEffects'

export type PairingForecast = {
  pairing: DicePairing
  sums: [DiceSum, DiceSum]
  /** 敵全体・自分の HP が減る量（ターン終了時の Burn などを含む） */
  dealt: number
  taken: number
  /** このターンに倒せる敵の番号 */
  defeated: number[]
  /** このターンに自分が新しく受ける状態異常 */
  inflicted: ActiveStatusEffect[]
  isDefeat: boolean
}

/**
 * 3通りの組み合わせについて、確定した場合の結果を求める。
 * 実際のターン解決と同じ関数を使うため、表示と結果はずれない。
 */
export function forecastPairings(state: BattleState): PairingForecast[] {
  if (state.phase !== 'pairing' || state.player.dice.A === null) return []

  return getAllPairings(state.player.dice).map(({ pairing, sums }) => {
    const draft = createTurnDraft(state)
    resolvePlayerAttacks(draft, planPlayerAttacks(state, pairing))
    if (judgeOutcome(draft) === null) resolveEnemyActions(draft, state, sums)
    const inflicted = listNewEffects(state.player.statusEffects, draft.player.effects)
    if (judgeOutcome(draft) === null) resolveTurnEnd(draft, state)

    const hps = state.enemies.map((enemy) => enemy.state.currentHp)
    return {
      pairing,
      sums,
      dealt: hps.reduce((total, hp, i) => total + Math.max(0, hp - draft.enemies[i].hp), 0),
      taken: Math.max(0, state.player.currentHp - draft.player.hp),
      defeated: hps.flatMap((hp, i) => (hp > 0 && draft.enemies[i].hp <= 0 ? [i] : [])),
      inflicted,
      isDefeat: judgeOutcome(draft) === 'defeat',
    }
  })
}

function listNewEffects(
  before: ActiveStatusEffect[],
  after: ActiveStatusEffect[],
): ActiveStatusEffect[] {
  return after
    .map((effect) => ({ ...effect, value: effect.value - getStatusValue(before, effect.id) }))
    .filter(({ value }) => value > 0)
}
