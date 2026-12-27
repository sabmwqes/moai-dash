import type { DiceSum, EnemyAction, PlacedEnemyAction } from '../../../types/game'
import { DAMAGE_TABLE, ENEMY_MARKERS, STATUS_REGISTRY } from '../../../types/game'
import type { PlayerAttack } from '../battleTurn'
import { ALL_SUMS } from '../battleUtils'
import { OverlayScrollArea } from './OverlayScrollArea'

type Props = {
  placedActions: PlacedEnemyAction[]
  frozenSums: DiceSum[]
  /** 選択中、またはホバー中の組み合わせで起こる攻撃の予測 */
  previewAttacks: PlayerAttack[]
  /** 予測中の2つの出目。同じ出目が2つ並ぶこともある */
  previewSums: DiceSum[]
  /** ホバー中は行全体を強調する */
  isHovering: boolean
}

export function DiceSumPanel({
  placedActions,
  frozenSums,
  previewAttacks,
  previewSums,
  isHovering,
}: Props) {
  return (
    <div className="battle-panel battle-panel--dice-sum">
      {/* Header: ENEMY ACTION | SUM | MY ACTION */}
      <div className="dice-sum-header">
        <div className="dice-sum-header__enemy">ENEMY ACTION</div>
        <div className="dice-sum-header__sum">SUM</div>
        <div className="dice-sum-header__player">MY ACTION</div>
      </div>

      <div className="dice-sum-table">
        {ALL_SUMS.map((sum) => {
          const placedOnSum = placedActions.filter((placed) => placed.targetSum === sum)
          const attacks = previewAttacks.filter((attack) => attack.sum === sum)
          const selectedCount = previewSums.filter((previewSum) => previewSum === sum).length
          const isActive = selectedCount > 0
          const isFrozen = frozenSums.includes(sum)

          return (
            <div
              className={[
                'dice-sum-row',
                isActive && isHovering ? 'dice-sum-row--active' : '',
                isFrozen ? 'dice-sum-row--frozen' : '',
              ].filter(Boolean).join(' ')}
              key={sum}
            >
              {/* Enemy actions — right-aligned */}
              <OverlayScrollArea className="dice-sum-row__enemy" orientation="horizontal">
                {selectedCount === 2 && placedOnSum.length > 0 && (
                  <span className="dice-sum-row__times">×2</span>
                )}
                {placedOnSum.map((placed, i) => {
                  const marker = ENEMY_MARKERS[placed.enemyIndex % ENEMY_MARKERS.length]
                  return placed.action.actions.map((action, actionIndex) => {
                    const display = getActionDisplay(action)
                    return (
                      <div className="enemy-action" key={`${i}-${actionIndex}`} title={display.title}>
                        <span className="enemy-action__marker" style={{ color: marker.color }}>
                          {marker.symbol}
                        </span>
                        <span className="enemy-action__icon">{display.icon}</span>
                        <span className="enemy-action__value">{display.value}</span>
                      </div>
                    )
                  })
                })}
              </OverlayScrollArea>

              {/* Sum number — center */}
              <div className={`dice-sum-row__number${isActive ? ' dice-sum-row__number--hovered' : ''}`}>
                {sum}
              </div>

              {/* Player damage — 基礎値は常に表示し、選択中は対象と補正後ダメージを添える */}
              <div className="dice-sum-row__player">
                <span className={`dice-sum-row__base${isActive ? ' dice-sum-row__base--active' : ''}`}>
                  {DAMAGE_TABLE[sum]}
                </span>
                {selectedCount === 2 && <span className="dice-sum-row__times">×2</span>}
                <span className="dice-sum-row__outcome">
                  {isFrozen ? (
                    <span className="dice-sum-row__frozen">❄️ FROZEN</span>
                  ) : (
                    attacks.map((attack, i) => <AttackPreview attack={attack} key={i} />)
                  )}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** 「→ ■ 8」のように、攻撃対象と補正後のダメージを表示する。 */
function AttackPreview({ attack }: { attack: PlayerAttack }) {
  if (attack.targetIndex === null) return null
  const marker = ENEMY_MARKERS[attack.targetIndex % ENEMY_MARKERS.length]
  return (
    <span className="attack-preview">
      <span>→</span>
      <span className="attack-preview__marker" style={{ color: marker.color }}>{marker.symbol}</span>
      <span className="attack-preview__value">{attack.damage.value}</span>
    </span>
  )
}

function getActionDisplay(action: EnemyAction): {
  icon: string
  value?: string | number
  title: string
} {
  switch (action.kind) {
    case 'damage':
      return { icon: '⚔', value: action.value, title: `Deals ${action.value} damage` }
    case 'status': {
      const { icon, name } = STATUS_REGISTRY[action.statusId]
      return action.target === 'self'
        ? { icon, value: `+${action.value}`, title: `Gains ${name} ${action.value}` }
        : { icon, value: action.value, title: `Inflicts ${name} ${action.value}` }
    }
    case 'reduce': {
      const percent = Math.round((1 - action.factor) * 100)
      return { icon: '↓', value: `${percent}%`, title: `Takes ${percent}% less damage on this sum` }
    }
    case 'nullify':
      return { icon: '🚫', title: 'Takes no damage on this sum' }
  }
}
