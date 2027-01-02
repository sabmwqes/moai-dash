import type { Encounter, RunState } from '../../types/game'
import { FLOORS, getLineupEnemies } from '../../data/floors'
import { createInitialProgress } from '../battle/battleSetup'
import { pickRandomInOrder } from '../battle/battleUtils'

/** 1回の戦闘で選べる候補の数 */
export const CANDIDATE_COUNT = 3

/** 候補の1つがレア枠に置き換わる確率（仮） */
export const RARE_CHANCE = 0.15

/** フロアの戦闘数。通常の戦闘に、最後のボス戦を足した数 */
export function getBattleCount(floorNumber: number): number {
  return FLOORS[floorNumber - 1].battles.length + 1
}

export function isBossBattle(floorNumber: number, battleNumber: number): boolean {
  return battleNumber === getBattleCount(floorNumber)
}

/** 次の戦闘の候補を抽選する。たまに1つがレア枠になる。ボス戦は必ず1つに決まる。 */
export function drawCandidates(floorNumber: number, battleNumber: number): Encounter[] {
  const floor = FLOORS[floorNumber - 1]
  if (isBossBattle(floorNumber, battleNumber)) {
    return [{ enemies: getLineupEnemies(floor.boss), isRare: false }]
  }

  const { lineups, rare } = floor.battles[battleNumber - 1]
  const candidates = pickRandomInOrder(lineups, CANDIDATE_COUNT)
    .map((lineup): Encounter => ({ enemies: getLineupEnemies(lineup), isRare: false }))
  if (Math.random() < RARE_CHANCE) {
    const index = Math.floor(Math.random() * candidates.length)
    candidates[index] = { enemies: getLineupEnemies(rare), isRare: true }
  }
  return candidates
}

export function createInitialRun(): RunState {
  const progress = createInitialProgress()
  return {
    ...progress,
    phase: 'encounter',
    candidates: drawCandidates(progress.floorNumber, progress.battleNumber),
    encounter: null,
  }
}
