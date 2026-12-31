import type { BattleState, EnemyInstance, PlayerState, RunProgress } from '../../types/game'
import { applyDraft, finishBattle, startTurn } from './battleReducer'
import { applyRadioactive, createTurnDraft, judgeOutcome, makeBattleLog } from './battleTurn'

/** Player character icon: plain 🗿 (no color tint) */
const PLAYER_ICON = { layers: [{ char: '🗿' }] }

export function createInitialPlayer(): PlayerState {
  return {
    maxHp: 50,
    currentHp: 50,
    maxMp: 20,
    currentMp: 20,
    statusEffects: [],
    dice: { A: null, B: null, C: null, D: null },
    skills: [],
    icon: PLAYER_ICON,
  }
}

/** 連戦を始めるときの、まだ何も持ち越していない状態 */
export function createInitialProgress(): RunProgress {
  return { player: createInitialPlayer(), floorNumber: 1, battleNumber: 1, exp: 0, gold: 0 }
}

/** 戦闘1回分の開始状態を作る。progress は、前の戦闘から持ち越したもの。 */
export function createInitialBattle(enemies: EnemyInstance[], progress: RunProgress): BattleState {
  const state: BattleState = {
    player: progress.player,
    enemies,
    turnNumber: 1,
    battleNumber: progress.battleNumber,
    floorNumber: progress.floorNumber,
    exp: progress.exp,
    gold: progress.gold,
    phase: 'rolling',
    selectedPairing: null,
    targetIndex: null,
    placedActions: [],
    frozenSums: [],
    log: [makeBattleLog(0, 'Battle start!')],
    verboseLog: false,
  }

  // 初期状態の Radioactive が上限に達していれば、戦闘開始時に HP を0にする
  const draft = createTurnDraft(state)
  for (const fighter of [draft.player, ...draft.enemies]) applyRadioactive(draft, fighter)

  const next = applyDraft(state, draft)
  const outcome = judgeOutcome(draft)
  return outcome === null ? startTurn(next) : finishBattle(next, outcome)
}
