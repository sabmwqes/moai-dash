import { useReducer, useCallback, useState } from 'react'
import type { BattleState, DicePairing, TurnPhase } from '../../types/game'
import { forecastPairings } from './battleForecast'
import { monitorBattle, monitoredBattleReducer } from './battleTelemetry'
import { planPlayerAttacks } from './battleTurn'
import { computeSums, resolveTargetIndex } from './battleUtils'

import { DamageLegend, DamagePanel } from './charts/DamagePanel'
import { ForecastLegend, ForecastPanel } from './charts/ForecastPanel'
import { HpTrendPanel } from './charts/HpTrendPanel'
import { RollsLegend, RollsPanel } from './charts/RollsPanel'
import { BattleMainPanel } from './components/BattleMainPanel'
import { DiceSumPanel } from './components/DiceSumPanel'
import { DicePanel } from './components/DicePanel'
import { SkillPanel } from './components/SkillPanel'
import { BattleLog, VerboseToggle } from './components/BattleLog'
import { BattleStatus } from './components/BattleStatus'
import { BattleDashboard } from './dashboard/BattleDashboard'
import './BattleScreen.css'
import './BattleIntro.css'
import './charts/charts.css'

const PHASE_HINTS: Record<TurnPhase, string> = {
  rolling: 'ROLL THE DICE',
  pairing: 'CHOOSE A PAIR',
  resolving: '',
  victory: 'VICTORY',
  defeat: 'DEFEAT',
}

// ─── Component ───────────────────────────────────────────────

type Props = {
  /** 戦闘の開始状態を作る。マウント時に1回だけ使うので、次の戦闘では key を変えて作り直す */
  createBattle: () => BattleState
  /** 決着後のボタンを押したとき。勝敗と残り HP などは、渡した戦闘状態から読む */
  onFinish: (result: BattleState) => void
}

export function BattleScreen({ createBattle, onFinish }: Props) {
  const [{ battle: state, samples }, dispatch] = useReducer(
    monitoredBattleReducer,
    undefined,
    () => monitorBattle(createBattle()),
  )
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
    <BattleDashboard
      status={
        <BattleStatus
          gold={state.gold}
          exp={state.exp}
          turnNumber={state.turnNumber}
          battleNumber={state.battleNumber}
          floorNumber={state.floorNumber}
        />
      }
      panels={{
        battle: {
          body: (
            <BattleMainPanel
              player={state.player}
              enemies={state.enemies}
              targetIndex={targetIndex}
              canSelectTarget={canSelectTarget}
              onSelectTarget={handleSelectTarget}
            />
          ),
        },
        actions: {
          body: (
            <DiceSumPanel
              placedActions={state.placedActions}
              frozenSums={state.frozenSums}
              previewAttacks={previewPairing ? planPlayerAttacks(state, previewPairing) : []}
              previewSums={previewPairing ? computeSums(state.player.dice, previewPairing) : []}
              isHovering={hoveredPairing !== null}
            />
          ),
        },
        dice: {
          aside: <span className="battle-panel__note">{PHASE_HINTS[state.phase]}</span>,
          body: (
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
          ),
        },
        hp_trend: {
          body: (
            <HpTrendPanel
              samples={samples}
              maxHp={Math.max(state.player.maxHp, ...state.enemies.map((enemy) => enemy.data.hp))}
            />
          ),
        },
        damage: {
          aside: <DamageLegend />,
          body: <DamagePanel samples={samples} />,
        },
        forecast: {
          aside: <ForecastLegend />,
          body: (
            <ForecastPanel
              forecasts={forecastPairings(state)}
              selectedPairing={state.selectedPairing}
              hoveredPairing={hoveredPairing}
              onSelectPairing={handleSelectPairing}
              onHoverPairing={setHoveredPairing}
            />
          ),
        },
        rolls: {
          aside: <RollsLegend />,
          body: <RollsPanel samples={samples} />,
        },
        log: {
          aside: <VerboseToggle isVerbose={state.verboseLog} onToggle={handleToggleVerbose} />,
          body: <BattleLog log={state.log} isVerbose={state.verboseLog} />,
        },
        skills: {
          body: (
            <SkillPanel
              skills={state.player.skills}
              currentMp={state.player.currentMp}
              onUseSkill={handleUseSkill}
            />
          ),
        },
      }}
    />
  )
}
