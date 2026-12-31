import { useState } from 'react'
import { ENEMY_MARKERS } from '../../../types/game'
import type { TurnSample } from '../battleTelemetry'
import { ChartTooltip } from './ChartTooltip'

/** 横軸に最低限とるターン数。戦闘の始めに線が横いっぱいへ伸びないようにする */
const MIN_TURNS = 5

/** 記号同士が重ならないために必要な、縦の間隔（グラフの高さに対する割合） */
const LABEL_CLEARANCE = 0.15

type Props = {
  samples: TurnSample[]
  /** 縦軸の上限。敵味方の最大HPのうち、いちばん大きいもの */
  maxHp: number
}

type Series = { key: string; symbol: string; color: string; hps: number[] }

/** 全員の HP の移り変わりを、1つの折れ線グラフで見せる。 */
export function HpTrendPanel({ samples, maxHp }: Props) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  const turnCount = Math.max(MIN_TURNS, samples.length - 1)
  const getX = (index: number) => index / turnCount
  const getY = (hp: number) => hp / maxHp

  const series: Series[] = [
    { key: 'player', symbol: 'YOU', color: 'var(--moai-text)', hps: samples.map(({ playerHp }) => playerHp) },
    ...samples[0].enemyHps.map((_, enemyIndex) => ({
      key: `enemy-${enemyIndex}`,
      ...ENEMY_MARKERS[enemyIndex % ENEMY_MARKERS.length],
      hps: samples.map(({ enemyHps }) => enemyHps[enemyIndex]),
    })),
  ]
  const latest = samples[samples.length - 1]
  const hovered = hoveredIndex === null ? undefined : samples[hoveredIndex]

  return (
    <div
      className="chart hp-trend"
      role="img"
      aria-label={`HP after turn ${latest.turn}: you ${latest.playerHp}, enemies ${latest.enemyHps.join(', ')}`}
    >
      <div className="chart__plot">
        {[0, maxHp / 2, maxHp].map((hp) => (
          <div className="chart__gridline" style={{ bottom: `${getY(hp) * 100}%` }} key={hp}>
            <span className="chart__tick">{hp}</span>
          </div>
        ))}

        <div className="hp-trend__data">
          {/* 縦横を枠いっぱいに伸ばす。線の太さは伸ばさない */}
          <svg className="hp-trend__lines" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
            {series.map(({ key, color, hps }) => {
              const points = hps.map((hp, index) => `${getX(index)},${1 - getY(hp)}`)
              return (
                <g key={key}>
                  {key === 'player' && (
                    <polygon
                      className="hp-trend__area"
                      points={`0,1 ${points.join(' ')} ${getX(hps.length - 1)},1`}
                    />
                  )}
                  <polyline points={points.join(' ')} stroke={color} />
                </g>
              )
            })}
          </svg>

          {hoveredIndex !== null && (
            <div className="hp-trend__cursor" style={{ left: `${getX(hoveredIndex) * 100}%` }} />
          )}
          {/* 点より広い範囲で反応させる */}
          {samples.map(({ turn }, index) => (
            <div
              className="hp-trend__hit"
              style={{ left: `${getX(index) * 100}%`, width: `${100 / turnCount}%` }}
              onPointerEnter={() => setHoveredIndex(index)}
              onPointerLeave={() => setHoveredIndex(null)}
              key={turn}
            />
          ))}
          {hovered && hoveredIndex !== null && (
            <ChartTooltip position={getX(hoveredIndex)}>
              <span className="chart-tooltip__title">TURN {hovered.turn}</span>
              {series.map(({ key, symbol, color, hps }) => (
                <span className="chart-tooltip__row" key={key}>
                  <span style={{ color }}>{symbol}</span>
                  <span>{hps[hoveredIndex]}</span>
                </span>
              ))}
            </ChartTooltip>
          )}

          {/* 線の先に、だれの線かを示す */}
          <div
            className="hp-trend__ends"
            style={{ left: `${getX(samples.length - 1) * 100}%` }}
            aria-hidden="true"
          >
            {placeEndLabels(series, maxHp).map(({ key, symbol, color, hp, left }) => (
              <span
                className="hp-trend__end"
                style={{ color, bottom: `${getY(hp) * 100}%`, left: `${left}rem` }}
                key={key}
              >
                {symbol}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

type EndLabel = Pick<Series, 'key' | 'symbol' | 'color'> & { hp: number; left: number }

/** 生きている人の記号を線の先に置く。高さが近くて重なるものだけ、右へずらす。 */
function placeEndLabels(series: Series[], maxHp: number): EndLabel[] {
  const placed: (EndLabel & { width: number })[] = []
  for (const { key, symbol, color, hps } of series) {
    const hp = hps[hps.length - 1]
    if (hp <= 0) continue
    const left = Math.max(0, ...placed
      .filter((label) => Math.abs(label.hp - hp) / maxHp < LABEL_CLEARANCE)
      .map((label) => label.left + label.width))
    placed.push({ key, symbol, color, hp, left, width: symbol.length > 1 ? 1.625 : 0.875 })
  }
  return placed
}
