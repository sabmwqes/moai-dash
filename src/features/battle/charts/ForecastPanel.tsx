import type { DicePairing } from '../../../types/game'
import { ENEMY_MARKERS, STATUS_REGISTRY } from '../../../types/game'
import type { PairingForecast } from '../battleForecast'

const PAIRINGS: DicePairing[] = ['AB-CD', 'AC-BD', 'AD-BC']
/** 棒の長さの下限。小さなダメージだけのときに、棒が大げさに伸びないようにする */
const MIN_SCALE = 10

type Props = {
  /** ダイスを振る前は空 */
  forecasts: PairingForecast[]
  selectedPairing: DicePairing | null
  hoveredPairing: DicePairing | null
  onSelectPairing: (pairing: DicePairing) => void
  onHoverPairing: (pairing: DicePairing | null) => void
}

/**
 * 3通りの組み合わせの結果を並べて比べる。
 * ACTIONS パネルと同じく、左が敵、中央が出目、右が自分。
 */
export function ForecastPanel({
  forecasts,
  selectedPairing,
  hoveredPairing,
  onSelectPairing,
  onHoverPairing,
}: Props) {
  // 左右で同じ長さが同じダメージ量になるよう、目盛りは共通にする
  const max = Math.max(MIN_SCALE, ...forecasts.flatMap(({ dealt, taken }) => [dealt, taken]))

  return (
    <div className="forecast">
      {PAIRINGS.map((pairing, index) => {
        const forecast = forecasts.at(index)
        const isActive = pairing === (hoveredPairing ?? selectedPairing)
        return (
          <button
            type="button"
            className={`forecast__row${isActive ? ' forecast__row--active' : ''}`}
            disabled={!forecast}
            aria-pressed={pairing === selectedPairing}
            aria-label={forecast ? describeForecast(forecast) : 'Roll the dice to see the forecast'}
            onClick={() => onSelectPairing(pairing)}
            onPointerEnter={() => forecast && onHoverPairing(pairing)}
            onPointerLeave={() => onHoverPairing(null)}
            onFocus={() => onHoverPairing(pairing)}
            onBlur={() => onHoverPairing(null)}
            key={pairing}
          >
            <span className="forecast__track forecast__track--taken">
              <span className="forecast__bar" style={{ width: `${((forecast?.taken ?? 0) / max) * 100}%` }} />
            </span>
            <span className="forecast__value">{forecast?.taken}</span>
            <span className="forecast__sums">
              <span>{forecast?.sums[0] ?? '·'}</span>
              <span className="forecast__separator">+</span>
              <span>{forecast?.sums[1] ?? '·'}</span>
            </span>
            <span className="forecast__value forecast__value--dealt">{forecast?.dealt}</span>
            <span className="forecast__track">
              <span className="forecast__bar" style={{ width: `${((forecast?.dealt ?? 0) / max) * 100}%` }} />
            </span>

            {/* 数字だけでは分からない結果。棒の外側の端に寄せる */}
            {forecast && (
              <>
                <span className="forecast__notes forecast__notes--taken">
                  {forecast.isDefeat && <span className="forecast__fatal">FATAL</span>}
                  {forecast.inflicted.map(({ id, value }) => (
                    <span key={id}>{STATUS_REGISTRY[id].icon}{value}</span>
                  ))}
                </span>
                <span className="forecast__notes forecast__notes--dealt">
                  {forecast.defeated.length > 0 && <span>KO</span>}
                  {forecast.defeated.map((enemyIndex) => {
                    const { symbol, color } = ENEMY_MARKERS[enemyIndex % ENEMY_MARKERS.length]
                    return <span style={{ color }} key={enemyIndex}>{symbol}</span>
                  })}
                </span>
              </>
            )}
          </button>
        )
      })}
    </div>
  )
}

/** 画面に出ている結果を、読み上げ用の1文にする。 */
function describeForecast({ sums, dealt, taken, defeated, inflicted, isDefeat }: PairingForecast): string {
  return [
    `${sums.join(' and ')}: deal ${dealt}`,
    defeated.length > 0 && `defeat ${defeated.length}`,
    `take ${taken}`,
    ...inflicted.map(({ id, value }) => `${STATUS_REGISTRY[id].name} ${value}`),
    isDefeat && 'fatal',
  ].filter(Boolean).join(', ')
}

/** 見出しの右に置く色の説明。左右の並びは棒と合わせる */
export function ForecastLegend() {
  return (
    <span className="chart-legend">
      <span className="chart-legend__item chart-legend__item--taken">TAKE</span>
      <span className="chart-legend__item chart-legend__item--dealt">DEAL</span>
    </span>
  )
}
