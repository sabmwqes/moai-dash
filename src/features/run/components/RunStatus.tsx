import type { RunState } from '../../../types/game'
import { hpBarColor } from '../../battle/battleUtils'
import { ResourceMeter } from '../../battle/components/ResourceMeter'
import { getBattleCount } from '../runSetup'

type Props = {
  run: RunState
}

/** 戦闘と戦闘の間に見る、進み具合と自分の状態。 */
export function RunStatus({ run }: Props) {
  const { player, floorNumber, battleNumber, gold, exp } = run

  return (
    <div className="run-status">
      <div className="status-item">
        <span className="status-item__label">FLOOR</span>
        <span className="status-item__value">{floorNumber}</span>
      </div>
      <div className="status-item">
        <span className="status-item__label">BATTLE</span>
        <span className="status-item__value">{battleNumber}/{getBattleCount(floorNumber)}</span>
      </div>
      <ResourceMeter
        label="HP"
        ariaLabel="Player HP"
        current={player.currentHp}
        max={player.maxHp}
        color={hpBarColor(player.currentHp, player.maxHp)}
      />
      <div className="status-item run-status__gold">
        <span className="status-item__label">GOLD</span>
        <span className="status-item__value">{gold}</span>
      </div>
      <div className="status-item">
        <span className="status-item__label">EXP</span>
        <span className="status-item__value">{exp}</span>
      </div>
    </div>
  )
}
