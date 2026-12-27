import { describe, expect, it } from 'vitest'
import type { ActiveStatusEffect } from '../../types/game'
import { ENEMY_REGISTRY } from '../../data/enemies'
import { BATTLE_LINEUP, createInitialBattle } from './battleSetup'
import { createEnemyInstance } from './battleUtils'

function createEnemy(initialStatusEffects: ActiveStatusEffect[] = []) {
  return createEnemyInstance({ ...ENEMY_REGISTRY.red_moai, initialStatusEffects })
}

describe('戦闘の開始', () => {
  it('編成は1〜4体で、最初からロール待ちになる', () => {
    const state = createInitialBattle()

    expect(BATTLE_LINEUP.length).toBeGreaterThanOrEqual(1)
    expect(BATTLE_LINEUP.length).toBeLessThanOrEqual(4)
    expect(state.phase).toBe('rolling')
    expect(state.placedActions.length).toBeGreaterThan(0)
  })

  it('初期状態の Radioactive が100なら、戦闘開始時に倒れる', () => {
    const lethal: ActiveStatusEffect[] = [{ id: 'radioactive', value: 100 }]

    const mixed = createInitialBattle([createEnemy(lethal), createEnemy()])
    expect(mixed.enemies.map((enemy) => enemy.state.currentHp)).toEqual([0, 20])
    expect(mixed.placedActions.every(({ enemyIndex }) => enemyIndex === 1)).toBe(true)

    expect(createInitialBattle([createEnemy(lethal)]).phase).toBe('victory')
  })
})
