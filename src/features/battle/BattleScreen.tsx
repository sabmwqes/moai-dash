import { useReducer, useCallback, useState } from 'react'
import type { BattleState, DicePairing, EnemyInstance } from '../../types/game'
import { placeEnemyActions, createEnemyInstance } from './battleUtils'
import { ENEMY_REGISTRY } from '../../data/enemies'
import { battleReducer, makeBattleLog } from './battleReducer'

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
    log: [makeBattleLog(0, 'Battle start!')],
    verboseLog: false,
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
