import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { DashboardBar } from './DashboardBar'
import { DashboardPanel } from './DashboardPanel'
import { loadLayout, saveLayout } from './layoutStorage'
import {
  addPanel,
  computeLayout,
  findDropPlace,
  findNeighbor,
  fitsInArea,
  listPanelIds,
  moveGutter,
  movePanel,
  removePanel,
  swapPanels,
  type ComputedLayout,
  type Gutter,
  type LayoutNode,
  type Rect,
  type Side,
} from './layoutTree'
import { fitPanel } from './panelFit'
import { PANEL_IDS, getPanelDef, type PanelId, type Size } from './panelRegistry'
import { useLayoutArea } from './useLayoutArea'
import './BattleDashboard.css'

export type PanelContent = {
  body: ReactNode
  /** 見出しの右側に置くもの（凡例や切り替えボタン） */
  aside?: ReactNode
}

type Props = {
  panels: Record<PanelId, PanelContent>
  /** 編集していないときに、上のバーに出す情報 */
  status: ReactNode
}

/** ドラッグ中のパネル。next は、今離した場合の配置（置けない場所なら null） */
type PanelDrag = { id: PanelId; x: number; y: number; next: LayoutNode | null }

/** ドラッグ中のつまみ。guide は、ほかのパネルの端と線がそろった位置 */
type GutterDrag = { key: string; offset: number; guide: number | null }

/** この距離（rem）まで近づいたら、ほかのパネルの端に吸い付かせる */
const SNAP_DISTANCE = 0.75
/** 矢印キー1回で動く距離（rem） */
const KEY_STEP = 0.5

/** パネルの高さに対する、立ち上がりの切り口の傾き */
const INTRO_SLANT = 0.45

const ARROW_SIDES: Record<string, Side> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'top',
  ArrowDown: 'bottom',
}

/** パネルを並べるダッシュボード。編集中は、パネルの移動・大きさの変更・出し入れができる。 */
export function BattleDashboard({ panels, status }: Props) {
  const [layout, setLayout] = useState<LayoutNode>(loadLayout)
  const [isEditing, setIsEditing] = useState(false)
  const [panelDrag, setPanelDrag] = useState<PanelDrag | null>(null)
  const [gutterDrag, setGutterDrag] = useState<GutterDrag | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const area = useLayoutArea(gridRef)

  const computed = useMemo(
    () => (area ? computeLayout(layout, area) : { panels: {}, gutters: [] }),
    [layout, area],
  )

  const changeLayout = (next: LayoutNode) => {
    setLayout(next)
    saveLayout(next)
  }

  const getPoint = (event: PointerEvent) => {
    const rect = gridRef.current?.getBoundingClientRect()
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
  }

  // ─── パネルの移動 ───

  const dragPanel = (id: PanelId, event: PointerEvent) => {
    if (!area) return
    const { x, y } = getPoint(event)
    const place = findDropPlace(computed, area.size, id, x, y)
    const next = place && movePanel(layout, id, place)
    setPanelDrag({ id, x, y, next: next && fitsInArea(next, area) ? next : null })
  }

  const dropPanel = () => {
    if (panelDrag?.next) changeLayout(panelDrag.next)
    setPanelDrag(null)
  }

  const handlePanelKeyDown = (id: PanelId, event: KeyboardEvent) => {
    const side = ARROW_SIDES[event.key]
    if (side) {
      event.preventDefault()
      const neighborId = findNeighbor(computed, id, side)
      const next = neighborId && swapPanels(layout, id, neighborId)
      if (next && area && fitsInArea(next, area)) changeLayout(next)
    }
    if (event.key === 'Delete' && !getPanelDef(id).isRequired) changeLayout(removePanel(layout, id))
  }

  // ─── 大きさの変更 ───

  const resize = (gutter: Gutter, position: number) => {
    if (area) changeLayout(moveGutter(layout, gutter, position, area))
  }

  const dragGutter = (gutter: Gutter, event: PointerEvent) => {
    if (!area || !gutterDrag) return
    const { x, y } = getPoint(event)
    const position = (gutter.direction === 'row' ? x : y) - gutterDrag.offset
    const guide = findSnapLine(computed, gutter, position, SNAP_DISTANCE * area.rem)
    setGutterDrag({ ...gutterDrag, guide })
    resize(gutter, guide ?? position)
  }

  const handleGutterKeyDown = (gutter: Gutter, event: KeyboardEvent) => {
    const side = ARROW_SIDES[event.key]
    if (!side || !area) return
    const isAlong = gutter.direction === 'row'
      ? side === 'left' || side === 'right'
      : side === 'top' || side === 'bottom'
    if (!isAlong) return
    event.preventDefault()
    const sign = side === 'left' || side === 'top' ? -1 : 1
    resize(gutter, gutter.position + sign * KEY_STEP * area.rem)
  }

  const togglePanel = (id: PanelId) => {
    if (listPanelIds(layout).includes(id)) {
      changeLayout(removePanel(layout, id))
      return
    }
    const next = area && addPanel(layout, id, area)
    if (next) changeLayout(next)
  }

  const dropPreview = panelDrag?.next && area
    ? computeLayout(panelDrag.next, area).panels[panelDrag.id]
    : undefined

  return (
    <div className="battle-screen">
      <DashboardBar
        isEditing={isEditing}
        status={status}
        layout={layout}
        canAdd={(id) => area !== null && addPanel(layout, id, area) !== null}
        onTogglePanel={togglePanel}
        onSelectPreset={changeLayout}
        onToggleEditing={() => setIsEditing(!isEditing)}
      />

      <div
        className={[
          'battle-dashboard__grid',
          isEditing ? 'battle-dashboard__grid--editing' : '',
          // つまみを動かしている間は、指に遅れずに付いてくるようアニメーションを切る
          gutterDrag ? 'battle-dashboard__grid--resizing' : '',
        ].filter(Boolean).join(' ')}
        ref={gridRef}
      >
        {/* 配置が変わっても作り直されないよう、常に同じ順番で並べる */}
        {area && PANEL_IDS.map((id) => {
          const rect = computed.panels[id]
          if (!rect) return null
          return (
            <DashboardPanel
              title={getPanelDef(id).title}
              aside={panels[id].aside}
              fit={fitPanel(id, { width: rect.width / area.rem, height: rect.height / area.rem })}
              style={{ ...toStyle(rect), ...getIntroStyle(rect, area.size) }}
              isEditing={isEditing}
              isDragging={panelDrag?.id === id}
              onRemove={getPanelDef(id).isRequired ? null : () => togglePanel(id)}
              onDrag={(event) => dragPanel(id, event)}
              onDrop={dropPanel}
              onCancel={() => setPanelDrag(null)}
              onKeyDown={(event) => handlePanelKeyDown(id, event)}
              key={id}
            >
              {panels[id].body}
            </DashboardPanel>
          )
        })}

        {isEditing && computed.gutters.map((gutter) => {
          const key = [...gutter.path, gutter.index].join('-')
          return (
            <div
              className={`dash-gutter dash-gutter--${gutter.direction}${gutterDrag?.key === key ? ' dash-gutter--active' : ''}`}
              style={toStyle(gutter.rect)}
              role="separator"
              tabIndex={0}
              aria-label="Resize panels"
              aria-orientation={gutter.direction === 'row' ? 'vertical' : 'horizontal'}
              aria-valuemin={gutter.min}
              aria-valuemax={gutter.max}
              aria-valuenow={gutter.position}
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId)
                const { x, y } = getPoint(event)
                const point = gutter.direction === 'row' ? x : y
                setGutterDrag({ key, offset: point - gutter.position, guide: null })
              }}
              onPointerMove={(event) => gutterDrag?.key === key && dragGutter(gutter, event)}
              onPointerUp={() => setGutterDrag(null)}
              onPointerCancel={() => setGutterDrag(null)}
              onKeyDown={(event) => handleGutterKeyDown(gutter, event)}
              key={key}
            />
          )
        })}

        {gutterDrag && gutterDrag.guide !== null && area && (
          <SnapGuide gutter={computed.gutters.find((gutter) => (
            [...gutter.path, gutter.index].join('-') === gutterDrag.key
          ))} />
        )}
        {dropPreview && <div className="dash-drop-preview" style={toStyle(dropPreview)} />}
        {panelDrag && (
          <div
            className={`dash-drag-label${panelDrag.next ? '' : ' dash-drag-label--blocked'}`}
            style={{ left: panelDrag.x, top: panelDrag.y }}
          >
            {getPanelDef(panelDrag.id).title}
          </div>
        )}
      </div>
    </div>
  )
}

/** 線がそろったことを、画面の端から端まで通る線で知らせる。 */
function SnapGuide({ gutter }: { gutter: Gutter | undefined }) {
  if (!gutter) return null
  const { rect, direction } = gutter
  return (
    <div
      className="dash-snap-guide"
      style={direction === 'row'
        ? { left: rect.left, width: rect.width, top: 0, bottom: 0 }
        : { top: rect.top, height: rect.height, left: 0, right: 0 }}
    />
  )
}

/** 近くにある、同じ向きのほかのつまみの位置。そろえると、パネルをまたいで線が通る。 */
function findSnapLine(
  layout: ComputedLayout,
  gutter: Gutter,
  position: number,
  distance: number,
): number | null {
  const lines = layout.gutters
    .filter((other) => other.direction === gutter.direction && !isSameGutter(other, gutter))
    // 自分を動かすと一緒に動いてしまう、内側のつまみは除く
    .filter((other) => !isInside(other.path, gutter.path))
    .map((other) => other.position)
    .filter((line) => line >= gutter.min && line <= gutter.max)
    .filter((line) => Math.abs(line - position) <= distance)
  if (lines.length === 0) return null
  return lines.reduce((best, line) => (
    Math.abs(line - position) < Math.abs(best - position) ? line : best
  ))
}

function isSameGutter(a: Gutter, b: Gutter): boolean {
  return a.index === b.index && a.path.join() === b.path.join()
}

function isInside(path: number[], parentPath: number[]): boolean {
  return path.length > parentPath.length && parentPath.every((step, i) => path[i] === step)
}

/**
 * 戦闘開始時に、パネルが立ち上がる動きの向きと順番（BattleIntro.css）。
 * 左から右へ、上下の中央から外側へ順に開き、画面全体で「>」の形に見せる。
 */
function getIntroStyle(rect: Rect, size: Size): CSSProperties {
  const middle = size.height / 2
  const center = rect.top + rect.height / 2
  const distance = Math.abs(center - middle) / middle
  return {
    '--intro-upper': center <= middle ? 1 : 0,
    '--intro-slant': `${Math.round(rect.height * INTRO_SLANT)}px`,
    '--intro-delay': `${Math.round(120 * (1 + rect.left / size.width + distance))}ms`,
  } as CSSProperties
}

function toStyle({ left, top, width, height }: Rect): CSSProperties {
  return { left, top, width, height }
}
