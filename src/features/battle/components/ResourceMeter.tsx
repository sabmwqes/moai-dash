type Props = {
  /** メーターの見出し（HP / MP） */
  label: string
  /** 読み上げ用の名前 */
  ariaLabel: string
  current: number
  max: number
  /** バーの色。省略時は CSS の指定に従う。 */
  color?: string
  fillClassName?: string
}

/** 種類・現在値 / 最大値と、細いバーを縦に並べたメーター */
export function ResourceMeter({ label, ariaLabel, current, max, color, fillClassName = '' }: Props) {
  return (
    <div className="resource-meter">
      <div className="resource-meter__header">
        <span>{label}</span>
        <span className="resource-meter__value">{current} / {max}</span>
      </div>
      <div
        className="resource-bar"
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={current}
      >
        <div
          className={`resource-bar__fill ${fillClassName}`}
          style={{ width: `${(current / max) * 100}%`, background: color }}
        />
      </div>
    </div>
  )
}
