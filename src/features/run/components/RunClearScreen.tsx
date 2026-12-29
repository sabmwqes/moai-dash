import type { RunState } from '../../../types/game'
import { RunStatus } from './RunStatus'

type Props = {
  run: RunState
  onExit: () => void
}

/** 用意されているフロアをすべて突破したときの画面。 */
export function RunClearScreen({ run, onExit }: Props) {
  return (
    <main className="run-screen" aria-label="Run cleared">
      <h1 className="run-screen__title">FLOOR {run.floorNumber} CLEARED</h1>
      <div className="run-screen__panels">
        <section className="encounter-panel">
          <p className="encounter-panel__message">No more floors yet. More moai are on the way.</p>
          <button type="button" className="roll-btn" onClick={onExit}>RETURN HOME</button>
        </section>
      </div>
      <RunStatus run={run} />
    </main>
  )
}
