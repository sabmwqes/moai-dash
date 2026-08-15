import type {
  BattleState,
  DicePairing,
  DiceSum,
  EnemyInstance,
  LogEntry,
  LogSegment,
  TurnPhase,
} from '../../types/game'
import { DAMAGE_TABLE } from '../../types/game'
import { computeSums, placeEnemyActions, rollAllDice } from './battleUtils'

type LogPart = string | number | { enemyIndex: number; name: string }

/** 文字列・数値・敵参照を、表示用の戦闘ログへ変換する。 */
export function makeBattleLog(turn: number, ...parts: LogPart[]): LogEntry {
  return {
    turn,
    segments: parts.map((part): LogSegment =>
      typeof part === 'object'
        ? { kind: 'enemy', enemyIndex: part.enemyIndex, name: part.name }
        : { kind: 'text', text: String(part) }
    ),
  }
}

export type BattleAction =
  | { type: 'roll_dice' }
  | { type: 'select_pairing'; pairing: DicePairing }
  | { type: 'resolve_turn' }
  | { type: 'use_skill'; skillId: string }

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

    case 'resolve_turn': {
      if (state.phase !== 'pairing' || !state.selectedPairing) return state
      if (state.player.dice.A === null) return state

      const [sum1, sum2] = computeSums(state.player.dice, state.selectedPairing)
      const playerSums: DiceSum[] = [sum1, sum2]
      const newLog: LogEntry[] = [...state.log]

      // プレイヤーの攻撃
      const newEnemies: EnemyInstance[] = state.enemies.map((enemy) => ({
        ...enemy,
        state: { ...enemy.state },
      }))

      for (const sum of playerSums) {
        const damage = DAMAGE_TABLE[sum]
        const targetIndex = newEnemies.findIndex((enemy) => enemy.state.currentHp > 0)
        if (targetIndex !== -1) {
          const target = newEnemies[targetIndex]
          target.state.currentHp = Math.max(0, target.state.currentHp - damage)
          newLog.push(makeBattleLog(
            state.turnNumber,
            'Player deals ', damage, ' to ',
            { enemyIndex: targetIndex, name: target.data.name },
            ' (sum ', sum, ')',
          ))
        }
      }

      // 敵の攻撃
      let newHp = state.player.currentHp
      const newStatusEffects = [...state.player.statusEffects]
      for (const placed of state.placedActions) {
        const triggerCount = playerSums.filter((sum) => sum === placed.targetSum).length
        if (triggerCount === 0) continue

        const enemy = newEnemies[placed.enemyIndex]
        if (!enemy || enemy.state.currentHp <= 0) continue

        for (let triggerIndex = 0; triggerIndex < triggerCount; triggerIndex++) {
          for (const enemyAction of placed.action.actions) {
            if (enemyAction.kind === 'damage') {
              newHp = Math.max(0, newHp - enemyAction.value)
              newLog.push(makeBattleLog(
                state.turnNumber,
                { enemyIndex: placed.enemyIndex, name: enemy.data.name },
                ' deals ', enemyAction.value, ' to Player (sum ', placed.targetSum, ')',
              ))
            }
            if (enemyAction.kind === 'status') {
              newStatusEffects.push({ id: enemyAction.statusId, value: enemyAction.value })
              newLog.push(makeBattleLog(
                state.turnNumber,
                { enemyIndex: placed.enemyIndex, name: enemy.data.name },
                ' inflicts ', enemyAction.statusId, ' ', enemyAction.value,
                ' on Player (sum ', placed.targetSum, ')',
              ))
            }
            if (enemyAction.kind === 'nullify') {
              newLog.push(makeBattleLog(
                state.turnNumber,
                { enemyIndex: placed.enemyIndex, name: enemy.data.name },
                ' nullifies Player damage on sum ', placed.targetSum,
              ))
            }
          }
        }
      }

      const allDead = newEnemies.every((enemy) => enemy.state.currentHp <= 0)
      let nextPhase: TurnPhase = 'rolling'
      if (allDead) {
        nextPhase = 'victory'
        newLog.push(makeBattleLog(state.turnNumber, 'Victory!'))
      } else if (newHp <= 0) {
        nextPhase = 'defeat'
        newLog.push(makeBattleLog(state.turnNumber, 'Defeated...'))
      }

      const nextTurn = state.turnNumber + 1
      const nextTurnIndex = nextTurn - 1
      const nextPlaced = allDead || newHp <= 0
        ? []
        : placeEnemyActions(newEnemies, nextTurnIndex)

      return {
        ...state,
        player: {
          ...state.player,
          currentHp: newHp,
          statusEffects: newStatusEffects,
          dice: { A: null, B: null, C: null, D: null },
        },
        enemies: newEnemies,
        turnNumber: nextTurn,
        phase: nextPhase,
        selectedPairing: null,
        placedActions: nextPlaced,
        log: newLog,
        gold: allDead
          ? state.gold + state.enemies.reduce((total, enemy) => total + enemy.data.gold, 0)
          : state.gold,
        exp: allDead
          ? state.exp + state.enemies.reduce((total, enemy) => total + enemy.data.exp, 0)
          : state.exp,
      }
    }

    case 'use_skill':
      // スキルは未実装
      return state
  }
}
