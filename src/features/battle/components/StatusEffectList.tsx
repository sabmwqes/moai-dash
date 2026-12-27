import type { ActiveStatusEffect } from '../../../types/game'
import { STATUS_REGISTRY } from '../../../types/game'
import { formatStatusValue } from '../statusEffects'

type Props = {
  effects: ActiveStatusEffect[]
  /** ホバー・フォーカス・タップで説明を出し、離れたら null を渡して消す */
  onDescribe: (effect: ActiveStatusEffect | null) => void
}

/** かかっている状態異常を左から同じ幅の列に並べ、入りきらなければ折り返して全部表示する。 */
export function StatusEffectList({ effects, onDescribe }: Props) {
  if (effects.length === 0) return null

  return (
    <ul className="status-effects">
      {effects.map((effect) => {
        const { name, icon, description } = STATUS_REGISTRY[effect.id]
        const value = formatStatusValue(effect)
        return (
          <li key={effect.id}>
            <button
              type="button"
              className="status-effect"
              aria-label={`${name} ${value}: ${description}`}
              onMouseEnter={() => onDescribe(effect)}
              onMouseLeave={() => onDescribe(null)}
              onFocus={() => onDescribe(effect)}
              onBlur={() => onDescribe(null)}
              onClick={() => onDescribe(effect)}
            >
              <span className="status-effect__icon">{icon}</span>
              <span>{value}</span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}
