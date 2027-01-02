import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BattleState, RunState } from '../../types/game'
import { FLOORS } from '../../data/floors'
import { createInitialBattle } from '../battle/battleSetup'
import { createEnemyInstance } from '../battle/battleUtils'
import { runReducer } from './runReducer'
import { createInitialRun, drawCandidates, getBattleCount, isBossBattle } from './runSetup'

afterEach(() => vi.restoreAllMocks())

/** 選んだ戦闘に、指定した状態で勝った（または負けた）結果を作る */
function finishBattle(run: RunState, overrides: Partial<BattleState> = {}): BattleState {
  const battle = createInitialBattle(run.encounter!.enemies.map(createEnemyInstance), run)
  return { ...battle, phase: 'victory', ...overrides }
}

function winNext(run: RunState): RunState {
  const selected = runReducer(run, { type: 'select_encounter', index: 0 })
  return runReducer(selected, { type: 'win_battle', result: finishBattle(selected) })
}

describe('連戦の進行', () => {
  it('1フロア1戦目の、3つの違う候補を選ぶところから始まる', () => {
    const run = createInitialRun()

    expect(run).toMatchObject({ phase: 'encounter', floorNumber: 1, battleNumber: 1, encounter: null })
    expect(run.candidates).toHaveLength(3)
    expect(new Set(run.candidates.map((candidate) => JSON.stringify(candidate))).size).toBe(3)
  })

  it('選んだ候補と戦い、候補にない番号や戦闘中の選択は無視する', () => {
    const run = createInitialRun()
    expect(runReducer(run, { type: 'select_encounter', index: 3 })).toBe(run)

    const selected = runReducer(run, { type: 'select_encounter', index: 1 })
    expect(selected.phase).toBe('battle')
    expect(selected.encounter).toBe(run.candidates[1])
    expect(runReducer(selected, { type: 'select_encounter', index: 0 })).toBe(selected)
  })

  it('勝つと HP・GOLD・EXP を持ち越し、状態異常とダイスは元に戻る', () => {
    const run = runReducer(createInitialRun(), { type: 'select_encounter', index: 0 })
    const battle = finishBattle(run)
    const next = runReducer(run, {
      type: 'win_battle',
      result: {
        ...battle,
        gold: 13,
        exp: 25,
        player: {
          ...battle.player,
          currentHp: 31,
          statusEffects: [{ id: 'burn', value: 3 }],
          dice: { A: 1, B: 2, C: 3, D: 4 },
        },
      },
    })

    expect(next).toMatchObject({ phase: 'encounter', battleNumber: 2, gold: 13, exp: 25, encounter: null })
    expect(next.player.currentHp).toBe(31)
    expect(next.player.statusEffects).toEqual([])
    expect(next.player.dice).toEqual({ A: null, B: null, C: null, D: null })
  })

  it('決着していない戦闘や負けた戦闘では進まない', () => {
    const run = runReducer(createInitialRun(), { type: 'select_encounter', index: 0 })

    for (const phase of ['rolling', 'pairing', 'defeat'] as const) {
      expect(runReducer(run, { type: 'win_battle', result: finishBattle(run, { phase }) })).toBe(run)
    }
  })

  it('3戦に勝つとボス戦になり、最後のボスに勝つと突破になる', () => {
    let run = createInitialRun()
    for (let i = 0; i < 3; i++) run = winNext(run)

    expect(run.battleNumber).toBe(getBattleCount(1))
    expect(isBossBattle(1, run.battleNumber)).toBe(true)
    expect(run.candidates).toHaveLength(1)
    expect(run.candidates[0].enemies.some(({ kind }) => kind === 'boss')).toBe(true)

    while (run.phase !== 'cleared') run = winNext(run)
    expect(run.floorNumber).toBe(FLOORS.length)
    expect(run.candidates).toEqual([])
  })
})

describe('レア枠', () => {
  it('抽選に当たったときだけ、候補の1つがレア枠に置き換わる', () => {
    const random = vi.spyOn(Math, 'random')

    random.mockReturnValue(0)
    const hit = drawCandidates(1, 1)
    expect(hit.map(({ isRare }) => isRare)).toEqual([true, false, false])

    random.mockReturnValue(0.99)
    expect(drawCandidates(1, 1).some(({ isRare }) => isRare)).toBe(false)
  })

  it('ボス戦には出ない', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    expect(drawCandidates(1, getBattleCount(1)).map(({ isRare }) => isRare)).toEqual([false])
  })
})

describe('フロアのデータ', () => {
  it('どのフロアも3戦とボスで、候補を3つ出せて、敵は1〜4体', () => {
    FLOORS.forEach(({ battles, boss }, index) => {
      expect(battles).toHaveLength(3)
      for (const { lineups } of battles) expect(lineups.length).toBeGreaterThanOrEqual(3)
      for (const lineup of [...battles.flatMap(({ lineups, rare }) => [...lineups, rare]), boss]) {
        expect(lineup.length).toBeGreaterThanOrEqual(1)
        expect(lineup.length).toBeLessThanOrEqual(4)
      }
      expect(drawCandidates(index + 1, 1)).toHaveLength(3)
    })
  })
})
