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
import { getToggleId } from './toggleId'
import { DashboardPanel } from './DashboardPanel'
import { loadLayout, saveLayout } from './layoutStorage'
import {
  addPanel,
  canChangeTo,
  computeLayout,
  findDropPlace,
  findNeighbor,
  findSnapLine,
  getGutterSides,
  listPanelIds,
  moveGutter,
  movePanel,
  removePanel,
  swapPanels,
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

/** 外したパネルと、その前後の配置 */
type Removal = { id: PanelId; before: LayoutNode; after: LayoutNode }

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
  const [removals, setRemovals] = useState<Removal[]>([])
  const gridRef = useRef<HTMLDivElement>(null)
  const area = useLayoutArea(gridRef)

  const computed = useMemo(
    () => (area ? computeLayout(layout, area) : { panels: {}, gutters: [], root: layout }),
    [layout, area],
  )

  const changeLayout = (next: LayoutNode) => {
    setLayout(next)
    saveLayout(next)
    // ドラッグ中に別の操作で配置が変わったら、古い配置から求めた置き場所は使わない
    setPanelDrag(null)
  }

  const toggleEditing = () => {
    // つかんだまま終えると、離したことを受け取れない
    setPanelDrag(null)
    setGutterDrag(null)
    setIsEditing(!isEditing)
  }

  const getPoint = (event: PointerEvent) => {
    const rect = gridRef.current?.getBoundingClientRect()
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) }
  }

  // ─── パネルの移動 ───

  const dragPanel = (id: PanelId, event: PointerEvent) => {
    if (!area) return
    const { x, y } = getPoint(event)
    const next = movePanel(layout, id, findDropPlace(computed, area.gap, id, x, y), area)
    setPanelDrag({ id, x, y, next: canChangeTo(next, layout, area) ? next : null })
  }

  const dropPanel = () => {
    if (panelDrag?.next && panelDrag.next !== layout) changeLayout(panelDrag.next)
    setPanelDrag(null)
  }

  const handlePanelKeyDown = (id: PanelId, event: KeyboardEvent) => {
    const side = ARROW_SIDES[event.key]
    if (side) {
      event.preventDefault()
      const neighborId = findNeighbor(computed, id, side)
      const next = neighborId && swapPanels(layout, id, neighborId)
      if (next && area && canChangeTo(next, layout, area)) changeLayout(next)
    }
    if (event.key === 'Delete' && !getPanelDef(id).isRequired) removeFocusedPanel(id)
  }

  // ─── 大きさの変更 ───

  const resize = (gutter: Gutter, position: number) => {
    // 表示どおりの大きさから動かし、触っていない境目を動かさない
    changeLayout(moveGutter(computed, gutter, position))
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

  // ─── パネルの出し入れ ───

  /** 外した直後に付け直すなら、元の場所に戻す。それ以外は、置き場所を自動で決める。 */
  const getLayoutWith = (id: PanelId): LayoutNode | null => {
    if (!area) return null
    const last = removals.at(-1)
    const canRestore = last?.id === id && last.after === layout && canChangeTo(last.before, layout, area)
    return canRestore ? last.before : addPanel(layout, id, area)
  }

  const togglePanel = (id: PanelId) => {
    if (listPanelIds(layout).includes(id)) {
      const after = removePanel(layout, id)
      changeLayout(after)
      // 続けて外している間だけ覚えておく。ほかの操作をはさんだら、元の場所には意味がなくなる
      const history = removals.at(-1)?.after === layout ? removals : []
      setRemovals([...history, { id, before: layout, after }])
      return
    }
    const next = getLayoutWith(id)
    if (next === null) return
    changeLayout(next)
    setRemovals(next === removals.at(-1)?.before ? removals.slice(0, -1) : [])
  }

  /** パネル側の操作で外す。フォーカスが行き場をなくさないよう、付け直すボタンに移す。 */
  const removeFocusedPanel = (id: PanelId) => {
    document.getElementById(getToggleId(id))?.focus()
    togglePanel(id)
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
        canAdd={(id) => getLayoutWith(id) !== null}
        onTogglePanel={togglePanel}
        onSelectPreset={changeLayout}
        onToggleEditing={toggleEditing}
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
              onRemove={getPanelDef(id).isRequired ? null : () => removeFocusedPanel(id)}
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
          const key = getGutterKey(gutter)
          return (
            <div
              className={`dash-gutter dash-gutter--${gutter.direction}${gutterDrag?.key === key ? ' dash-gutter--active' : ''}`}
              style={toStyle(gutter.rect)}
              role="separator"
              tabIndex={0}
              aria-label={`Resize ${getGutterSides(layout, gutter).map(joinTitles).join(' and ')}`}
              aria-orientation={gutter.direction === 'row' ? 'vertical' : 'horizontal'}
              aria-valuemin={gutter.min}
              aria-valuemax={gutter.max}
              aria-valuenow={gutter.position}
              onPointerDown={(event) => {
                if (event.button !== 0 || !event.isPrimary) return
                event.currentTarget.setPointerCapture(event.pointerId)
                const { x, y } = getPoint(event)
                const point = gutter.direction === 'row' ? x : y
                setGutterDrag({ key, offset: point - gutter.position, guide: null })
              }}
              onPointerMove={(event) => gutterDrag?.key === key && dragGutter(gutter, event)}
              onLostPointerCapture={() => setGutterDrag(null)}
              onKeyDown={(event) => handleGutterKeyDown(gutter, event)}
              key={key}
            />
          )
        })}

        {gutterDrag && gutterDrag.guide !== null && area && (
          <SnapGuide gutter={computed.gutters.find((gutter) => getGutterKey(gutter) === gutterDrag.key)} />
        )}
        {dropPreview && <div className="dash-drop-preview" style={toStyle(dropPreview)} />}
        {panelDrag && (
          <div
            className={`dash-drag-label${panelDrag.next ? '' : ' dash-drag-label--blocked'}`}
            style={{ top: panelDrag.y, '--drag-x': `${panelDrag.x}px` } as CSSProperties}
          >
            <span className="dash-drag-label__text">
              {getPanelDef(panelDrag.id).title}{panelDrag.next ? '' : ' — NO SPACE'}
            </span>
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

function joinTitles(ids: PanelId[]): string {
  return ids.map((id) => getPanelDef(id).title).join(', ')
}

function getGutterKey({ path, index }: Gutter): string {
  return [...path, index].join('-')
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
