import type {
  DiceFace,
  DicePairing,
  DiceState,
  DiceSum,
  EnemyDiceAction,
  EnemyData,
  EnemyInstance,
  PlacedEnemyAction,
} from '../../types/game'
import { getStatusValue } from './statusEffects'

export const ALL_SUMS: DiceSum[] = [2, 3, 4, 5, 6, 7, 8]

/** Create a fresh EnemyInstance from EnemyData, applying initialStatusEffects if present */
export function createEnemyInstance(data: EnemyData): EnemyInstance {
  return {
    data,
    variants: [],
    state: {
      currentHp: data.hp,
      statusEffects: data.initialStatusEffects
        ? data.initialStatusEffects.map((effect) => ({ ...effect }))
        : [],
    },
  }
}

/** Roll a single die (1-4) */
export function rollDie(): DiceFace {
  return (Math.floor(Math.random() * 4) + 1) as DiceFace
}

/** Roll all four dice */
export function rollAllDice(): DiceState {
  return { A: rollDie(), B: rollDie(), C: rollDie(), D: rollDie() }
}

/** Compute the two sums for a given pairing */
export function computeSums(
  dice: DiceState,
  pairing: DicePairing,
): [DiceSum, DiceSum] {
  const d = dice as Record<string, number>
  switch (pairing) {
    case 'AB-CD': return [(d.A + d.B) as DiceSum, (d.C + d.D) as DiceSum]
    case 'AC-BD': return [(d.A + d.C) as DiceSum, (d.B + d.D) as DiceSum]
    case 'AD-BC': return [(d.A + d.D) as DiceSum, (d.B + d.C) as DiceSum]
  }
}

/** Given dice state, return all 3 pairing options with their sums */
export function getAllPairings(dice: DiceState) {
  const pairings: DicePairing[] = ['AB-CD', 'AC-BD', 'AD-BC']
  return pairings.map((p) => ({
    pairing: p,
    sums: computeSums(dice, p),
  }))
}

/** 配列から count 個を等確率で選ぶ。選んだものは元の順番のまま返す。 */
export function pickRandomInOrder<T>(items: readonly T[], count: number): T[] {
  const rest = items.map((_, index) => index)
  const picked: number[] = []
  while (picked.length < count && rest.length > 0) {
    const [index] = rest.splice(Math.floor(Math.random() * rest.length), 1)
    picked.push(index)
  }
  return picked.sort((a, b) => a - b).map((index) => items[index])
}

/** Freeze の効果量と同じ個数だけ、凍る出目を抽選する */
export function drawFrozenSums(freezeValue: number): DiceSum[] {
  return pickRandomInOrder(ALL_SUMS, freezeValue)
}

/**
 * 生存している敵の、このターンの行動を出目へ配置する。
 * 同じ敵の行動同士は重ならないが、別の敵の行動とは同じ出目に重なってよい。
 */
export function placeEnemyActions(
  enemies: EnemyInstance[],
  turnIndex: number,
): PlacedEnemyAction[] {
  return enemies.flatMap((enemy, enemyIndex) => {
    if (enemy.state.currentHp <= 0) return []

    const pattern = enemy.data.actions[turnIndex % enemy.data.actions.length]
    const freeze = getStatusValue(enemy.state.statusEffects, 'freeze')
    const unfrozen = pickRandomInOrder(pattern, pattern.length - freeze)
    // 出目は7つしかないため、多すぎる行動は使う分だけを抽選する
    const actions = pickRandomInOrder(unfrozen, ALL_SUMS.length)

    const placed: PlacedEnemyAction[] = []
    for (const action of actions) {
      const usedSums = placed.map(({ targetSum }) => targetSum)
      const targetSum = pickTargetSum(action, usedSums)
      if (targetSum !== null) placed.push({ enemyIndex, action, targetSum })
    }
    return placed
  })
}

/** 重みに従って出目を1つ選ぶ。置ける出目が残っていなければ null（そのターンは見送る）。 */
function pickTargetSum(action: EnemyDiceAction, usedSums: DiceSum[]): DiceSum | null {
  const candidates = ALL_SUMS
    .filter((sum) => !usedSums.includes(sum))
    .map((sum) => ({ sum, weight: action.weights?.[sum] ?? 1 }))
    .filter(({ weight }) => Number.isFinite(weight) && weight > 0)
  if (candidates.length === 0) return null

  const total = candidates.reduce((sum, { weight }) => sum + weight, 0)
  let r = Math.random() * total
  for (const { sum, weight } of candidates) {
    r -= weight
    if (r < 0) return sum
  }
  return candidates[candidates.length - 1].sum
}

/** 次に攻撃する敵の番号。選んだ敵が倒れていれば先頭の生存敵、全滅していれば -1。 */
export function resolveTargetIndex(enemyHps: number[], targetIndex: number | null): number {
  if (targetIndex !== null && enemyHps[targetIndex] > 0) return targetIndex
  return enemyHps.findIndex((hp) => hp > 0)
}

/** Get HP bar color based on ratio */
export function hpBarColor(current: number, max: number): string {
  const ratio = current / max
  if (ratio > 0.5) return '#00ff66'  // green
  if (ratio > 0.25) return '#ffff00' // yellow
  return '#ff3d00'                    // red
}
