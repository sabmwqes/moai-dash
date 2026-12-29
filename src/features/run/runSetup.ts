import type { Encounter, RunState } from '../../types/game'
import { FLOORS, getLineupEnemies } from '../../data/floors'
import { createInitialPlayer } from '../battle/battleSetup'
import { pickRandomInOrder } from '../battle/battleUtils'

/** 1回の戦闘で選べる候補の数 */
export const CANDIDATE_COUNT = 2

/** フロアの戦闘数。通常の戦闘に、最後のボス戦を足した数 */
export function getBattleCount(floorNumber: number): number {
  return FLOORS[floorNumber - 1].battles.length + 1
}

export function isBossBattle(floorNumber: number, battleNumber: number): boolean {
  return battleNumber === getBattleCount(floorNumber)
}

/** 次の戦闘の候補を抽選する。ボス戦は必ず1つに決まる。 */
export function drawCandidates(floorNumber: number, battleNumber: number): Encounter[] {
  const floor = FLOORS[floorNumber - 1]
  const lineups = isBossBattle(floorNumber, battleNumber)
    ? [floor.boss]
    : pickRandomInOrder(floor.battles[battleNumber - 1], CANDIDATE_COUNT)
  return lineups.map((lineup) => ({ enemies: getLineupEnemies(lineup) }))
}

export function createInitialRun(): RunState {
  return {
    phase: 'encounter',
    player: createInitialPlayer(),
    floorNumber: 1,
    battleNumber: 1,
    exp: 0,
    gold: 0,
    candidates: drawCandidates(1, 1),
    encounter: null,
  }
}
