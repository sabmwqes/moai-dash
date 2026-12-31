import type { DiceSum } from '../../../types/game'
import type { TurnSample } from '../battleTelemetry'
import { ALL_SUMS } from '../battleUtils'

/** 4面ダイス2個の合計が、その出目になる確率 */
const SUM_ODDS: Record<DiceSum, number> = {
  2: 1 / 16,
  3: 2 / 16,
  4: 3 / 16,
  5: 4 / 16,
  6: 3 / 16,
  7: 2 / 16,
  8: 1 / 16,
}
/** 縦の目盛りの下限（回数） */
const MIN_SCALE = 4

type Props = {
  samples: TurnSample[]
}

/** この戦闘で作った出目の回数を、運まかせの場合の平均と比べる。 */
export function RollsPanel({ samples }: Props) {
  const sums = samples.flatMap((sample) => sample.sums)
  const bars = ALL_SUMS.map((sum) => ({
    sum,
    count: sums.filter((made) => made === sum).length,
    average: sums.length * SUM_ODDS[sum],
  }))
  const max = Math.max(MIN_SCALE, ...bars.flatMap(({ count, average }) => [count, average]))

  return (
    <div
      className="chart rolls-chart"
      role="img"
      aria-label={`Sums made: ${bars.map(({ sum, count }) => `${sum} ×${count}`).join(', ')}`}
    >
      {bars.map(({ sum, count, average }) => (
        <div className="rolls-chart__slot" key={sum}>
          <div className="rolls-chart__plot">
            <div className="rolls-chart__fill" style={{ height: `${(count / max) * 100}%` }}>
              {count > 0 && <span className="rolls-chart__value">{count}</span>}
            </div>
            {average > 0 && (
              <div className="rolls-chart__average" style={{ bottom: `${(average / max) * 100}%` }} />
            )}
          </div>
          <span className="chart__axis-label">{sum}</span>
        </div>
      ))}
    </div>
  )
}

export function RollsLegend() {
  return (
    <span className="chart-legend">
      <span className="chart-legend__item chart-legend__item--average">AVERAGE</span>
    </span>
  )
}
