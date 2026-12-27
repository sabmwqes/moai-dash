import type { ActiveStatusEffect, EnemyAction } from '../../types/game'
import { getStatusValue, hasStatus } from './statusEffects'

export type DamageResult = {
  value: number
  /** 計算の内訳。補正がなければ空。詳細ログに使う。 */
  steps: string[]
}

type AttackParams = {
  base: number
  attackerEffects: ActiveStatusEffect[]
  defenderEffects: ActiveStatusEffect[]
  /** 攻撃された出目に防御側が置いている行動。軽減と無効化だけを使う。 */
  guards?: EnemyAction[]
}

/**
 * 通常攻撃のダメージを計算する。
 *
 * 基礎値 × 攻撃側 Strength × 攻撃側 Garlic × 防御側 Shield × 防御側 Garlic × 出目の軽減
 * → 端数切り捨て → Carat → Invincible / 出目の無効化
 */
export function calculateAttackDamage({
  base,
  attackerEffects,
  defenderEffects,
  guards = [],
}: AttackParams): DamageResult {
  const steps: string[] = []
  let raw = base

  const multiply = (rate: number, label: string) => {
    raw *= rate
    steps.push(`x${formatRate(rate)} ${label}`)
  }

  const strength = getStatusValue(attackerEffects, 'strength')
  if (strength > 0) multiply((100 + strength) / 100, 'Strength')
  if (hasStatus(attackerEffects, 'garlic')) multiply(2, 'Garlic')

  const shield = Math.min(getStatusValue(defenderEffects, 'shield'), 100)
  if (shield > 0) multiply((100 - shield) / 100, 'Shield')
  if (hasStatus(defenderEffects, 'garlic')) multiply(2, 'Garlic (target)')

  for (const guard of guards) {
    if (guard.kind === 'reduce') multiply(guard.factor, 'Guard')
  }

  // 100 * 1.15 = 114.999... のような浮動小数の誤差で1減らないよう、ごくわずかに足してから切り捨てる
  const floored = Math.floor(raw + 1e-9)
  const limited = applyDamageLimits(floored, defenderEffects)
  steps.push(...limited.steps)

  if (guards.some((guard) => guard.kind === 'nullify')) {
    return { value: 0, steps: [...steps, 'Nullified'] }
  }
  return { value: limited.value, steps }
}

/** Burn のような固定ダメージ。Carat と Invincible だけが効く。 */
export function calculateFixedDamage(
  base: number,
  defenderEffects: ActiveStatusEffect[],
): DamageResult {
  return applyDamageLimits(base, defenderEffects)
}

function applyDamageLimits(damage: number, defenderEffects: ActiveStatusEffect[]): DamageResult {
  if (hasStatus(defenderEffects, 'invincible')) return { value: 0, steps: ['Invincible'] }
  if (hasStatus(defenderEffects, 'carat') && damage > 1) return { value: 1, steps: ['Carat'] }
  return { value: damage, steps: [] }
}

function formatRate(rate: number): string {
  return String(Math.round(rate * 100) / 100)
}
