import type { PlayerState, EnemyInstance } from '../../../types/game'
import { ENEMY_MARKERS } from '../../../types/game'
import { hpBarColor } from '../battleUtils'
import { CharIcon } from '../../../components/CharIcon'

type Props = {
  player: PlayerState
  enemies: EnemyInstance[]
}

export function BattleMainPanel({ player, enemies }: Props) {
  const aliveEnemies = enemies.filter((e) => e.state.currentHp > 0)

  return (
    <div className="battle-panel battle-panel--main">
      <div className="battle-main__arena">
        {/* Enemies (left side - mirrored) */}
        {aliveEnemies.map((enemy, i) => {
          const marker = ENEMY_MARKERS[i % ENEMY_MARKERS.length]
          return (
            <div className="battle-char" key={i}>
              <CharIcon icon={enemy.data.icon} size="lg" mirrored/>
              <span className="battle-char__name">
                <span className="battle-char__marker" style={{ color: marker.color }}>
                  {marker.symbol}
                </span>
                {enemy.data.name}
              </span>
              <div
                className="resource-bar"
                role="progressbar"
                aria-label={`${enemy.data.name} HP`}
                aria-valuemin={0}
                aria-valuemax={enemy.data.hp}
                aria-valuenow={enemy.state.currentHp}
              >
                <div
                  className="resource-bar__fill"
                  style={{
                    width: `${(enemy.state.currentHp / enemy.data.hp) * 100}%`,
                    background: hpBarColor(enemy.state.currentHp, enemy.data.hp),
                  }}
                />
              </div>
              <span className="resource-bar__label">
                HP {enemy.state.currentHp} / {enemy.data.hp}
              </span>
            </div>
          )
        })}

        {/* VS */}
        <span style={{ fontFamily: 'Orbitron', fontSize: '1.4rem', opacity: 0.4 }}>VS</span>

        {/* Player (right side) */}
        <div className="battle-char">
          <CharIcon icon={player.icon} size="lg"/>
          <span className="battle-char__name">YOU</span>
          <div
            className="resource-bar"
            role="progressbar"
            aria-label="Player HP"
            aria-valuemin={0}
            aria-valuemax={player.maxHp}
            aria-valuenow={player.currentHp}
          >
            <div
              className="resource-bar__fill"
              style={{
                width: `${(player.currentHp / player.maxHp) * 100}%`,
                background: hpBarColor(player.currentHp, player.maxHp),
              }}
            />
          </div>
          <span className="resource-bar__label">
            HP {player.currentHp} / {player.maxHp}
          </span>
          <div
            className="resource-bar resource-bar--mp"
            role="progressbar"
            aria-label="Player MP"
            aria-valuemin={0}
            aria-valuemax={player.maxMp}
            aria-valuenow={player.currentMp}
          >
            <div
              className="resource-bar__fill resource-bar__fill--mp"
              style={{ width: `${(player.currentMp / player.maxMp) * 100}%` }}
            />
          </div>
          <span className="resource-bar__label resource-bar__label--mp">
            MP {player.currentMp} / {player.maxMp}
          </span>
        </div>
      </div>
    </div>
  )
}
