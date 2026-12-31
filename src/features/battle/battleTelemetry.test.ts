import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BattleState, DiceFace, DicePairing } from '../../types/game'
import { ENEMY_REGISTRY } from '../../data/enemies'
import { forecastPairings } from './battleForecast'
import { createInitialBattle, createInitialProgress } from './battleSetup'
import { monitorBattle, monitoredBattleReducer } from './battleTelemetry'
import { createEnemyInstance } from './battleUtils'

afterEach(() => vi.restoreAllMocks())

/** ダイスを A:1 B:2 C:3 D:4 に固定し、敵の行動と凍る出目を指定した、組み合わせ待ちの状態 */
function createPairingState(override: Partial<BattleState> = {}): BattleState {
  const state = createInitialBattle([
    createEnemyInstance(ENEMY_REGISTRY.red_moai),
    createEnemyInstance(ENEMY_REGISTRY.blue_moai),
  ], createInitialProgress())
  const dice: Record<'A' | 'B' | 'C' | 'D', DiceFace> = { A: 1, B: 2, C: 3, D: 4 }
  return {
    ...state,
    phase: 'pairing',
    player: { ...state.player, dice },
    placedActions: [
      { enemyIndex: 0, targetSum: 3, action: { actions: [{ kind: 'damage', value: 5 }] } },
      {
        enemyIndex: 1,
        targetSum: 7,
        action: { actions: [{ kind: 'damage', value: 5 }, { kind: 'status', statusId: 'freeze', value: 2 }] },
      },
    ],
    frozenSums: [],
    ...override,
  }
}

describe('ターンごとの記録', () => {
  it('ターンが解決したときだけ、HP とダメージと出目を1件足す', () => {
    let state = monitorBattle(createPairingState())
    expect(state.samples).toHaveLength(1)

    state = monitoredBattleReducer(state, { type: 'select_pairing', pairing: 'AB-CD' })
    expect(state.samples).toHaveLength(1)

    state = monitoredBattleReducer(state, { type: 'resolve_turn' })
    expect(state.samples).toHaveLength(2)
    expect(state.samples[1]).toEqual({
      turn: 1,
      playerHp: 40,
      enemyHps: [8, 20],
      dealt: 12,
      taken: 10,
      sums: [3, 7],
    })
  })

  it('何も起きない操作では、同じ状態を返す', () => {
    const state = monitorBattle(createPairingState())
    expect(monitoredBattleReducer(state, { type: 'resolve_turn' })).toBe(state)
    expect(monitoredBattleReducer(state, { type: 'roll_dice' })).toBe(state)
  })
})

describe('組み合わせの予測', () => {
  it('3通りとも、実際に確定した結果と一致する', () => {
    const state = createPairingState({ frozenSums: [5] })
    for (const forecast of forecastPairings(state)) {
      const selected = { ...state, selectedPairing: forecast.pairing }
      const { samples } = monitoredBattleReducer(monitorBattle(selected), { type: 'resolve_turn' })
      expect(samples[1]).toMatchObject({
        dealt: forecast.dealt,
        taken: forecast.taken,
        sums: forecast.sums,
      })
    }
  })

  it('新しく受ける状態異常と、倒せる敵が分かる', () => {
    const state = createPairingState()
    state.enemies[0].state.currentHp = 6
    const forecasts = forecastPairings(state)
    const find = (pairing: DicePairing) => forecasts.find((forecast) => forecast.pairing === pairing)

    expect(find('AB-CD')).toMatchObject({ defeated: [0], inflicted: [{ id: 'freeze', value: 2 }] })
    expect(find('AD-BC')).toMatchObject({ taken: 0, inflicted: [], isDefeat: false })
  })

  it('ターン終了時の Burn で倒れる場合も、敗北と分かる', () => {
    const state = createPairingState()
    state.player.currentHp = 3
    state.player.statusEffects = [{ id: 'burn', value: 3 }]
    expect(forecastPairings(state).every(({ isDefeat }) => isDefeat)).toBe(true)
  })

  it('ダイスを振る前は、予測を出さない', () => {
    expect(forecastPairings(createPairingState({ phase: 'rolling' }))).toEqual([])
  })
})
