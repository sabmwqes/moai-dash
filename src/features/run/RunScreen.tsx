import { useReducer } from 'react'
import type { BattleState } from '../../types/game'
import { BattleScreen } from '../battle/BattleScreen'
import { createInitialBattle } from '../battle/battleSetup'
import { createEnemyInstance } from '../battle/battleUtils'
import { EncounterScreen } from './components/EncounterScreen'
import { RunClearScreen } from './components/RunClearScreen'
import { runReducer } from './runReducer'
import { createInitialRun } from './runSetup'
import './RunScreen.css'

type Props = {
  onExit: () => void
}

/** 連戦の1回分。敵を選ぶ画面と戦闘画面を、負けるか突破するまで行き来する。 */
export function RunScreen({ onExit }: Props) {
  const [run, dispatch] = useReducer(runReducer, undefined, createInitialRun)

  if (run.phase === 'cleared') return <RunClearScreen run={run} onExit={onExit} />

  const { encounter } = run
  if (run.phase === 'encounter' || encounter === null) {
    return (
      <EncounterScreen
        run={run}
        onSelect={(index) => dispatch({ type: 'select_encounter', index })}
      />
    )
  }

  const handleFinish = (result: BattleState) => {
    if (result.phase === 'victory') dispatch({ type: 'win_battle', result })
    else onExit()
  }

  return (
    <BattleScreen
      key={`${run.floorNumber}-${run.battleNumber}`}
      createBattle={() => createInitialBattle(encounter.enemies.map(createEnemyInstance), run)}
      onFinish={handleFinish}
    />
  )
}
