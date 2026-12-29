import { describe, expect, it } from 'vitest'
import type { ActiveStatusEffect, RunProgress } from '../../types/game'
import { ENEMY_REGISTRY } from '../../data/enemies'
import { createInitialBattle, createInitialPlayer } from './battleSetup'
import { createEnemyInstance } from './battleUtils'

function createEnemy(initialStatusEffects: ActiveStatusEffect[] = []) {
  return createEnemyInstance({ ...ENEMY_REGISTRY.red_moai, initialStatusEffects })
}

function createProgress(overrides: Partial<RunProgress> = {}): RunProgress {
  return {
    player: createInitialPlayer(),
    floorNumber: 1,
    battleNumber: 1,
    exp: 0,
    gold: 0,
    ...overrides,
  }
}

describe('戦闘の開始', () => {
  it('最初からロール待ちになり、敵の行動が置かれている', () => {
    const state = createInitialBattle([createEnemy()], createProgress())

    expect(state.phase).toBe('rolling')
    expect(state.turnNumber).toBe(1)
    expect(state.placedActions.length).toBeGreaterThan(0)
  })

  it('前の戦闘の HP・GOLD・EXP と、フロア・戦闘の番号を引き継ぐ', () => {
    const state = createInitialBattle([createEnemy()], createProgress({
      player: { ...createInitialPlayer(), currentHp: 23 },
      floorNumber: 2,
      battleNumber: 3,
      exp: 40,
      gold: 21,
    }))

    expect(state.player.currentHp).toBe(23)
    expect(state).toMatchObject({ floorNumber: 2, battleNumber: 3, exp: 40, gold: 21 })
  })

  it('初期状態の Radioactive が100なら、戦闘開始時に倒れる', () => {
    const lethal: ActiveStatusEffect[] = [{ id: 'radioactive', value: 100 }]

    const mixed = createInitialBattle([createEnemy(lethal), createEnemy()], createProgress())
    expect(mixed.enemies.map((enemy) => enemy.state.currentHp)).toEqual([0, 20])
    expect(mixed.placedActions.every(({ enemyIndex }) => enemyIndex === 1)).toBe(true)

    expect(createInitialBattle([createEnemy(lethal)], createProgress()).phase).toBe('victory')
  })
})
