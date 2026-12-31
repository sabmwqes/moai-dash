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
  /** 自分の上で離した。何も変えない */
  | { kind: 'stay' }
  | { kind: 'swap'; targetId: PanelId }
  /** targetIds のパネル（1枚、または隣り合うまとまり）の隣に、同じ長さで置く */
  | { kind: 'beside'; targetIds: PanelId[]; side: Side }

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
  /** 今の表示どおりの大きさを weight に写した木。境目を動かすときの出発点にする */
  root: LayoutNode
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
//
// パネルの右と下に間隔（gap）を足した「マス」で計算する。
// マスは間隔なしで敷き詰まるので、分割の数や深さが違う列同士でも、
// 比率が同じ境目は、画面の大きさが変わっても必ず同じ位置に来る。

/** 端数を含む座標。画面に出すときだけ整数にする */
type Cell = { left: number; top: number; right: number; bottom: number }

/** 位置がこれより近い境目は、同じ線の上にあるとみなす（px） */
const SAME_LINE = 0.5
/** 計算の誤差とみなす距離（px） */
const SAME_POSITION = 0.001

/** 分割の木から、各パネルと、その間のつまみの座標を求める。 */
export function computeLayout(root: LayoutNode, area: LayoutArea): ComputedLayout {
  const natural = placeTree(root, { ...area, getMinSize: () => ({ width: 0, height: 0 }) })
  const fitted = shrinkMinSizes(root, area)
  return keepLinesAligned(natural.gutters, placeTree(root, fitted), fitted)
}

/** 画面が小さすぎて全部は入らないとき、入るところまで、最小サイズを同じ割合で縮める。 */
function shrinkMinSizes(root: LayoutNode, area: LayoutArea): LayoutArea {
  if (fitsInArea(root, area)) return area
  const { size, gap } = area
  const xRatio = Math.min(1, (size.width + gap) / getMinCell(root, area, 'row'))
  const yRatio = Math.min(1, (size.height + gap) / getMinCell(root, area, 'column'))
  return {
    ...area,
    getMinSize: (id) => {
      const { width, height } = area.getMinSize(id)
      return { width: (width + gap) * xRatio - gap, height: (height + gap) * yRatio - gap }
    },
  }
}

function placeTree(root: LayoutNode, area: LayoutArea): ComputedLayout {
  const result: ComputedLayout = { panels: {}, gutters: [], root }
  const cell = {
    left: 0,
    top: 0,
    right: area.size.width + area.gap,
    bottom: area.size.height + area.gap,
  }
  result.root = placeNode(root, cell, [], area, result)
  return result
}

/** node を cell に置いて result に書き込み、置いた大きさを weight に写した node を返す。 */
function placeNode(
  node: LayoutNode,
  cell: Cell,
  path: number[],
  area: LayoutArea,
  result: ComputedLayout,
): LayoutNode {
  if (node.kind === 'panel') {
    result.panels[node.id] = toRect(cell, area.gap)
    return node
  }

  const isRow = node.direction === 'row'
  const [start, end] = isRow ? [cell.left, cell.right] : [cell.top, cell.bottom]
  const mins = node.children.map((child) => getMinCell(child, area, node.direction))
  const sizes = distribute(end - start, node.children.map(({ weight }) => weight), mins)

  let position = start
  const children = node.children.map((child, index) => {
    const from = position
    const to = from + sizes[index]
    position = to

    if (index < node.children.length - 1) {
      const line = isRow
        ? { ...cell, left: to - area.gap, right: to + area.gap }
        : { ...cell, top: to - area.gap, bottom: to + area.gap }
      result.gutters.push({
        path,
        index,
        direction: node.direction,
        rect: toRect(line, area.gap),
        position: to - area.gap,
        min: Math.min(to, from + mins[index]) - area.gap,
        max: Math.max(to, to + sizes[index + 1] - mins[index + 1]) - area.gap,
      })
    }

    const childCell = isRow ? { ...cell, left: from, right: to } : { ...cell, top: from, bottom: to }
    return { ...placeNode(child, childCell, [...path, index], area, result), weight: sizes[index] }
  })
  return { ...node, children }
}

/** 端の線を先に整数にしてから幅を出す。幅を別々に丸めると、間隔が1pxずれる。 */
function toRect(cell: Cell, gap: number): Rect {
  const left = toPixel(cell.left)
  const top = toPixel(cell.top)
  return {
    left,
    top,
    width: toPixel(cell.right) - gap - left,
    height: toPixel(cell.bottom) - gap - top,
  }
}

/** 計算の誤差で、同じ線が別々の px に丸められないようにする。 */
function toPixel(value: number): number {
  return Math.round(Math.round(value * 1000) / 1000)
}

/** 合計を比率で分ける。最小値を下回る項目は最小値にし、残りを分け直す。 */
export function distribute(total: number, weights: number[], mins: number[]): number[] {
  const minTotal = sumOf(mins)
  // 余りがないときは、最小値の割合のまま、ちょうど total に収める
  if (minTotal >= total) return mins.map((min) => (min / minTotal) * total)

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
  return sizes
}

/**
 * 比率ではそろっていた境目が、片側だけ最小サイズに押されてずれたら、もう片側も同じ位置へ動かす。
 * 表示のときだけの調整で、比率は書き換えない。場所に余裕ができれば元の位置に戻る。
 */
function keepLinesAligned(
  natural: Gutter[],
  placed: ComputedLayout,
  area: LayoutArea,
): ComputedLayout {
  let layout = placed
  // 1回で1本そろう。直したものが別の線を動かしても、必ず終わるよう回数を限る
  for (let i = 0; i < natural.length; i++) {
    const broken = findBrokenLine(natural, layout.gutters)
    if (broken === null) break
    layout = placeTree(moveGutter(layout, broken.gutter, broken.position), area)
  }
  return layout
}

function findBrokenLine(
  natural: Gutter[],
  gutters: Gutter[],
): { gutter: Gutter; position: number } | null {
  for (let i = 0; i < gutters.length; i++) {
    for (let j = i + 1; j < gutters.length; j++) {
      const [a, b] = [gutters[i], gutters[j]]
      const wasAligned = a.direction === b.direction
        && Math.abs(natural[i].position - natural[j].position) < SAME_LINE
      if (!wasAligned || Math.abs(a.position - b.position) < SAME_POSITION) continue

      // 大きく押された側はもう動けないので、もう片側を合わせる
      const isAPushed = Math.abs(a.position - natural[i].position)
        >= Math.abs(b.position - natural[j].position)
      const [pushed, follower] = isAPushed ? [a, b] : [b, a]
      if (pushed.position >= follower.min && pushed.position <= follower.max) {
        return { gutter: follower, position: pushed.position }
      }
    }
  }
  return null
}

/** 中のパネルがすべて読める、最小の大きさ */
export function getMinSize(node: LayoutNode, area: LayoutArea): Size {
  return {
    width: getMinCell(node, area, 'row') - area.gap,
    height: getMinCell(node, area, 'column') - area.gap,
  }
}

/** 指定した向きの、間隔を含む最小の大きさ */
function getMinCell(node: LayoutNode, area: LayoutArea, direction: SplitDirection): number {
  if (node.kind === 'panel') {
    const { width, height } = area.getMinSize(node.id)
    return (direction === 'row' ? width : height) + area.gap
  }
  const mins = node.children.map((child) => getMinCell(child, area, direction))
  return node.direction === direction ? sumOf(mins) : Math.max(...mins)
}

/** 読める大きさに足りない分。0 なら全部のパネルが読める */
function getShortage(root: LayoutNode, area: LayoutArea): number {
  const { width, height } = getMinSize(root, area)
  return Math.max(0, width - area.size.width) + Math.max(0, height - area.size.height)
}

export function fitsInArea(root: LayoutNode, area: LayoutArea): boolean {
  return getShortage(root, area) === 0
}

/** 変更してよいか。もともと画面が小さすぎる場合は、今より窮屈にならなければよい。 */
export function canChangeTo(next: LayoutNode, current: LayoutNode, area: LayoutArea): boolean {
  return getShortage(next, area) <= getShortage(current, area)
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

  const children = node.children.map((child) => removeFrom(child, id))
  const removedIndex = children.indexOf(null)
  const rest = children.filter((child) => child !== null)
  if (removedIndex === -1 || rest.length === 0) return rest.length > 0 ? { ...node, children: rest } : null

  // 空いた場所は、隣の小さいほうに全部渡す。全員で分けると、関係のない境目まで動いてしまう
  const before = rest.at(removedIndex === 0 ? 0 : removedIndex - 1) ?? rest[0]
  const after = rest.at(removedIndex) ?? before
  const heir = after.weight < before.weight ? after : before
  const freed = node.children[removedIndex].weight
  return {
    ...node,
    children: rest.map((child) => (
      child === heir ? { ...child, weight: child.weight + freed } : child
    )),
  }
}

/** 隣に置くときに、新しいパネルが使う割合。まとまりの隣では控えめにする */
const PANEL_SHARE = 1 / 2
const GROUP_SHARE = 1 / 3
/** 相手の場所が狭くても、これ以上は使わない */
const MAX_SHARE = 3 / 4
/** 新しくできた境目がこの距離（間隔の何倍か）まで近ければ、ほかの境目にそろえる */
const NEW_LINE_SNAP = 2

/**
 * 新しいパネルを、別のパネルやまとまりの隣に置く。相手の場所だけを分け合い、ほかの境目は動かさない。
 * 相手の場所に2つ入りきらないときだけ、周りを押し広げる。
 */
export function insertPanel(
  root: LayoutNode,
  id: PanelId,
  { targetIds, side }: { targetIds: PanelId[]; side: Side },
  area: LayoutArea,
): LayoutNode {
  const direction = side === 'left' || side === 'right' ? 'row' : 'column'
  const grouped = groupPanels(root, targetIds)
  const target = findGroup(computeLayout(grouped, area), targetIds)
  if (target === null) return root

  const { rect } = target
  const size = (direction === 'row' ? rect.width : rect.height) + area.gap
  // 端数で最小サイズを割ると周りまで押し広げてしまうので、1px の余裕をとる
  const min = getMinCell(panel(id), area, direction) + 1
  const targetMin = getMinCell(target.node, area, direction) + 1
  const share = targetIds.length > 1 ? GROUP_SHARE : PANEL_SHARE
  const added = Math.max(min, Math.min(size * share, size - targetMin))
  const ratio = Math.min(added / size, MAX_SHARE)

  const inserted = replaceGroup(grouped, targetIds, (node) => {
    const newNode = panel(id, node.weight * ratio)
    const oldNode = { ...node, weight: node.weight * (1 - ratio) }
    return {
      kind: 'split',
      direction,
      weight: node.weight,
      children: side === 'left' || side === 'top' ? [newNode, oldNode] : [oldNode, newNode],
    }
  })
  return snapNewLine(normalize(inserted), id, targetIds, direction, area)
}

/** 新しくできた境目が、ほかの境目と「ちょっとだけ」ずれていたら、そろえる。 */
function snapNewLine(
  root: LayoutNode,
  id: PanelId,
  targetIds: PanelId[],
  direction: SplitDirection,
  area: LayoutArea,
): LayoutNode {
  const layout = computeLayout(root, area)
  const gutter = layout.gutters.find((candidate) => {
    if (candidate.direction !== direction) return false
    const sides = getGutterSides(root, candidate)
    return sides.some((ids) => ids.length === 1 && ids[0] === id)
      && sides.some((ids) => ids.some((other) => targetIds.includes(other)))
  })
  if (!gutter) return root
  const line = findSnapLine(layout, gutter, gutter.position, area.gap * NEW_LINE_SNAP)
  return line === null ? root : moveGutter({ ...layout, root }, gutter, line, layout.root)
}

/** すでにあるパネルを動かす。 */
export function movePanel(
  root: LayoutNode,
  id: PanelId,
  place: DropPlace,
  area: LayoutArea,
): LayoutNode {
  if (place.kind === 'stay') return root
  if (place.kind === 'swap') return swapPanels(root, id, place.targetId)
  const moved = insertPanel(removePanel(root, id), id, place, area)
  // 置き先が見つからないときに、外したパネルをなくさない
  return listPanelIds(moved).includes(id) ? moved : root
}

export function swapPanels(root: LayoutNode, a: PanelId, b: PanelId): LayoutNode {
  if (root.kind === 'split') {
    return { ...root, children: root.children.map((child) => swapPanels(child, a, b)) }
  }
  if (root.id === a) return { ...root, id: b }
  if (root.id === b) return { ...root, id: a }
  return root
}

/**
 * つまみを動かした結果を、両隣の比率に反映する。
 * 大きさは表示中の木（measured）から読み、layout.root の同じ場所に書き込む。
 */
export function moveGutter(
  layout: ComputedLayout,
  gutter: Gutter,
  position: number,
  measured: LayoutNode = layout.root,
): LayoutNode {
  const delta = Math.max(gutter.min, Math.min(position, gutter.max)) - gutter.position
  const split = getNode(measured, gutter.path)
  if (split.kind === 'panel') return layout.root
  const weights = split.children.map(({ weight }, index) => {
    if (index === gutter.index) return weight + delta
    if (index === gutter.index + 1) return weight - delta
    return weight
  })
  return setWeights(layout.root, gutter.path, weights)
}

/** 境目の両側にあるパネル */
export function getGutterSides(root: LayoutNode, { path, index }: Gutter): PanelId[][] {
  const split = getNode(root, path)
  return split.kind === 'panel' ? [] : split.children.slice(index, index + 2).map(listPanelIds)
}

function getNode(root: LayoutNode, path: number[]): LayoutNode {
  return path.reduce<LayoutNode>((node, index) => (node.kind === 'panel' ? node : node.children[index]), root)
}

function setWeights(node: LayoutNode, path: number[], weights: number[]): LayoutNode {
  if (node.kind === 'panel') return node
  const [childIndex, ...rest] = path
  return {
    ...node,
    children: node.children.map((child, index) => {
      if (childIndex === undefined) return { ...child, weight: weights[index] }
      return index === childIndex ? setWeights(child, rest, weights) : child
    }),
  }
}

/**
 * 子が1つだけの分割と、同じ向きの分割の入れ子をなくす。見た目は変わらない。
 * 入れ子が残っていると、境目を1本動かしたときに、その内側の境目まで動いてしまう。
 */
function normalize(node: LayoutNode): LayoutNode {
  if (node.kind === 'panel') return node

  const children = node.children.map(normalize).flatMap((child) => {
    if (child.kind === 'panel' || child.direction !== node.direction) return [child]
    const total = sumOf(child.children.map(({ weight }) => weight))
    return child.children.map((grandchild) => ({
      ...grandchild,
      weight: (child.weight * grandchild.weight) / total,
    }))
  })
  return children.length === 1
    ? { ...children[0], weight: node.weight }
    : { ...node, children }
}

// ─── パネルのまとまり ────────────────────────────────────────

/** ids とちょうど同じパネルだけを含む node か */
function isGroup(node: LayoutNode, ids: PanelId[]): boolean {
  const nodeIds = listPanelIds(node)
  return nodeIds.length === ids.length && nodeIds.every((id) => ids.includes(id))
}

/**
 * ids のパネルが、並びの一部として隣り合っているだけなら、1つの分割にまとめる。見た目は変わらない。
 * パネルを外して並びがつながると（normalize）、まとまりだった分割がなくなることがあるため。
 */
function groupPanels(node: LayoutNode, ids: PanelId[]): LayoutNode {
  if (node.kind === 'panel' || isGroup(node, ids)) return node

  const isMember = node.children.map((child) => listPanelIds(child).every((id) => ids.includes(id)))
  const start = isMember.indexOf(true)
  const end = isMember.lastIndexOf(true) + 1
  const members = node.children.slice(start, end)
  if (members.length < 2 || listPanelIds({ ...node, children: members }).length !== ids.length) {
    return { ...node, children: node.children.map((child) => groupPanels(child, ids)) }
  }
  const group: SplitNode = {
    ...node,
    weight: sumOf(members.map(({ weight }) => weight)),
    children: members,
  }
  return { ...node, children: [...node.children.slice(0, start), group, ...node.children.slice(end)] }
}

function replaceGroup(
  node: LayoutNode,
  ids: PanelId[],
  replace: (node: LayoutNode) => LayoutNode,
): LayoutNode {
  if (isGroup(node, ids)) return replace(node)
  if (node.kind === 'panel') return node
  return { ...node, children: node.children.map((child) => replaceGroup(child, ids, replace)) }
}

function findGroup(layout: ComputedLayout, ids: PanelId[]): { node: LayoutNode; rect: Rect } | null {
  const search = (node: LayoutNode): LayoutNode | null => {
    if (isGroup(node, ids)) return node
    if (node.kind === 'panel') return null
    for (const child of node.children) {
      const found = search(child)
      if (found) return found
    }
    return null
  }
  const node = search(layout.root)
  const rects = ids.flatMap((id) => layout.panels[id] ?? [])
  if (node === null || rects.length === 0) return null

  const left = Math.min(...rects.map((rect) => rect.left))
  const top = Math.min(...rects.map((rect) => rect.top))
  const right = Math.max(...rects.map((rect) => rect.left + rect.width))
  const bottom = Math.max(...rects.map((rect) => rect.top + rect.height))
  return { node, rect: { left, top, width: right - left, height: bottom - top } }
}

/**
 * targetId の side 側の辺を共有しているまとまりを、小さい順に返す。
 * 例：右下のパネルの下側なら、そのパネル → 横に並んだ列 → 画面全体。
 */
function listGroups(root: LayoutNode, targetId: PanelId, side: Side): PanelId[][] {
  const crossDirection: SplitDirection = side === 'left' || side === 'right' ? 'column' : 'row'
  const isFirstSide = side === 'left' || side === 'top'
  const path = findPath(root, targetId) ?? []

  const groups: PanelId[][] = [[targetId]]
  for (let depth = path.length - 1; depth >= 0; depth--) {
    const node = getNode(root, path.slice(0, depth))
    if (node.kind === 'panel') break
    if (node.direction === crossDirection) {
      groups.push(listPanelIds(node))
    } else if (path[depth] !== (isFirstSide ? 0 : node.children.length - 1)) {
      // 並びの途中にあるので、これより外側のまとまりとは辺を共有していない
      break
    }
  }
  return groups
}

function findPath(node: LayoutNode, id: PanelId): number[] | null {
  if (node.kind === 'panel') return node.id === id ? [] : null
  for (const [index, child] of node.children.entries()) {
    const path = findPath(child, id)
    if (path) return [index, ...path]
  }
  return null
}

// ─── 置き場所を探す ──────────────────────────────────────────

/** パネルの中央のこの範囲に落とすと入れ替え、外側に落とすと隣に置く */
const SWAP_ZONE = 0.4
/** まとまりの隣に置くための帯の幅。間隔の何倍か、と、指でも狙える下限（px） */
const GROUP_BAND = 1.75
const MIN_GROUP_BAND = 14

/**
 * ドラッグ中の座標から、置き方を決める。
 * 中央なら入れ替え、辺の近くならその隣。辺に寄せるほど、大きなまとまりの隣になる。
 */
export function findDropPlace(
  layout: ComputedLayout,
  gap: number,
  draggedId: PanelId,
  x: number,
  y: number,
): DropPlace {
  const targetId = findNearestPanel(layout, x, y)
  const rect = targetId && layout.panels[targetId]
  if (!rect || targetId === draggedId) return { kind: 'stay' }

  // パネルの中心を 0、端を ±1 とした位置。すき間の上では ±1 を超える
  const dx = ((x - rect.left) / rect.width) * 2 - 1
  const dy = ((y - rect.top) / rect.height) * 2 - 1
  if (Math.max(Math.abs(dx), Math.abs(dy)) < SWAP_ZONE) return { kind: 'swap', targetId }

  const isHorizontal = Math.abs(dx) > Math.abs(dy)
  const side: Side = isHorizontal
    ? (dx < 0 ? 'left' : 'right')
    : (dy < 0 ? 'top' : 'bottom')
  const halfSize = (isHorizontal ? rect.width : rect.height) / 2
  const depth = (1 - Math.abs(isHorizontal ? dx : dy)) * halfSize

  // 動かすパネルを除くと同じになるまとまりは、1つにまとめる
  const groups = listGroups(layout.root, targetId, side)
    .map((ids) => ids.filter((id) => id !== draggedId))
    .filter((ids, index, all) => index === 0 || ids.length !== all[index - 1].length)
  // 小さなパネルでも、いちばん内側（そのパネルだけの隣）を必ず選べるようにする
  const band = Math.min(
    Math.max(gap * GROUP_BAND, MIN_GROUP_BAND),
    ((1 - SWAP_ZONE) * halfSize) / groups.length,
  )
  const level = groups.length - 1 - Math.floor(Math.max(0, depth) / band)
  return { kind: 'beside', targetIds: groups[Math.max(0, level)], side }
}

/** その座標にあるパネル。すき間や画面の外では、いちばん近いもの */
function findNearestPanel(layout: ComputedLayout, x: number, y: number): PanelId | null {
  let nearest: { id: PanelId; distance: number } | null = null
  for (const id of listPanelIds(layout.root)) {
    const rect = layout.panels[id]
    if (!rect) continue
    const distance = Math.hypot(
      Math.max(rect.left - x, 0, x - (rect.left + rect.width)),
      Math.max(rect.top - y, 0, y - (rect.top + rect.height)),
    )
    if (nearest === null || distance < nearest.distance) nearest = { id, distance }
  }
  return nearest?.id ?? null
}

/** 近くにある、同じ向きのほかの境目の位置。そろえると、パネルをまたいで線が通る。 */
export function findSnapLine(
  layout: ComputedLayout,
  gutter: Gutter,
  position: number,
  distance: number,
): number | null {
  const lines = layout.gutters
    .filter((other) => other.direction === gutter.direction && !isSameGutter(other, gutter))
    // 自分を動かすと一緒に動いてしまう、内側の境目は除く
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
 * パネルを追加するときの置き場所を自動で決める。
 * 置ける場所をすべて試し、ほかのパネルを動かさずに済むもの、
 * その中では、いちばん窮屈なパネルが最も楽になるものを選ぶ。
 * どこに置いても読めなくなるときは null。
 */
export function addPanel(root: LayoutNode, id: PanelId, area: LayoutArea): LayoutNode | null {
  const sides: Side[] = ['bottom', 'right']
  const current = computeLayout(root, area)
  let best: { layout: LayoutNode; movedCount: number; comfort: number } | null = null

  for (const targetId of listPanelIds(root)) {
    for (const side of sides) {
      const layout = insertPanel(root, id, { targetIds: [targetId], side }, area)
      if (!fitsInArea(layout, area)) continue

      const { panels } = computeLayout(layout, area)
      const movedCount = listPanelIds(root)
        .filter((other) => other !== targetId && !isSameRect(panels[other], current.panels[other]))
        .length
      const comfort = getComfort(panels, area)
      if (
        best === null
        || movedCount < best.movedCount
        || (movedCount === best.movedCount && comfort > best.comfort)
      ) {
        best = { layout, movedCount, comfort }
      }
    }
  }
  return best?.layout ?? null
}

/** 最小の大きさに対する余裕。最も窮屈なパネルの値を返す。 */
function getComfort(panels: ComputedLayout['panels'], area: LayoutArea): number {
  const ratios = PANEL_IDS.flatMap((id) => {
    const rect = panels[id]
    const min = area.getMinSize(id)
    return rect ? [Math.min(rect.width / min.width, rect.height / min.height)] : []
  })
  return Math.min(...ratios)
}

function isSameRect(a: Rect | undefined, b: Rect | undefined): boolean {
  return a !== undefined && b !== undefined
    && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height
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
