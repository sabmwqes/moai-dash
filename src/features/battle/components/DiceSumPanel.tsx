import type { DiceSum, PlacedEnemyAction, DicePairing, DiceState } from '../../../types/game'
import { DAMAGE_TABLE, ENEMY_MARKERS, STATUS_REGISTRY } from '../../../types/game'
import { computeSums } from '../battleUtils'
import { OverlayScrollArea } from './OverlayScrollArea'

const ALL_SUMS: DiceSum[] = [2, 3, 4, 5, 6, 7, 8]

type Props = {
  placedActions: PlacedEnemyAction[]
  selectedPairing: DicePairing | null
  hoveredPairing: DicePairing | null
  dice: DiceState
}

export function DiceSumPanel({ placedActions, selectedPairing, hoveredPairing, dice }: Props) {
  // Compute which sums are "active" from the selected pairing
  const activeSums = new Set<DiceSum>()
  if (selectedPairing && dice.A !== null) {
    const [s1, s2] = computeSums(dice, selectedPairing)
    activeSums.add(s1)
    activeSums.add(s2)
  }

  // Compute which sums are hovered (preview before selection)
  const hoveredSums = new Set<DiceSum>()
  if (hoveredPairing && dice.A !== null) {
    const [h1, h2] = computeSums(dice, hoveredPairing)
    hoveredSums.add(h1)
    hoveredSums.add(h2)
  }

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
          const actions = placedActions.filter((a) => a.targetSum === sum)
          const isActive = activeSums.has(sum)
          const isHovered = hoveredSums.has(sum)

          return (
            <div
              className={`dice-sum-row${isHovered ? ' dice-sum-row--active' : ''}`}
              key={sum}
            >
              {/* Enemy actions — right-aligned */}
              <OverlayScrollArea className="dice-sum-row__enemy" orientation="horizontal">
                {actions.map((a, i) => {
                  const marker = ENEMY_MARKERS[a.enemyIndex % ENEMY_MARKERS.length]
                  return (
                    a.action.actions.map((action, actionIndex) => {
                      const display = getActionDisplay(action)
                      return (
                        <div className="enemy-action" key={`${i}-${actionIndex}`}>
                          <span className="enemy-action__marker" style={{ color: marker.color }}>
                            {marker.symbol}
                          </span>
                          <div className="enemy-action__effect">
                            <span className="enemy-action__icon">{display.icon}</span>
                            {display.value !== undefined && (
                              <span className="enemy-action__value">{display.value}</span>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )
                })}
              </OverlayScrollArea>

              {/* Sum number — center */}
              <div className={`dice-sum-row__number${isActive ? ' dice-sum-row__number--hovered' : ''}`}>{sum}</div>

              {/* Player damage — left-aligned, always visible */}
              <div className="dice-sum-row__player">
                <span className={isActive ? 'dice-sum-row__player--active' : ''}>
                  {DAMAGE_TABLE[sum]}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function getActionDisplay(action: PlacedEnemyAction['action']['actions'][number]): {
  icon: string
  value?: string | number
} {
  switch (action.kind) {
    case 'damage':
      return { icon: '⚔', value: action.value }
    case 'status': {
      const status = STATUS_REGISTRY[action.statusId]
      return { icon: status.icon, value: action.value }
    }
    case 'reduce':
      return { icon: '↓', value: `${Math.round(action.factor * 100)}%` }
    case 'nullify':
      return { icon: '🚫' }
  }
}
