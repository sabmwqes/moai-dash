import { useReducer, useCallback, useState } from 'react'
import type {
  BattleState,
  DicePairing,
  EnemyInstance,
  TurnPhase,
  LogEntry,
  LogSegment,
  DiceSum,
} from '../../types/game'
import { DAMAGE_TABLE } from '../../types/game'
import { rollAllDice, placeEnemyActions, computeSums, createEnemyInstance } from './battleUtils'
import { ENEMY_REGISTRY } from '../../data/enemies'

import { BattleMainPanel } from './components/BattleMainPanel'
import { DiceSumPanel } from './components/DiceSumPanel'
import { DicePanel } from './components/DicePanel'
import { SkillPanel } from './components/SkillPanel'
import { BattleLog } from './components/BattleLog'
import { BattleStatus } from './components/BattleStatus'
import './BattleScreen.css'

// ─── Initial state factory ───────────────────────────────────

/** Player character icon: plain 🗿 (no color tint) */
const PLAYER_ICON = { layers: [{ char: '🗿' }] }

/**
 * Builds a LogEntry from mixed text/number/enemy-ref parts.
 * e.g. makeLog(turn, 'Dealt ', 40, ' to ', { enemyIndex: 0, name: 'Red Moai' })
 */
type LogPart = string | number | { enemyIndex: number; name: string }
function makeLog(turn: number, ...parts: LogPart[]): LogEntry {
  return {
    turn,
    segments: parts.map((p): LogSegment =>
      typeof p === 'object'
        ? { kind: 'enemy', enemyIndex: p.enemyIndex, name: p.name }
        : { kind: 'text', text: String(p) }
    ),
  }
}

function createInitialEnemies(): EnemyInstance[] {
  return [
    createEnemyInstance(ENEMY_REGISTRY['test_moai']),
    // createEnemyInstance(ENEMY_REGISTRY['test_moai']),
    // createEnemyInstance(ENEMY_REGISTRY['test_moai']),
    // createEnemyInstance(ENEMY_REGISTRY['test_moai']),

  ]
}

function createInitialState(): BattleState {
  const enemies = createInitialEnemies()
  return {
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
    placedActions: placeEnemyActions(enemies, 0),
    log: [makeLog(0, 'Battle start!')],
    verboseLog: false,
  }
}

// ─── Reducer ─────────────────────────────────────────────────

type BattleAction =
  | { type: 'roll_dice' }
  | { type: 'select_pairing'; pairing: DicePairing }
  | { type: 'resolve_turn' }
  | { type: 'use_skill'; skillId: string }

function battleReducer(state: BattleState, action: BattleAction): BattleState {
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

      // --- Player attack phase ---
      const newEnemies: EnemyInstance[] = state.enemies.map((e) => ({
        ...e,
        state: { ...e.state },
      }))

      for (const s of playerSums) {
        const damage = DAMAGE_TABLE[s]
        // Single target: first alive enemy
        const targetIndex = newEnemies.findIndex((e) => e.state.currentHp > 0)
        if (targetIndex !== -1) {
          const target = newEnemies[targetIndex]
          target.state.currentHp = Math.max(0, target.state.currentHp - damage)
          newLog.push(makeLog(state.turnNumber,
            'Player deals ', damage, ' to ',
            { enemyIndex: targetIndex, name: target.data.name },
            ' (sum ', s, ')',
          ))
        }
      }

      // --- Enemy attack phase ---
      let newHp = state.player.currentHp
      const newStatusEffects = [...state.player.statusEffects]
      for (const placed of state.placedActions) {
        if (playerSums.includes(placed.targetSum)) {
          // Player landed on this sum → enemy action triggers
          const enemy = state.enemies[placed.enemyIndex]
          for (const t of placed.action.actions) {
            if (t.kind === 'damage') {
              newHp = Math.max(0, newHp - t.value)
              newLog.push(makeLog(state.turnNumber,
                { enemyIndex: placed.enemyIndex, name: enemy.data.name },
                ' deals ', t.value, ' to Player (sum ', placed.targetSum, ')',
              ))
            }
            if (t.kind === 'status') {
              newStatusEffects.push({ id: t.statusId, value: t.value })
              newLog.push(makeLog(state.turnNumber,
                { enemyIndex: placed.enemyIndex, name: enemy.data.name },
                ' inflicts ', t.statusId, ' ', t.value, ' on Player (sum ', placed.targetSum, ')',
              ))
            }
            if (t.kind === 'nullify') {
              newLog.push(makeLog(state.turnNumber,
                { enemyIndex: placed.enemyIndex, name: enemy.data.name },
                ' nullifies Player damage on sum ', placed.targetSum,
              ))
            }
          }
        }
      }

      // --- Check win / lose ---
      const allDead = newEnemies.every((e) => e.state.currentHp <= 0)
      let nextPhase: TurnPhase = 'rolling'
      if (allDead) {
        nextPhase = 'victory'
        newLog.push(makeLog(state.turnNumber, 'Victory!'))
      } else if (newHp <= 0) {
        nextPhase = 'defeat'
        newLog.push(makeLog(state.turnNumber, 'Defeated...'))
      }

      const nextTurn = state.turnNumber + 1
      const nextPlaced = allDead || newHp <= 0
        ? []
        : placeEnemyActions(newEnemies, nextTurn)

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
        gold: allDead ? state.gold + state.enemies.reduce((a, e) => a + e.data.gold, 0) : state.gold,
        exp: allDead ? state.exp + state.enemies.reduce((a, e) => a + e.data.exp, 0) : state.exp,
      }
    }

    case 'use_skill':
      // Stub — skills not yet implemented
      return state

    default:
      return state
  }
}

// ─── Component ───────────────────────────────────────────────

type Props = {
  onExit: () => void
}

export function BattleScreen({ onExit }: Props) {
  const [state, dispatch] = useReducer(battleReducer, undefined, createInitialState)
  const [hoveredPairing, setHoveredPairing] = useState<DicePairing | null>(null)

  const handleRoll = useCallback(() => dispatch({ type: 'roll_dice' }), [])
  const handleSelectPairing = useCallback(
    (pairing: DicePairing) => dispatch({ type: 'select_pairing', pairing }),
    [],
  )
  const handleConfirm = useCallback(() => dispatch({ type: 'resolve_turn' }), [])
  const handleUseSkill = useCallback(
    (id: string) => dispatch({ type: 'use_skill', skillId: id }),
    [],
  )

  return (
    <div className="battle-screen">
      {/* --- Left column --- */}
      <div className="battle-screen__left">
        <BattleMainPanel player={state.player} enemies={state.enemies} />
        <DiceSumPanel
          placedActions={state.placedActions}
          selectedPairing={state.selectedPairing}
          hoveredPairing={hoveredPairing}
          dice={state.player.dice}
        />
      </div>

      {/* --- Right column --- */}
      <div className="battle-screen__right">
        <DicePanel
          dice={state.player.dice}
          phase={state.phase}
          selectedPairing={state.selectedPairing}
          onRoll={handleRoll}
          onSelectPairing={handleSelectPairing}
          onConfirm={handleConfirm}
          onExit={onExit}
          onHoverPairing={setHoveredPairing}
        />
        <SkillPanel
          skills={state.player.skills}
          currentMp={state.player.currentMp}
          onUseSkill={handleUseSkill}
        />
        <BattleLog log={state.log} />
        <BattleStatus
          gold={state.gold}
          exp={state.exp}
          turnNumber={state.turnNumber}
          battleNumber={state.battleNumber}
          floorNumber={state.floorNumber}
        />

      </div>
    </div>
  )
}
