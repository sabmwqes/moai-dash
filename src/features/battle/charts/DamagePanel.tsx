import { useState } from 'react'
import type { TurnSample } from '../battleTelemetry'

/** 棒の置き場所の数。最初から枠を固定し、ターンが進んでも太さや位置を変えない */
const SLOT_COUNT = 10
/** 縦の目盛りの下限。小さなダメージだけのときに、棒が大げさに伸びないようにする */
const MIN_SCALE = 10

type Props = {
  samples: TurnSample[]
}

/** ターンごとに、与えたダメージを上、受けたダメージを下に伸ばして見せる。 */
export function DamagePanel({ samples }: Props) {
  const [hoveredTurn, setHoveredTurn] = useState<number | null>(null)

  const turns = samples.slice(1).slice(-SLOT_COUNT)
  const maxDealt = Math.max(MIN_SCALE, ...turns.map(({ dealt }) => dealt))
  const maxTaken = Math.max(MIN_SCALE, ...turns.map(({ taken }) => taken))
  const latest = turns[turns.length - 1]
  // 数値は1ターン分だけ出す。何も指していなければ最新のターン
  const labeledTurn = hoveredTurn ?? latest?.turn

  return (
    <div
      className="chart damage-chart"
      role="img"
      aria-label={latest ? `Turn ${latest.turn}: dealt ${latest.dealt}, taken ${latest.taken}` : 'No damage yet'}
      // 上下で同じ長さが同じダメージ量になるよう、最大値の比で場所を分ける
      style={{ gridTemplateRows: `minmax(0, ${maxDealt}fr) minmax(0, ${maxTaken}fr) auto` }}
    >
      <div className="damage-chart__baseline" />
      {Array.from({ length: SLOT_COUNT }, (_, slot) => {
        const sample = turns.at(slot)
        const turn = sample?.turn ?? slot + 1
        const isLabeled = sample !== undefined && turn === labeledTurn
        return (
          <div
            className={`damage-chart__slot${isLabeled ? ' damage-chart__slot--labeled' : ''}`}
            onPointerEnter={() => sample && setHoveredTurn(turn)}
            onPointerLeave={() => setHoveredTurn(null)}
            key={slot}
          >
            <Bar kind="dealt" value={sample?.dealt} max={maxDealt} isLabeled={isLabeled} />
            <Bar kind="taken" value={sample?.taken} max={maxTaken} isLabeled={isLabeled} />
            <span className="chart__axis-label">{turn}</span>
          </div>
        )
      })}
    </div>
  )
}

type BarProps = {
  kind: 'dealt' | 'taken'
  value: number | undefined
  max: number
  isLabeled: boolean
}

function Bar({ kind, value = 0, max, isLabeled }: BarProps) {
  return (
    <div className={`damage-chart__bar damage-chart__bar--${kind}`}>
      <div className="damage-chart__fill" style={{ height: `${(value / max) * 100}%` }}>
        {isLabeled && <span className="damage-chart__value">{value}</span>}
      </div>
    </div>
  )
}

/** 見出しの右に置く色の説明 */
export function DamageLegend() {
  return (
    <span className="chart-legend">
      <span className="chart-legend__item chart-legend__item--dealt">DEALT</span>
      <span className="chart-legend__item chart-legend__item--taken">TAKEN</span>
    </span>
  )
}
