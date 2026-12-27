import type { BattleState, EnemyInstance } from '../../types/game'
import { ENEMY_REGISTRY, type EnemyId } from '../../data/enemies'
import { applyDraft, finishBattle, startTurn } from './battleReducer'
import { applyRadioactive, createTurnDraft, judgeOutcome, makeBattleLog } from './battleTurn'
import { createEnemyInstance } from './battleUtils'

/**
 * 戦闘の敵編成。並びの先頭が、プレイヤーに最も近い敵になる（最大4体）。
 * 連戦やフロア進行ができるまでの仮の編成で、BATTLE_LINEUP を差し替えて試す。
 */
const LINEUPS = {
  /** ふつうに遊ぶための編成 */
  standard: ['red_moai', 'blue_moai', 'red_moai'],
  /** 4体の配置と、すべての状態異常を確認するための編成 */
  test: ['red_moai', 'blue_moai', 'test_moai', 'red_moai'],
} satisfies Record<string, EnemyId[]>

export const BATTLE_LINEUP: EnemyId[] = LINEUPS.standard

/** Player character icon: plain 🗿 (no color tint) */
const PLAYER_ICON = { layers: [{ char: '🗿' }] }

export function createInitialBattle(
  enemies: EnemyInstance[] = BATTLE_LINEUP.map((id) => createEnemyInstance(ENEMY_REGISTRY[id])),
): BattleState {
  const state: BattleState = {
    player: {
      maxHp: 50,
      currentHp: 50,
      maxMp: 20,
      currentMp: 20,
      statusEffects: [],
      dice: { A: null, B: null, C: null, D: null },
      skills: [],
      icon: PLAYER_ICON,
    },
    enemies,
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
  }

  // 初期状態の Radioactive が上限に達していれば、戦闘開始時に HP を0にする
  const draft = createTurnDraft(state)
  for (const fighter of [draft.player, ...draft.enemies]) applyRadioactive(draft, fighter)

  const next = applyDraft(state, draft)
  const outcome = judgeOutcome(draft)
  return outcome === null ? startTurn(next) : finishBattle(next, outcome)
}
