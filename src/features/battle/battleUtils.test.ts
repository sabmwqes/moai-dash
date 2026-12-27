import { afterEach, describe, expect, it, vi } from 'vitest'
import type { EnemyData, EnemyDiceAction } from '../../types/game'
import {
  computeSums,
  createEnemyInstance,
  drawFrozenSums,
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
  const attacks = (count: number): EnemyDiceAction[] => (
    Array.from({ length: count }, (_, value) => ({ actions: [{ kind: 'damage', value }] }))
  )

  it('4体が3行動ずつ持っていても全員の行動を置き、同じ敵の中では重ねない', () => {
    const enemies = Array.from({ length: 4 }, () => (
      createEnemyInstance(createEnemyData({ actions: [attacks(3)] }))
    ))

    const placed = placeEnemyActions(enemies, 0)

    for (let enemyIndex = 0; enemyIndex < 4; enemyIndex++) {
      const sums = placed.filter((p) => p.enemyIndex === enemyIndex).map((p) => p.targetSum)
      expect(new Set(sums).size).toBe(3)
    }
  })

  it('1体の行動が7個を超えたら7個だけ使う', () => {
    const enemy = createEnemyInstance(createEnemyData({ actions: [attacks(9)] }))
    expect(placeEnemyActions([enemy], 0)).toHaveLength(7)
  })

  it('重み0の出目には置かず、置ける出目がなければ見送る', () => {
    const only5 = { 2: 0, 3: 0, 4: 0, 5: 1, 6: 0, 7: 0, 8: 0 }
    const enemy = createEnemyInstance(createEnemyData({
      actions: [attacks(2).map((action) => ({ ...action, weights: only5 }))],
    }))

    expect(placeEnemyActions([enemy], 0).map((p) => p.targetSum)).toEqual([5])
  })

  it('Freeze の効果量だけ敵の行動を減らし、行動数を超えても0で止める', () => {
    const countWithFreeze = (value: number) => placeEnemyActions([createEnemyInstance(createEnemyData({
      actions: [attacks(3)],
      initialStatusEffects: [{ id: 'freeze', value }],
    }))], 0).length

    expect(countWithFreeze(2)).toBe(1)
    expect(countWithFreeze(5)).toBe(0)
  })

  it('倒れた敵の行動は置かない', () => {
    const enemy = createEnemyInstance(createEnemyData())
    enemy.state.currentHp = 0
    expect(placeEnemyActions([enemy], 0)).toEqual([])
  })
})

describe('凍る出目の抽選', () => {
  it('効果量と同じ個数を重複なしで選び、7個で止める', () => {
    expect(new Set(drawFrozenSums(3)).size).toBe(3)
    expect(drawFrozenSums(0)).toEqual([])
    expect(drawFrozenSums(10)).toEqual([2, 3, 4, 5, 6, 7, 8])
  })
})
