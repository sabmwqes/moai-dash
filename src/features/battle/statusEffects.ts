import type { ActiveStatusEffect, StatusEffectId } from '../../types/game'
import { STATUS_REGISTRY } from '../../types/game'

/** Radioactive がこの値に達すると HP が0になる */
const RADIOACTIVE_LIMIT = 100

/** 指定した状態異常の効果量（または残りターン数）を返す。かかっていなければ0。 */
export function getStatusValue(effects: ActiveStatusEffect[], id: StatusEffectId): number {
  return effects.find((effect) => effect.id === id)?.value ?? 0
}

export function hasStatus(effects: ActiveStatusEffect[], id: StatusEffectId): boolean {
  return getStatusValue(effects, id) > 0
}

/** Radioactive の蓄積が上限に達しているか */
export function isRadioactiveLethal(effects: ActiveStatusEffect[]): boolean {
  return getStatusValue(effects, 'radioactive') >= RADIOACTIVE_LIMIT
}

/** 値を書き換えた新しい配列を返す。0以下になった効果は取り除く。 */
export function setStatusValue(
  effects: ActiveStatusEffect[],
  id: StatusEffectId,
  value: number,
): ActiveStatusEffect[] {
  if (value <= 0) return effects.filter((effect) => effect.id !== id)
  return effects.map((effect) => (effect.id === id ? { ...effect, value } : effect))
}

/**
 * 状態異常を付与する。同じ種類は値を足して1つにまとめる。
 * Invincible の間は、Invincible 自身も含めて新しい付与をすべて防ぐ（blocked: true）。
 */
export function addStatusEffect(
  effects: ActiveStatusEffect[],
  added: { id: StatusEffectId; value: number },
  turn: number,
): { effects: ActiveStatusEffect[]; blocked: boolean } {
  if (hasStatus(effects, 'invincible')) return { effects, blocked: true }
  if (added.value <= 0) return { effects, blocked: false }

  const current = getStatusValue(effects, added.id)
  if (current > 0) {
    // appliedTurn は最初に付いたときの値を残し、「付いたターンは数えない」をやり直さない
    return { effects: setStatusValue(effects, added.id, current + added.value), blocked: false }
  }

  const isTurns = STATUS_REGISTRY[added.id].valueType === 'turns'
  const effect: ActiveStatusEffect = isTurns
    ? { id: added.id, value: added.value, appliedTurn: turn }
    : { id: added.id, value: added.value }
  return { effects: [...effects, effect], blocked: false }
}

/** 残りターン型の効果を1ターン分減らす。このターンに付いた効果は減らさない。 */
export function countDownTurns(
  effects: ActiveStatusEffect[],
  turn: number,
): ActiveStatusEffect[] {
  return effects
    .map((effect) => {
      const isTurns = STATUS_REGISTRY[effect.id].valueType === 'turns'
      if (!isTurns || effect.appliedTurn === turn) return effect
      return { ...effect, value: effect.value - 1 }
    })
    .filter((effect) => effect.value > 0)
}

/** 画面に出す値。残りターン型は「2T」のように表す。 */
export function formatStatusValue(effect: ActiveStatusEffect): string {
  return STATUS_REGISTRY[effect.id].valueType === 'turns' ? `${effect.value}T` : String(effect.value)
}
