import type { RunState } from '../../../types/game'
import { isBossBattle } from '../runSetup'
import { EncounterPanel } from './EncounterPanel'
import { RunStatus } from './RunStatus'

type Props = {
  run: RunState
  onSelect: (index: number) => void
}

/** 次に戦う敵を選ぶ画面。候補を左右に並べ、下に自分の状態を出す。 */
export function EncounterScreen({ run, onSelect }: Props) {
  const isBoss = isBossBattle(run.floorNumber, run.battleNumber)

  return (
    <main className="run-screen" aria-label="Choose your next battle">
      <h1 className="run-screen__title">{isBoss ? 'BOSS BATTLE' : 'CHOOSE YOUR BATTLE'}</h1>
      <div className="run-screen__panels">
        {run.candidates.map((encounter, index) => (
          <EncounterPanel key={index} encounter={encounter} onSelect={() => onSelect(index)} />
        ))}
      </div>
      <RunStatus run={run} />
    </main>
  )
}
