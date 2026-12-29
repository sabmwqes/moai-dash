import { useReducer, useCallback, useState } from 'react'
import type { BattleState, DicePairing } from '../../types/game'
import { battleReducer } from './battleReducer'
import { planPlayerAttacks } from './battleTurn'
import { computeSums, resolveTargetIndex } from './battleUtils'

import { BattleMainPanel } from './components/BattleMainPanel'
import { DiceSumPanel } from './components/DiceSumPanel'
import { DicePanel } from './components/DicePanel'
import { SkillPanel } from './components/SkillPanel'
import { BattleLog } from './components/BattleLog'
import { BattleStatus } from './components/BattleStatus'
import './BattleScreen.css'

// ─── Component ───────────────────────────────────────────────

type Props = {
  /** 戦闘の開始状態を作る。マウント時に1回だけ使うので、次の戦闘では key を変えて作り直す */
  createBattle: () => BattleState
  /** 決着後のボタンを押したとき。勝敗と残り HP などは、渡した戦闘状態から読む */
  onFinish: (result: BattleState) => void
}

export function BattleScreen({ createBattle, onFinish }: Props) {
  const [state, dispatch] = useReducer(battleReducer, undefined, createBattle)
  const [hoveredPairing, setHoveredPairing] = useState<DicePairing | null>(null)

  const handleRoll = useCallback(() => dispatch({ type: 'roll_dice' }), [])
  const handleSelectPairing = useCallback(
    (pairing: DicePairing) => dispatch({ type: 'select_pairing', pairing }),
    [],
  )
  const handleSelectTarget = useCallback(
    (enemyIndex: number) => dispatch({ type: 'select_target', enemyIndex }),
    [],
  )
  const handleConfirm = useCallback(() => {
    // 組み合わせボタンは確定と同時に消えるため、ホバーの解除をここで行う
    setHoveredPairing(null)
    dispatch({ type: 'resolve_turn' })
  }, [])
  const handleUseSkill = useCallback(
    (id: string) => dispatch({ type: 'use_skill', skillId: id }),
    [],
  )
  const handleToggleVerbose = useCallback(() => dispatch({ type: 'toggle_verbose_log' }), [])

  const canSelectTarget = state.phase === 'rolling' || state.phase === 'pairing'
  const targetIndex = resolveTargetIndex(
    state.enemies.map((enemy) => enemy.state.currentHp),
    state.targetIndex,
  )

  // ホバー中の組み合わせを優先して、攻撃の結果を予測表示する
  const previewPairing = state.phase === 'pairing' ? hoveredPairing ?? state.selectedPairing : null

  return (
    <div className="battle-screen">
      {/* --- Left column --- */}
      <div className="battle-screen__left">
        <BattleMainPanel
          player={state.player}
          enemies={state.enemies}
          targetIndex={targetIndex}
          canSelectTarget={canSelectTarget}
          onSelectTarget={handleSelectTarget}
        />
        <DiceSumPanel
          placedActions={state.placedActions}
          frozenSums={state.frozenSums}
          previewAttacks={previewPairing ? planPlayerAttacks(state, previewPairing) : []}
          previewSums={previewPairing ? computeSums(state.player.dice, previewPairing) : []}
          isHovering={hoveredPairing !== null}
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
          onExit={() => onFinish(state)}
          onHoverPairing={setHoveredPairing}
        />
        <div className="battle-screen__right-bottom">
          <SkillPanel
            skills={state.player.skills}
            currentMp={state.player.currentMp}
            onUseSkill={handleUseSkill}
          />
          <BattleLog
            log={state.log}
            isVerbose={state.verboseLog}
            onToggleVerbose={handleToggleVerbose}
          />
          <BattleStatus
            gold={state.gold}
            exp={state.exp}
            turnNumber={state.turnNumber}
            battleNumber={state.battleNumber}
            floorNumber={state.floorNumber}
          />
        </div>
      </div>
    </div>
  )
}
