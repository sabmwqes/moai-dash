import type { Encounter, EnemyData } from '../../../types/game'
import { STATUS_REGISTRY } from '../../../types/game'
import { CharIcon } from '../../../components/CharIcon'
import { getThreats, sumRewards } from '../runUtils'

type Props = {
  encounter: Encounter
  onSelect: () => void
}

/** 戦闘の候補1つ分。敵の一覧と報酬を見比べて選ぶ。 */
export function EncounterPanel({ encounter, onSelect }: Props) {
  const { gold, exp } = sumRewards(encounter)

  return (
    <section className={`encounter-panel${encounter.isRare ? ' encounter-panel--rare' : ''}`}>
      {encounter.isRare && <span className="encounter-panel__rare-label">RARE</span>}
      <ul className="encounter-panel__enemies">
        {encounter.enemies.map((enemy, index) => (
          <EnemyRow enemy={enemy} key={index} />
        ))}
      </ul>
      <dl className="encounter-panel__rewards">
        <dt>GOLD</dt>
        <dd>+{gold}</dd>
        <dt>EXP</dt>
        <dd>+{exp}</dd>
      </dl>
      <button type="button" className="roll-btn" onClick={onSelect}>FIGHT</button>
    </section>
  )
}

function EnemyRow({ enemy }: { enemy: EnemyData }) {
  const { maxDamage, statusIds } = getThreats(enemy)
  return (
    <li className="encounter-enemy">
      <span className="encounter-enemy__portrait">
        <CharIcon icon={enemy.icon} size="md" mirrored />
      </span>
      <span className="encounter-enemy__name">{enemy.name}</span>
      <span className="encounter-enemy__stats">
        <span>HP {enemy.hp}</span>
        <span title="Strongest attack">⚔ {maxDamage}</span>
        {statusIds.map((id) => (
          <span key={id} title={STATUS_REGISTRY[id].name}>{STATUS_REGISTRY[id].icon}</span>
        ))}
      </span>
    </li>
  )
}
