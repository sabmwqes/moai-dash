import { useState } from 'react'
import type { ActiveStatusEffect, EnemyInstance, PlayerState } from '../../../types/game'
import { ENEMY_MARKERS, STATUS_REGISTRY } from '../../../types/game'
import { hpBarColor } from '../battleUtils'
import { formatStatusValue } from '../statusEffects'
import { CharIcon } from '../../../components/CharIcon'
import { ResourceMeter } from './ResourceMeter'
import { StatusEffectList } from './StatusEffectList'

type Props = {
  player: PlayerState
  enemies: EnemyInstance[]
  /** 次の攻撃で狙う敵の番号。いなければ -1 */
  targetIndex: number
  canSelectTarget: boolean
  onSelectTarget: (enemyIndex: number) => void
}

export function BattleMainPanel({
  player,
  enemies,
  targetIndex,
  canSelectTarget,
  onSelectTarget,
}: Props) {
  const [describedEffect, setDescribedEffect] = useState<ActiveStatusEffect | null>(null)

  // 倒された敵は詰めて表示する。識別マーカーが変わらないよう、元の番号を持たせておく
  const aliveEnemies = enemies
    .map((enemy, enemyIndex) => ({ enemy, enemyIndex }))
    .filter(({ enemy }) => enemy.state.currentHp > 0)
  const hasChoice = canSelectTarget && aliveEnemies.length > 1

  return (
    <div className="battle-panel battle-panel--main">
      <div className="battle-main__arena">
        {/* Enemies (left side - mirrored) */}
        <div className={`battle-enemies${aliveEnemies.length > 1 ? ' battle-enemies--multiple' : ''}`}>
          {aliveEnemies.map(({ enemy, enemyIndex }) => {
            const marker = ENEMY_MARKERS[enemyIndex % ENEMY_MARKERS.length]
            const { currentHp, statusEffects } = enemy.state
            const isTarget = hasChoice && enemyIndex === targetIndex
            return (
              <div className="battle-char" key={enemyIndex}>
                <button
                  type="button"
                  className={`battle-char__target${isTarget ? ' battle-char__target--selected' : ''}`}
                  disabled={!hasChoice}
                  aria-pressed={isTarget}
                  aria-label={`Target ${marker.symbol} ${enemy.data.name}, HP ${currentHp} / ${enemy.data.hp}`}
                  onClick={() => onSelectTarget(enemyIndex)}
                >
                  {isTarget && <span className="battle-char__target-label">TARGET</span>}
                  <CharIcon icon={enemy.data.icon} size="lg" mirrored />
                  <span className="battle-char__name">
                    <span className="battle-char__marker" style={{ color: marker.color }}>
                      {marker.symbol}
                    </span>
                    {enemy.data.name}
                  </span>
                </button>
                <ResourceMeter
                  label="HP"
                  ariaLabel={`${enemy.data.name} HP`}
                  current={currentHp}
                  max={enemy.data.hp}
                  color={hpBarColor(currentHp, enemy.data.hp)}
                />
                <StatusEffectList effects={statusEffects} onDescribe={setDescribedEffect} />
              </div>
            )
          })}
        </div>

        {/* VS */}
        <span className="battle-main__versus">VS</span>

        {/* Player (right side) */}
        <div className="battle-char battle-char--player">
          <CharIcon icon={player.icon} size="lg" />
          <span className="battle-char__name">YOU</span>
          <ResourceMeter
            label="HP"
            ariaLabel="Player HP"
            current={player.currentHp}
            max={player.maxHp}
            color={hpBarColor(player.currentHp, player.maxHp)}
          />
          <ResourceMeter
            label="MP"
            ariaLabel="Player MP"
            current={player.currentMp}
            max={player.maxMp}
            fillClassName="resource-bar__fill--mp"
          />
          <StatusEffectList effects={player.statusEffects} onDescribe={setDescribedEffect} />
        </div>
      </div>

      {/* 状態異常の説明。高さを固定し、表示が変わってもレイアウトを動かさない */}
      <p className="battle-main__info">
        {describedEffect
          ? describeEffect(describedEffect)
          : hasChoice && 'Click an enemy to change your target.'}
      </p>
    </div>
  )
}

function describeEffect(effect: ActiveStatusEffect): string {
  const { icon, name, description } = STATUS_REGISTRY[effect.id]
  return `${icon} ${name} ${formatStatusValue(effect)} — ${description}`
}
