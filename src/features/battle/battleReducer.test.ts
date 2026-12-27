import { afterEach, describe, expect, it, vi } from 'vitest'
import type {
  ActiveStatusEffect,
  BattleState,
  EnemyAction,
  EnemyData,
  PlacedEnemyAction,
} from '../../types/game'
import { createEnemyInstance } from './battleUtils'
import { battleReducer } from './battleReducer'
import { makeBattleLog, planPlayerAttacks } from './battleTurn'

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
    targetIndex: null,
    placedActions: [],
    frozenSums: [],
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
    // 7ダメージに加えて、付いたばかりの Burn もターン終了時に発動する
    expect(next.player.currentHp).toBe(10)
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

// ─── 複数の敵と状態異常 ──────────────────────────────────────

type FightOptions = {
  /** 敵ごとの HP と状態異常 */
  enemies?: { hp?: number; effects?: ActiveStatusEffect[] }[]
  playerHp?: number
  playerEffects?: ActiveStatusEffect[]
  /** AB と CD の合計。省略時は 4 と 4（基礎ダメージ4が2回） */
  dice?: BattleState['player']['dice']
  placedActions?: PlacedEnemyAction[]
  targetIndex?: number | null
  frozenSums?: BattleState['frozenSums']
}

/** ダイスを振り終え、AB-CD を選んだ直後の状態を作る。 */
function createFight(options: FightOptions = {}): BattleState {
  const base = createBattleState()
  const enemies = (options.enemies ?? [{}]).map(({ hp = 100, effects = [] }) => (
    createEnemyInstance(createEnemyData({ hp, initialStatusEffects: effects }))
  ))
  return {
    ...base,
    enemies,
    phase: 'pairing',
    selectedPairing: 'AB-CD',
    targetIndex: options.targetIndex ?? null,
    placedActions: options.placedActions ?? [],
    frozenSums: options.frozenSums ?? [],
    player: {
      ...base.player,
      currentHp: options.playerHp ?? 50,
      statusEffects: options.playerEffects ?? [],
      dice: options.dice ?? { A: 2, B: 2, C: 2, D: 2 },
    },
  }
}

/** 出目2と8を作るダイス。どちらも基礎ダメージは10。 */
const DICE_2_AND_8 = { A: 1, B: 1, C: 4, D: 4 } as const

function place(enemyIndex: number, targetSum: PlacedEnemyAction['targetSum'], ...actions: EnemyAction[]) {
  return { enemyIndex, targetSum, action: { actions } }
}

const resolve = (state: BattleState) => battleReducer(state, { type: 'resolve_turn' })
const enemyHps = (state: BattleState) => state.enemies.map((enemy) => enemy.state.currentHp)

describe('攻撃対象', () => {
  it('選んでいなければ先頭の生存敵を狙う', () => {
    expect(enemyHps(resolve(createFight({ enemies: [{}, {}] })))).toEqual([92, 100])
  })

  it('選んだ敵を狙い、次のターンも対象を維持する', () => {
    const state = battleReducer(
      createFight({ enemies: [{}, {}] }),
      { type: 'select_target', enemyIndex: 1 },
    )
    const next = resolve(state)

    expect(enemyHps(next)).toEqual([100, 92])
    expect(next.targetIndex).toBe(1)
  })

  it('1回目で対象を倒したら余剰は捨て、2回目は先頭の生存敵へ向ける', () => {
    const next = resolve(createFight({
      enemies: [{}, { hp: 3 }],
      dice: DICE_2_AND_8,
      targetIndex: 1,
    }))

    expect(enemyHps(next)).toEqual([90, 0])
    expect(next.targetIndex).toBeNull()
  })

  it('倒れた敵・存在しない敵・決着後には対象を変えられない', () => {
    const state = createFight({ enemies: [{}, {}] })
    state.enemies[1].state.currentHp = 0
    const finished: BattleState = { ...createFight({ enemies: [{}, {}] }), phase: 'victory' }

    expect(battleReducer(state, { type: 'select_target', enemyIndex: 1 })).toBe(state)
    expect(battleReducer(state, { type: 'select_target', enemyIndex: 9 })).toBe(state)
    expect(battleReducer(finished, { type: 'select_target', enemyIndex: 1 })).toBe(finished)
  })

  it('予測した攻撃と、実際に解決した結果が一致する', () => {
    const state = createFight({
      enemies: [{ hp: 3 }, { effects: [{ id: 'shield', value: 30 }] }],
      dice: DICE_2_AND_8,
    })
    const attacks = planPlayerAttacks(state, 'AB-CD')

    expect(attacks.map(({ targetIndex, damage }) => [targetIndex, damage.value])).toEqual([[0, 10], [1, 7]])
    expect(enemyHps(resolve(state))).toEqual([0, 93])
  })
})

describe('出目の軽減・無効化', () => {
  it('その出目で攻撃された持ち主だけを守る', () => {
    const placedActions = [
      place(0, 2, { kind: 'reduce', factor: 0.3 }),
      place(1, 8, { kind: 'nullify' }),
    ]
    const enemies = [{}, {}]

    // 敵0は出目2だけを軽減する。敵1の無効化は敵0を守らない
    expect(enemyHps(resolve(createFight({ enemies, placedActions, dice: DICE_2_AND_8 })))).toEqual([87, 100])
    expect(enemyHps(resolve(createFight({ enemies, placedActions, dice: DICE_2_AND_8, targetIndex: 1 }))))
      .toEqual([100, 90])
  })
})

describe('ターン終了時の状態異常', () => {
  it('Burn は毎ターン発動し、自然には減らない', () => {
    const next = resolve(createFight({ playerEffects: [{ id: 'burn', value: 3 }] }))

    expect(next.player.currentHp).toBe(47)
    expect(next.player.statusEffects).toEqual([{ id: 'burn', value: 3 }])
  })

  it('Burn で相打ちになったら敗北', () => {
    const next = resolve(createFight({
      enemies: [{ hp: 10, effects: [{ id: 'burn', value: 5 }] }],
      playerHp: 5,
      playerEffects: [{ id: 'burn', value: 5 }],
    }))

    expect(enemyHps(next)).toEqual([0])
    expect(next.phase).toBe('defeat')
    expect(next.gold).toBe(0)
  })

  it('攻撃で決着したら、その後の Burn は発動しない', () => {
    const next = resolve(createFight({
      enemies: [{ hp: 5 }],
      playerHp: 1,
      playerEffects: [{ id: 'burn', value: 5 }],
    }))

    expect(next.phase).toBe('victory')
    expect(next.player.currentHp).toBe(1)
  })

  it('Regen は回復後に半減し、Regen+ は減らない。回復は最大HPまで', () => {
    const effects: ActiveStatusEffect[] = [{ id: 'regen', value: 7 }, { id: 'regen_plus', value: 2 }]

    const healed = resolve(createFight({ playerHp: 20, playerEffects: effects }))
    expect(healed.player.currentHp).toBe(29)
    expect(healed.player.statusEffects).toEqual([{ id: 'regen', value: 3 }, { id: 'regen_plus', value: 2 }])

    const full = resolve(createFight({ playerEffects: [{ id: 'regen', value: 1 }] }))
    expect(full.player.currentHp).toBe(50)
    expect(full.player.statusEffects).toEqual([])
  })

  it('戦闘開始時から持つ残りターンは1ターン目から減り、途中で付いたものは次のターンから減る', () => {
    const next = resolve(createFight({
      playerEffects: [{ id: 'garlic', value: 2 }],
      placedActions: [place(0, 4, { kind: 'status', statusId: 'carat', value: 1 })],
    }))

    // 出目4が2回発動するため、Carat は 1 + 1 = 2
    expect(next.player.statusEffects).toEqual([
      { id: 'garlic', value: 1 },
      { id: 'carat', value: 2, appliedTurn: 1 },
    ])
  })
})

describe('設計資料の例（ターン3に Burn 3・Invincible 1・Freeze 1 を受ける）', () => {
  it('Freeze は防がれ、Burn のダメージはターン5の終了時から入る', () => {
    const turn3 = {
      ...createFight({
        dice: { A: 1, B: 1, C: 2, D: 2 },
        placedActions: [place(0, 2,
          { kind: 'status', statusId: 'burn', value: 3 },
          { kind: 'status', statusId: 'invincible', value: 1 },
          { kind: 'status', statusId: 'freeze', value: 1 },
        )],
      }),
      turnNumber: 3,
    }
    // 敵の行動が混ざらないよう、毎ターン配置を空にして進める
    const advance = (state: BattleState) => resolve({
      ...state,
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      placedActions: [],
      player: { ...state.player, dice: { A: 2, B: 2, C: 2, D: 2 } },
    })

    const turn4 = resolve(turn3)
    expect(turn4.player.statusEffects.map(({ id }) => id)).toEqual(['burn', 'invincible'])
    expect(turn4.player.currentHp).toBe(50)

    const turn5 = advance(turn4)
    expect(turn5.player.statusEffects.map(({ id }) => id)).toEqual(['burn'])
    expect(turn5.player.currentHp).toBe(50)

    expect(advance(turn5).player.currentHp).toBe(47)
  })
})

describe('Freeze', () => {
  it('凍った出目への自分の攻撃だけが不発になり、敵の行動は発動する', () => {
    const next = resolve(createFight({
      dice: DICE_2_AND_8,
      frozenSums: [2],
      placedActions: [place(0, 2, { kind: 'damage', value: 7 })],
    }))

    expect(enemyHps(next)).toEqual([90])
    expect(next.player.currentHp).toBe(43)
  })

  it('受けた次のターンに効果量と同じ個数の出目が凍り、1ターンで解除される', () => {
    const next = resolve(createFight({
      placedActions: [place(0, 4, { kind: 'status', statusId: 'freeze', value: 1 })],
    }))
    expect(next.player.statusEffects).toEqual([{ id: 'freeze', value: 2 }])
    expect(next.frozenSums).toHaveLength(2)

    const after = resolve({
      ...next,
      phase: 'pairing',
      selectedPairing: 'AB-CD',
      placedActions: [],
      player: { ...next.player, dice: { A: 2, B: 2, C: 2, D: 2 } },
    })
    expect(after.player.statusEffects).toEqual([])
    expect(after.frozenSums).toEqual([])
  })

  it('効いているターンに新しく付いた分は、次のターンに残す', () => {
    const next = resolve(createFight({
      dice: { A: 1, B: 1, C: 2, D: 2 },
      playerEffects: [{ id: 'freeze', value: 3 }],
      placedActions: [place(0, 2, { kind: 'status', statusId: 'freeze', value: 1 })],
    }))

    expect(next.player.statusEffects).toEqual([{ id: 'freeze', value: 1 }])
    expect(next.frozenSums).toHaveLength(1)
  })
})

describe('Radioactive と自分への付与', () => {
  it('100に達した瞬間にHPが0になる', () => {
    const next = resolve(createFight({
      dice: { A: 1, B: 1, C: 2, D: 2 },
      playerEffects: [{ id: 'radioactive', value: 95 }],
      placedActions: [place(0, 2, { kind: 'status', statusId: 'radioactive', value: 5 })],
    }))

    expect(next.player.currentHp).toBe(0)
    expect(next.phase).toBe('defeat')
  })

  it('target が self の効果は、行動した敵自身に付く', () => {
    const next = resolve(createFight({
      enemies: [{}, {}],
      dice: { A: 1, B: 1, C: 2, D: 2 },
      placedActions: [place(1, 2, { kind: 'status', statusId: 'shield', value: 20, target: 'self' })],
    }))

    expect(next.player.statusEffects).toEqual([])
    expect(next.enemies.map((enemy) => enemy.state.statusEffects)).toEqual([[], [{ id: 'shield', value: 20 }]])
  })
})

describe('状態の不変性', () => {
  it('ターンを解決しても、元の状態を書き換えない', () => {
    const state = createFight({
      enemies: [{ effects: [{ id: 'burn', value: 2 }] }, {}],
      playerEffects: [{ id: 'garlic', value: 1 }, { id: 'freeze', value: 1 }],
      placedActions: [place(0, 4, { kind: 'status', statusId: 'burn', value: 1 })],
    })
    const before = structuredClone(state)

    resolve(state)

    expect(state).toEqual(before)
  })
})
