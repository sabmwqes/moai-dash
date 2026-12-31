import { DASH_ICONS, type IconName } from './dashIcons'
import { computeLayout, type LayoutNode } from './layoutTree'

/** ボタンの文字に添える絵。意味は文字や aria-label で伝えるので、読み上げの対象にしない。 */
export function DashIcon({ name }: { name: IconName }) {
  return (
    <svg className="dash-icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={DASH_ICONS[name]} />
    </svg>
  )
}

/** 縮小図の大きさ。太い線を引かなくても形が分かるよう、パネルを塗りつぶして描く */
const MAP_SIZE = { width: 16, height: 13 }

/** 配置の縮小図。配置の定義から描くので、定義を変えれば絵も変わる。 */
export function LayoutIcon({ layout }: { layout: LayoutNode }) {
  const { panels } = computeLayout(layout, {
    size: MAP_SIZE,
    gap: 1,
    getMinSize: () => ({ width: 1, height: 1 }),
  })
  return (
    <svg
      className="dash-icon dash-icon--map"
      viewBox={`0 0 ${MAP_SIZE.width} ${MAP_SIZE.height}`}
      aria-hidden="true"
    >
      {Object.entries(panels).map(([id, { left, top, width, height }]) => (
        <rect x={left} y={top} width={width} height={height} key={id} />
      ))}
    </svg>
  )
}
