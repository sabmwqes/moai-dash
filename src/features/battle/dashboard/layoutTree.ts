// ============================================================
// パネルの配置
//
// 画面を「横に並べる」「縦に積む」の入れ子で分割する（タイル型）。
// どう動かしてもパネル同士は重ならず、すき間もできず、画面からはみ出さない。
// ============================================================

import { PANEL_IDS, getPanelDef, isPanelId, type PanelId, type Size } from './panelRegistry'

/** row: 左右に並べる / column: 上下に積む */
export type SplitDirection = 'row' | 'column'

export type PanelNode = { kind: 'panel'; id: PanelId; weight: number }
export type SplitNode = {
  kind: 'split'
  direction: SplitDirection
  weight: number
  children: LayoutNode[]
}
/** weight は、同じ親の中での大きさの比率 */
export type LayoutNode = PanelNode | SplitNode

export type Side = 'left' | 'right' | 'top' | 'bottom'

/** ドラッグしたパネルの置き方 */
export type DropPlace =
  | { kind: 'swap'; targetId: PanelId }
  | { kind: 'beside'; targetId: PanelId; side: Side }
  | { kind: 'edge'; side: Side }

export type Rect = { left: number; top: number; width: number; height: number }

/** パネルとパネルの間。ドラッグすると両側の大きさが変わる */
export type Gutter = {
  /** 分割までの道順。根から順に、何番目の子かを並べる */
  path: number[]
  /** この番号の子と、次の子の間にある */
  index: number
  direction: SplitDirection
  rect: Rect
  /** 分割方向での現在位置と、動かせる範囲 */
  position: number
  min: number
  max: number
}

export type LayoutArea = {
  size: Size
  gap: number
  getMinSize: (id: PanelId) => Size
}

export type ComputedLayout = {
  panels: Partial<Record<PanelId, Rect>>
  gutters: Gutter[]
}

// ─── 組み立て ────────────────────────────────────────────────

export function panel(id: PanelId, weight = 1): PanelNode {
  return { kind: 'panel', id, weight }
}

export function row(weight: number, ...children: LayoutNode[]): SplitNode {
  return { kind: 'split', direction: 'row', weight, children }
}

export function column(weight: number, ...children: LayoutNode[]): SplitNode {
  return { kind: 'split', direction: 'column', weight, children }
}

export function listPanelIds(node: LayoutNode): PanelId[] {
  return node.kind === 'panel' ? [node.id] : node.children.flatMap(listPanelIds)
}

// ─── 座標の計算 ──────────────────────────────────────────────

/** 分割の木から、各パネルと、その間のつまみの座標を求める。 */
export function computeLayout(root: LayoutNode, area: LayoutArea): ComputedLayout {
  const result: ComputedLayout = { panels: {}, gutters: [] }
  placeNode(root, { left: 0, top: 0, ...area.size }, [], area, result)
  return result
}

function placeNode(
  node: LayoutNode,
  rect: Rect,
  path: number[],
  area: LayoutArea,
  result: ComputedLayout,
) {
  if (node.kind === 'panel') {
    result.panels[node.id] = rect
    return
  }

  const isRow = node.direction === 'row'
  const start = isRow ? rect.left : rect.top
  const mins = node.children.map((child) => getAlong(getMinSize(child, area), node.direction))
  const sizes = getChildSizes(node, rect, area)

  let position = start
  node.children.forEach((child, index) => {
    const size = sizes[index]
    const childRect = isRow
      ? { ...rect, left: position, width: size }
      : { ...rect, top: position, height: size }
    placeNode(child, childRect, [...path, index], area, result)

    if (index < node.children.length - 1) {
      const end = position + size
      result.gutters.push({
        path,
        index,
        direction: node.direction,
        rect: isRow
          ? { ...rect, left: end, width: area.gap }
          : { ...rect, top: end, height: area.gap },
        position: end,
        min: Math.min(end, position + mins[index]),
        max: Math.max(end, end + sizes[index + 1] - mins[index + 1]),
      })
      position = end + area.gap
    }
  })
}

function getChildSizes(node: SplitNode, rect: Rect, area: LayoutArea): number[] {
  const total = getAlong(rect, node.direction) - area.gap * (node.children.length - 1)
  return distribute(
    total,
    node.children.map((child) => child.weight),
    node.children.map((child) => getAlong(getMinSize(child, area), node.direction)),
  )
}

/** 合計を比率で分ける。最小値を下回る項目は最小値にし、残りを分け直す。 */
export function distribute(total: number, weights: number[], mins: number[]): number[] {
  const minTotal = sumOf(mins)
  // 画面が小さすぎるときは、全員を同じ割合で縮める
  if (minTotal >= total) return roundSizes(mins.map((min) => (min / minTotal) * total))

  const isFixed = mins.map(() => false)
  const getSizes = () => {
    const free = total - sumOf(mins.filter((_, i) => isFixed[i]))
    const freeWeight = sumOf(weights.filter((_, i) => !isFixed[i]))
    return weights.map((weight, i) => (isFixed[i] ? mins[i] : (free * weight) / freeWeight))
  }

  let sizes = getSizes()
  while (sizes.some((size, i) => !isFixed[i] && size < mins[i])) {
    sizes.forEach((size, i) => {
      if (size < mins[i]) isFixed[i] = true
    })
    sizes = getSizes()
  }
  return roundSizes(sizes)
}

/** 境目の位置を整数にそろえる。大きさを別々に丸めると、合計や線の位置が1ずれる。 */
function roundSizes(sizes: number[]): number[] {
  let exact = 0
  let rounded = 0
  return sizes.map((size) => {
    exact += size
    const next = Math.round(exact)
    const roundedSize = next - rounded
    rounded = next
    return roundedSize
  })
}

/** 中のパネルがすべて読める、最小の大きさ */
export function getMinSize(node: LayoutNode, area: LayoutArea): Size {
  if (node.kind === 'panel') return area.getMinSize(node.id)

  const sizes = node.children.map((child) => getMinSize(child, area))
  const gaps = area.gap * (node.children.length - 1)
  const widths = sizes.map(({ width }) => width)
  const heights = sizes.map(({ height }) => height)
  return node.direction === 'row'
    ? { width: sumOf(widths) + gaps, height: Math.max(...heights) }
    : { width: Math.max(...widths), height: sumOf(heights) + gaps }
}

export function fitsInArea(root: LayoutNode, area: LayoutArea): boolean {
  const { width, height } = getMinSize(root, area)
  return width <= area.size.width && height <= area.size.height
}

function getAlong(size: Size, direction: SplitDirection): number {
  return direction === 'row' ? size.width : size.height
}

function sumOf(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

// ─── 配置の変更（元の木は書き換えない） ──────────────────────

/** パネルを外し、空いた場所を隣のパネルで埋める。最後の1枚は外せない。 */
export function removePanel(root: LayoutNode, id: PanelId): LayoutNode {
  return normalize(removeFrom(root, id) ?? root)
}

function removeFrom(node: LayoutNode, id: PanelId): LayoutNode | null {
  if (node.kind === 'panel') return node.id === id ? null : node
  const children = node.children
    .map((child) => removeFrom(child, id))
    .filter((child) => child !== null)
  return children.length > 0 ? { ...node, children } : null
}

/** 新しいパネルを、別のパネルの隣（その場所を半分に分ける）か、画面の端に置く。 */
export function insertPanel(
  root: LayoutNode,
  id: PanelId,
  place: Exclude<DropPlace, { kind: 'swap' }>,
): LayoutNode {
  if (place.kind === 'edge') {
    // 画面の端に置くときは、全体の 1/3 を使う
    return normalize(splitAt({ ...root, weight: 2 }, panel(id), place.side, 1))
  }
  return normalize(mapPanels(root, (node) => (
    node.id === place.targetId
      ? splitAt({ ...node, weight: 1 }, panel(id), place.side, node.weight)
      : node
  )))
}

function splitAt(node: LayoutNode, added: PanelNode, side: Side, weight: number): SplitNode {
  return {
    kind: 'split',
    direction: side === 'left' || side === 'right' ? 'row' : 'column',
    weight,
    children: side === 'left' || side === 'top' ? [added, node] : [node, added],
  }
}

/** すでにあるパネルを動かす。 */
export function movePanel(root: LayoutNode, id: PanelId, place: DropPlace): LayoutNode {
  if (place.kind === 'swap') return swapPanels(root, id, place.targetId)
  if (place.kind === 'beside' && place.targetId === id) return root
  return insertPanel(removePanel(root, id), id, place)
}

export function swapPanels(root: LayoutNode, a: PanelId, b: PanelId): LayoutNode {
  return mapPanels(root, (node) => {
    if (node.id === a) return { ...node, id: b }
    if (node.id === b) return { ...node, id: a }
    return node
  })
}

/** つまみを動かした結果を、両隣の比率に反映する。 */
export function moveGutter(
  root: LayoutNode,
  gutter: Gutter,
  position: number,
  area: LayoutArea,
): LayoutNode {
  const delta = Math.max(gutter.min, Math.min(position, gutter.max)) - gutter.position
  const resizeAt = (node: LayoutNode, rect: Rect, path: number[]): LayoutNode => {
    if (node.kind === 'panel') return node
    const sizes = getChildSizes(node, rect, area)

    if (path.length === 0) {
      return {
        ...node,
        children: node.children.map((child, index) => {
          if (index === gutter.index) return { ...child, weight: sizes[index] + delta }
          if (index === gutter.index + 1) return { ...child, weight: sizes[index] - delta }
          return { ...child, weight: sizes[index] }
        }),
      }
    }

    const [childIndex, ...rest] = path
    const childRect = node.direction === 'row'
      ? { ...rect, width: sizes[childIndex] }
      : { ...rect, height: sizes[childIndex] }
    return {
      ...node,
      children: node.children.map((child, index) => (
        index === childIndex ? resizeAt(child, childRect, rest) : child
      )),
    }
  }
  return resizeAt(root, { left: 0, top: 0, ...area.size }, gutter.path)
}

function mapPanels(node: LayoutNode, update: (node: PanelNode) => LayoutNode): LayoutNode {
  return node.kind === 'panel'
    ? update(node)
    : { ...node, children: node.children.map((child) => mapPanels(child, update)) }
}

/**
 * 子が1つだけになった分割をなくす。
 * 同じ向きの入れ子はまとめない。まとめると間隔の数え方が変わり、隣の列とそろえた線がずれる。
 */
function normalize(node: LayoutNode): LayoutNode {
  if (node.kind === 'panel') return node
  const children = node.children.map(normalize)
  return children.length === 1
    ? { ...children[0], weight: node.weight }
    : { ...node, children }
}

// ─── 置き場所を探す ──────────────────────────────────────────

/** 画面の端から、この割合の内側は「端に置く」とみなす */
const EDGE_ZONE = 0.025
/** パネルの中央のこの範囲に落とすと入れ替え、外側に落とすと隣に置く */
const SWAP_ZONE = 0.4

/** ドラッグ中の座標から、置き方を決める。自分の上にいる間は null。 */
export function findDropPlace(
  layout: ComputedLayout,
  size: Size,
  draggedId: PanelId,
  x: number,
  y: number,
): DropPlace | null {
  const edgeZone = size.height * EDGE_ZONE
  if (x < edgeZone) return { kind: 'edge', side: 'left' }
  if (x > size.width - edgeZone) return { kind: 'edge', side: 'right' }
  if (y < edgeZone) return { kind: 'edge', side: 'top' }
  if (y > size.height - edgeZone) return { kind: 'edge', side: 'bottom' }

  for (const targetId of PANEL_IDS) {
    const rect = layout.panels[targetId]
    if (!rect || targetId === draggedId) continue
    // パネルの中心を 0、端を ±1 とした位置
    const dx = ((x - rect.left) / rect.width) * 2 - 1
    const dy = ((y - rect.top) / rect.height) * 2 - 1
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue

    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWAP_ZONE) return { kind: 'swap', targetId }
    const side = Math.abs(dx) > Math.abs(dy)
      ? (dx < 0 ? 'left' : 'right')
      : (dy < 0 ? 'top' : 'bottom')
    return { kind: 'beside', targetId, side }
  }
  return null
}

/**
 * パネルを追加するときの置き場所を自動で決める。
 * 置ける場所をすべて試し、いちばん窮屈なパネルが最も楽になる配置を選ぶ。
 * どこに置いても読めなくなるときは null。
 */
export function addPanel(root: LayoutNode, id: PanelId, area: LayoutArea): LayoutNode | null {
  const sides: Side[] = ['bottom', 'right']
  let best: { layout: LayoutNode; comfort: number } | null = null

  for (const targetId of listPanelIds(root)) {
    for (const side of sides) {
      const layout = insertPanel(root, id, { kind: 'beside', targetId, side })
      if (!fitsInArea(layout, area)) continue
      const comfort = getComfort(layout, area)
      if (best === null || comfort > best.comfort) best = { layout, comfort }
    }
  }
  return best?.layout ?? null
}

/** 最小の大きさに対する余裕。最も窮屈なパネルの値を返す。 */
function getComfort(root: LayoutNode, area: LayoutArea): number {
  const { panels } = computeLayout(root, area)
  const ratios = listPanelIds(root).map((id) => {
    const rect = panels[id]
    const min = area.getMinSize(id)
    return rect ? Math.min(rect.width / min.width, rect.height / min.height) : 0
  })
  return Math.min(...ratios)
}

/** 指定した向きで隣り合うパネルのうち、最も長く接しているもの */
export function findNeighbor(layout: ComputedLayout, id: PanelId, side: Side): PanelId | null {
  const from = layout.panels[id]
  if (!from) return null

  const isHorizontal = side === 'left' || side === 'right'
  let best: { id: PanelId; distance: number; overlap: number } | null = null
  for (const otherId of PANEL_IDS) {
    const rect = layout.panels[otherId]
    if (!rect || otherId === id) continue
    const distance = {
      left: from.left - (rect.left + rect.width),
      right: rect.left - (from.left + from.width),
      top: from.top - (rect.top + rect.height),
      bottom: rect.top - (from.top + from.height),
    }[side]
    const overlap = isHorizontal
      ? Math.min(from.top + from.height, rect.top + rect.height) - Math.max(from.top, rect.top)
      : Math.min(from.left + from.width, rect.left + rect.width) - Math.max(from.left, rect.left)
    if (distance < 0 || overlap <= 0) continue
    if (
      best === null
      || distance < best.distance
      || (distance === best.distance && overlap > best.overlap)
    ) {
      best = { id: otherId, distance, overlap }
    }
  }
  return best?.id ?? null
}

// ─── 保存データの検証 ────────────────────────────────────────

/** 保存されていた値が正しい配置なら返す。壊れていたり、必須のパネルがなければ null。 */
export function parseLayout(value: unknown): LayoutNode | null {
  const root = parseNode(value)
  if (root === null) return null

  const ids = listPanelIds(root)
  const hasDuplicate = new Set(ids).size !== ids.length
  const hasRequired = PANEL_IDS.every((id) => !getPanelDef(id).isRequired || ids.includes(id))
  return hasDuplicate || !hasRequired ? null : normalize(root)
}

function parseNode(value: unknown): LayoutNode | null {
  if (typeof value !== 'object' || value === null) return null
  const node = value as Record<string, unknown>
  const { weight } = node
  if (typeof weight !== 'number' || !Number.isFinite(weight) || weight <= 0) return null

  if (node.kind === 'panel') return isPanelId(node.id) ? panel(node.id, weight) : null
  if (node.kind !== 'split' || !Array.isArray(node.children) || node.children.length === 0) return null
  if (node.direction !== 'row' && node.direction !== 'column') return null

  const children = node.children.map(parseNode).filter((child) => child !== null)
  if (children.length !== node.children.length) return null
  return { kind: 'split', direction: node.direction, weight, children }
}
