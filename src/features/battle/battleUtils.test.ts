import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EnemyData } from '../../types/game'
import {
  computeSums,
  createEnemyInstance,
  placeEnemyActions,
  rollAllDice,
} from './battleUtils'

function createEnemyData(overrides: Partial<EnemyData> = {}): EnemyData {
  return {
    name: 'Test Enemy',
    description: 'Used by battle unit tests.',
    icon: { layers: [{ char: '🗿' }] },
    hp: 100,
    actions: [[{ actions: [{ kind: 'damage', value: 1 }] }]],
    exp: 10,
    gold: 5,
    rarity: 'C',
    kind: 'normal',
    ...overrides,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('ダイス計算', () => {
  it('4個のダイスから3通りの組み合わせを計算する', () => {
    const dice = { A: 1, B: 2, C: 3, D: 4 } as const

    expect(computeSums(dice, 'AB-CD')).toEqual([3, 7])
    expect(computeSums(dice, 'AC-BD')).toEqual([4, 6])
    expect(computeSums(dice, 'AD-BC')).toEqual([5, 5])
  })

  it('乱数を1から4のダイス目へ変換する', () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.25)
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0.999)

    expect(rollAllDice()).toEqual({ A: 1, B: 2, C: 3, D: 4 })
  })
})

describe('敵インスタンス生成', () => {
  it('初期状態異常を敵データと共有しない', () => {
    const initialStatusEffects = [{ id: 'burn' as const, value: 3 }]
    const enemy = createEnemyInstance(createEnemyData({ initialStatusEffects }))

    enemy.state.statusEffects[0].value = 1
    enemy.state.statusEffects.push({ id: 'freeze', value: 1 })

    expect(initialStatusEffects).toEqual([{ id: 'burn', value: 3 }])
  })
})

describe('敵行動配置', () => {
  it('指定されたターンの行動パターンを重複しない出目へ配置する', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const enemy = createEnemyInstance(createEnemyData({
      actions: [
        [{ actions: [{ kind: 'damage', value: 1 }] }],
        [
          { actions: [{ kind: 'damage', value: 2 }] },
          { actions: [{ kind: 'damage', value: 3 }] },
        ],
      ],
    }))

    const placed = placeEnemyActions([enemy], 1)

    expect(placed.map(({ targetSum }) => targetSum)).toEqual([2, 3])
    expect(placed.map(({ action }) => action.actions[0])).toEqual([
      { kind: 'damage', value: 2 },
      { kind: 'damage', value: 3 },
    ])
  })
})
