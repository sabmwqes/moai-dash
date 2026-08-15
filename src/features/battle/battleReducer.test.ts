import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BattleState, EnemyData } from '../../types/game'
import { createEnemyInstance } from './battleUtils'
import { battleReducer, makeBattleLog } from './battleReducer'

function createEnemyData(overrides: Partial<EnemyData> = {}): EnemyData {
  return {
    name: 'Test Enemy',
    description: 'Used by battle reducer tests.',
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

function createBattleState(overrides: Partial<BattleState> = {}): BattleState {
  const enemy = createEnemyInstance(createEnemyData())
  return {
    player: {
      maxHp: 50,
      currentHp: 50,
      maxMp: 20,
      currentMp: 20,
      statusEffects: [],
      dice: { A: null, B: null, C: null, D: null },
      skills: [],
      icon: { layers: [{ char: '🗿' }] },
    },
    enemies: [enemy],
    turnNumber: 1,
    battleNumber: 1,
    floorNumber: 1,
    exp: 0,
    gold: 0,
    phase: 'rolling',
    selectedPairing: null,
    placedActions: [],
    log: [makeBattleLog(0, 'Battle start!')],
    verboseLog: false,
    ...overrides,
  }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('battleReducer', () => {
  it('rolling フェーズで4個のダイスを振る', () => {
    vi.spyOn(Math, 'random')
      .mockReturnValueOnce(0)
      .mockReturnValueOnce(0.25)
      .mockReturnValueOnce(0.5)
      .mockReturnValueOnce(0.999)

    const next = battleReducer(createBattleState(), { type: 'roll_dice' })

    expect(next.phase).toBe('pairing')
    expect(next.player.dice).toEqual({ A: 1, B: 2, C: 3, D: 4 })
  })

  it('現在のフェーズで許可されない操作は状態を変更しない', () => {
    const state = createBattleState()

    expect(battleReducer(state, { type: 'resolve_turn' })).toBe(state)
    expect(battleReducer(state, { type: 'select_pairing', pairing: 'AB-CD' })).toBe(state)
  })

  it('敵を倒したときに勝利へ遷移して報酬を加算する', () => {
    const enemyData = createEnemyData({ hp: 5, exp: 12, gold: 7 })
    const state = createBattleState({
      enemies: [createEnemyInstance(enemyData)],
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      player: {
        ...createBattleState().player,
        dice: { A: 1, B: 1, C: 1, D: 1 },
      },
    })

    const next = battleReducer(state, { type: 'resolve_turn' })

    expect(next.phase).toBe('victory')
    expect(next.enemies[0].state.currentHp).toBe(0)
    expect(next.exp).toBe(12)
    expect(next.gold).toBe(7)
    expect(next.placedActions).toEqual([])
  })

  it('選んだ出目にある敵のダメージと状態異常をプレイヤーへ適用する', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const enemy = createEnemyInstance(createEnemyData())
    const state = createBattleState({
      enemies: [enemy],
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      player: {
        ...createBattleState().player,
        currentHp: 20,
        dice: { A: 1, B: 1, C: 2, D: 2 },
      },
      placedActions: [{
        enemyIndex: 0,
        targetSum: 2,
        action: {
          actions: [
            { kind: 'damage', value: 7 },
            { kind: 'status', statusId: 'burn', value: 3 },
          ],
        },
      }],
    })

    const next = battleReducer(state, { type: 'resolve_turn' })

    expect(next.phase).toBe('rolling')
    expect(next.player.currentHp).toBe(13)
    expect(next.player.statusEffects).toEqual([{ id: 'burn', value: 3 }])
    expect(next.player.dice).toEqual({ A: null, B: null, C: null, D: null })
  })

  it('プレイヤーの攻撃で倒した敵はそのターンに行動しない', () => {
    const enemy = createEnemyInstance(createEnemyData({ hp: 5 }))
    const state = createBattleState({
      enemies: [enemy],
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      player: {
        ...createBattleState().player,
        dice: { A: 1, B: 1, C: 2, D: 2 },
      },
      placedActions: [{
        enemyIndex: 0,
        targetSum: 2,
        action: { actions: [{ kind: 'damage', value: 7 }] },
      }],
    })

    const next = battleReducer(state, { type: 'resolve_turn' })

    expect(next.phase).toBe('victory')
    expect(next.player.currentHp).toBe(50)
  })

  it('同じ出目を2つ選んだ場合は敵行動も2回発動する', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const enemy = createEnemyInstance(createEnemyData())
    const state = createBattleState({
      enemies: [enemy],
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      player: {
        ...createBattleState().player,
        dice: { A: 1, B: 1, C: 1, D: 1 },
      },
      placedActions: [{
        enemyIndex: 0,
        targetSum: 2,
        action: { actions: [{ kind: 'damage', value: 7 }] },
      }],
    })

    const next = battleReducer(state, { type: 'resolve_turn' })

    expect(next.player.currentHp).toBe(36)
  })

  it('次のターンには次の敵行動パターンを配置する', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const enemy = createEnemyInstance(createEnemyData({
      actions: [
        [{ actions: [{ kind: 'damage', value: 1 }] }],
        [{ actions: [{ kind: 'damage', value: 2 }] }],
      ],
    }))
    const state = createBattleState({
      enemies: [enemy],
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      player: {
        ...createBattleState().player,
        dice: { A: 1, B: 1, C: 1, D: 1 },
      },
    })

    const next = battleReducer(state, { type: 'resolve_turn' })

    expect(next.turnNumber).toBe(2)
    expect(next.placedActions[0].action.actions).toEqual([
      { kind: 'damage', value: 2 },
    ])
  })
})
