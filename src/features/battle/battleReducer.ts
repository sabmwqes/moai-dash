import type { BattleState, DicePairing } from '../../types/game'
import {
  createTurnDraft,
  judgeOutcome,
  makeBattleLog,
  planPlayerAttacks,
  resolveEnemyActions,
  resolvePlayerAttacks,
  resolveTurnEnd,
  type BattleOutcome,
  type TurnDraft,
} from './battleTurn'
import { computeSums, drawFrozenSums, placeEnemyActions, rollAllDice } from './battleUtils'
import { getStatusValue } from './statusEffects'

export type BattleAction =
  | { type: 'roll_dice' }
  | { type: 'select_pairing'; pairing: DicePairing }
  | { type: 'select_target'; enemyIndex: number }
  | { type: 'resolve_turn' }
  | { type: 'use_skill'; skillId: string }
  | { type: 'toggle_verbose_log' }

/** 戦闘のフェーズ遷移と、1ターン分の状態更新を扱う。 */
export function battleReducer(state: BattleState, action: BattleAction): BattleState {
  switch (action.type) {
    case 'roll_dice': {
      if (state.phase !== 'rolling') return state
      const dice = rollAllDice()
      return {
        ...state,
        player: { ...state.player, dice },
        phase: 'pairing',
        selectedPairing: null,
      }
    }

    case 'select_pairing': {
      if (state.phase !== 'pairing') return state
      return {
        ...state,
        selectedPairing: action.pairing,
      }
    }

    case 'select_target': {
      if (state.phase !== 'rolling' && state.phase !== 'pairing') return state
      const enemy = state.enemies[action.enemyIndex]
      if (!enemy || enemy.state.currentHp <= 0) return state
      return { ...state, targetIndex: action.enemyIndex }
    }

    case 'resolve_turn': {
      if (state.phase !== 'pairing' || !state.selectedPairing) return state
      if (state.player.dice.A === null) return state
      return resolveTurn(state, state.selectedPairing)
    }

    case 'use_skill':
      // スキルは未実装
      return state

    case 'toggle_verbose_log':
      return { ...state, verboseLog: !state.verboseLog }
  }
}

/** プレイヤーの攻撃 → 敵の行動 → ターン終了の順に解決する。決着したら以降は処理しない。 */
function resolveTurn(state: BattleState, pairing: DicePairing): BattleState {
  const draft = createTurnDraft(state)

  resolvePlayerAttacks(draft, planPlayerAttacks(state, pairing))
  if (judgeOutcome(draft) === null) {
    resolveEnemyActions(draft, state, computeSums(state.player.dice, pairing))
  }
  if (judgeOutcome(draft) === null) {
    resolveTurnEnd(draft, state)
  }

  const next = applyDraft(state, draft)
  const outcome = judgeOutcome(draft)
  if (outcome !== null) return finishBattle(next, outcome)
  return startTurn({ ...next, turnNumber: state.turnNumber + 1 })
}

/** 作業用データの結果を、新しい BattleState に写す。 */
export function applyDraft(state: BattleState, draft: TurnDraft): BattleState {
  return {
    ...state,
    player: {
      ...state.player,
      currentHp: draft.player.hp,
      statusEffects: draft.player.effects,
    },
    enemies: state.enemies.map((enemy, index) => ({
      ...enemy,
      state: {
        currentHp: draft.enemies[index].hp,
        statusEffects: draft.enemies[index].effects,
      },
    })),
    log: [...state.log, ...draft.log],
  }
}

/** ターン開始時の抽選（敵行動の配置と、凍る出目）を行い、ロール待ちにする。 */
export function startTurn(state: BattleState): BattleState {
  const isTargetAlive = state.targetIndex !== null
    && state.enemies[state.targetIndex].state.currentHp > 0

  return {
    ...state,
    player: { ...state.player, dice: { A: null, B: null, C: null, D: null } },
    phase: 'rolling',
    selectedPairing: null,
    // 選んだ敵を倒したら、先頭を狙う状態へ戻す
    targetIndex: isTargetAlive ? state.targetIndex : null,
    placedActions: placeEnemyActions(state.enemies, state.turnNumber - 1),
    frozenSums: drawFrozenSums(getStatusValue(state.player.statusEffects, 'freeze')),
  }
}

/** 勝敗が決まった状態にする。勝利時は全敵分の報酬を加算する。 */
export function finishBattle(
  state: BattleState,
  outcome: Exclude<BattleOutcome, null>,
): BattleState {
  const isVictory = outcome === 'victory'
  const rewards = isVictory ? state.enemies.map((enemy) => enemy.data) : []

  return {
    ...state,
    player: { ...state.player, dice: { A: null, B: null, C: null, D: null } },
    phase: outcome,
    selectedPairing: null,
    targetIndex: null,
    placedActions: [],
    frozenSums: [],
    log: [...state.log, makeBattleLog(state.turnNumber, isVictory ? 'Victory!' : 'Defeated...')],
    gold: rewards.reduce((total, { gold }) => total + gold, state.gold),
    exp: rewards.reduce((total, { exp }) => total + exp, state.exp),
  }
}
