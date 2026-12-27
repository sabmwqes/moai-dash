import { describe, expect, it } from 'vitest'
import type { ActiveStatusEffect, EnemyAction } from '../../types/game'
import { calculateAttackDamage, calculateFixedDamage } from './battleDamage'

function attack(
  base: number,
  attackerEffects: ActiveStatusEffect[] = [],
  defenderEffects: ActiveStatusEffect[] = [],
  guards: EnemyAction[] = [],
): number {
  return calculateAttackDamage({ base, attackerEffects, defenderEffects, guards }).value
}

describe('通常攻撃のダメージ', () => {
  it('補正がなければ基礎値のまま', () => {
    expect(attack(10)).toBe(10)
  })

  it('Strength と Shield は1%単位で効き、最後に切り捨てる', () => {
    expect(attack(10, [{ id: 'strength', value: 25 }])).toBe(12)
    expect(attack(10, [], [{ id: 'shield', value: 25 }])).toBe(7)
    expect(attack(2, [], [{ id: 'shield', value: 60 }])).toBe(0)
  })

  it('割り切れる計算が、浮動小数の誤差で1減らない', () => {
    expect(attack(100, [{ id: 'strength', value: 15 }])).toBe(115)
  })

  it('Shield の軽減は100%までで、回復にはならない', () => {
    expect(attack(10, [], [{ id: 'shield', value: 150 }])).toBe(0)
  })

  it('双方に Garlic があれば4倍', () => {
    const garlic: ActiveStatusEffect[] = [{ id: 'garlic', value: 1 }]
    expect(attack(10, garlic)).toBe(20)
    expect(attack(10, garlic, garlic)).toBe(40)
  })

  it('出目の軽減は掛け算し、無効化があれば0', () => {
    const half: EnemyAction = { kind: 'reduce', factor: 0.5 }
    expect(attack(10, [], [], [half, half])).toBe(2)
    expect(attack(10, [], [], [half, { kind: 'nullify' }])).toBe(0)
  })

  it('Carat は正のダメージを1に抑え、0は0のまま。Invincible は0を優先する', () => {
    const carat: ActiveStatusEffect = { id: 'carat', value: 1 }
    expect(attack(10, [], [carat])).toBe(1)
    expect(attack(10, [], [carat, { id: 'shield', value: 100 }])).toBe(0)
    expect(attack(10, [], [carat, { id: 'invincible', value: 1 }])).toBe(0)
  })
})

describe('固定ダメージ（Burn）', () => {
  it('Carat と Invincible だけが効く', () => {
    expect(calculateFixedDamage(5, [{ id: 'shield', value: 50 }, { id: 'garlic', value: 1 }]).value).toBe(5)
    expect(calculateFixedDamage(5, [{ id: 'carat', value: 1 }]).value).toBe(1)
    expect(calculateFixedDamage(5, [{ id: 'invincible', value: 1 }]).value).toBe(0)
  })
})
