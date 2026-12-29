import type { BattleState, PlayerState, RunState } from '../../types/game'
import { FLOORS } from '../../data/floors'
import { drawCandidates, isBossBattle } from './runSetup'

export type RunAction =
  | { type: 'select_encounter'; index: number }
  | { type: 'win_battle'; result: BattleState }

/** 連戦の進行（敵を選ぶ → 戦う → 次へ）を扱う。1戦の中身は battleReducer が受け持つ。 */
export function runReducer(state: RunState, action: RunAction): RunState {
  switch (action.type) {
    case 'select_encounter': {
      const encounter = state.candidates[action.index]
      if (state.phase !== 'encounter' || !encounter) return state
      return { ...state, phase: 'battle', encounter }
    }

    case 'win_battle': {
      if (state.phase !== 'battle' || action.result.phase !== 'victory') return state
      const { player, exp, gold } = action.result
      return advance({ ...state, player: carryOver(player), exp, gold, encounter: null })
    }
  }
}

/** HP と MP はそのまま持ち越し、状態異常とダイスは戦闘ごとに元へ戻す。 */
function carryOver(player: PlayerState): PlayerState {
  return {
    ...player,
    statusEffects: [],
    dice: { A: null, B: null, C: null, D: null },
  }
}

/** 次の戦闘、または次のフロアへ進める。 */
function advance(state: RunState): RunState {
  const isFloorCleared = isBossBattle(state.floorNumber, state.battleNumber)
  if (isFloorCleared && state.floorNumber === FLOORS.length) {
    return { ...state, phase: 'cleared', candidates: [] }
  }

  const floorNumber = isFloorCleared ? state.floorNumber + 1 : state.floorNumber
  const battleNumber = isFloorCleared ? 1 : state.battleNumber + 1
  return {
    ...state,
    phase: 'encounter',
    floorNumber,
    battleNumber,
    candidates: drawCandidates(floorNumber, battleNumber),
  }
}
