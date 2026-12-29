import { describe, expect, it } from 'vitest'
import { LAYOUT_PRESETS, LAYOUT_PRESET_IDS } from './layoutPresets'
import {
  addPanel,
  column,
  computeLayout,
  distribute,
  findDropPlace,
  findNeighbor,
  fitsInArea,
  insertPanel,
  listPanelIds,
  moveGutter,
  movePanel,
  panel,
  parseLayout,
  removePanel,
  row,
  swapPanels,
  type LayoutArea,
  type LayoutNode,
  type Rect,
} from './layoutTree'
import { getMinPanelSize } from './panelFit'
import { PANEL_IDS, type PanelId } from './panelRegistry'

const area: LayoutArea = {
  size: { width: 1000, height: 600 },
  gap: 10,
  getMinSize: () => ({ width: 100, height: 50 }),
}

/** 実際の画面と同じ最小サイズで計算する */
function createScreenArea(width: number, height: number, rem: number): LayoutArea {
  return {
    size: { width, height },
    gap: Math.round(0.75 * rem),
    getMinSize: (id) => {
      const min = getMinPanelSize(id)
      return { width: Math.ceil(min.width * rem), height: Math.ceil(min.height * rem) }
    },
  }
}

/** パネルが場所の中に収まり、間隔だけをあけて、すき間なく並んでいることを確かめる */
function expectTiled(root: LayoutNode, target: LayoutArea) {
  const { panels, gutters } = computeLayout(root, target)
  const rects = Object.values(panels)
  for (const [i, a] of rects.entries()) {
    expect(a.left).toBeGreaterThanOrEqual(0)
    expect(a.top).toBeGreaterThanOrEqual(0)
    expect(a.left + a.width).toBeLessThanOrEqual(target.size.width)
    expect(a.top + a.height).toBeLessThanOrEqual(target.size.height)
    for (const b of rects.slice(i + 1)) expect(isOverlapping(a, b)).toBe(false)
  }
  const covered = [...rects, ...gutters.map(({ rect }) => rect)]
    .reduce((total, { width, height }) => total + width * height, 0)
  expect(covered).toBe(target.size.width * target.size.height)
}

function isOverlapping(a: Rect, b: Rect): boolean {
  return a.left < b.left + b.width && b.left < a.left + a.width
    && a.top < b.top + b.height && b.top < a.top + a.height
}

const base = row(1,
  column(1, panel('battle'), panel('actions')),
  column(1, panel('dice'), panel('log')),
)

describe('大きさの分け方', () => {
  it('比率で分け、丸めても合計が変わらない', () => {
    expect(distribute(100, [1, 1, 2], [0, 0, 0])).toEqual([25, 25, 50])
    expect(distribute(100, [1, 1, 1], [0, 0, 0]).reduce((a, b) => a + b)).toBe(100)
  })

  it('最小値を下回る項目は最小値にし、残りを分け直す', () => {
    expect(distribute(100, [1, 9, 10], [30, 0, 0])[0]).toBe(30)
    expect(distribute(100, [1, 1, 8], [30, 30, 0])).toEqual([30, 30, 40])
  })

  it('全体が最小値の合計より小さいときも、はみ出さない', () => {
    expect(distribute(50, [1, 1], [60, 40])).toEqual([30, 20])
  })
})

describe('配置の計算', () => {
  it('左右の列で比率が同じなら、段の境目が同じ高さになる', () => {
    const { panels } = computeLayout(LAYOUT_PRESETS.standard.layout, area)
    expect(panels.actions?.top).toBe(panels.hp_trend?.top)
    expect(panels.battle?.height).toBe(panels.dice?.height)
  })

  it('用意した配置は、対象の画面でパネルがすべて読める大きさになる', () => {
    // 4:3 の最小幅・iPad・フルHD（上のバーと外側の余白を除いた大きさ）
    const screens = [
      createScreenArea(1027, 708, 16),
      createScreenArea(1139, 731, 16.4),
      createScreenArea(1875, 970, 18),
    ]
    for (const id of LAYOUT_PRESET_IDS) {
      for (const screen of screens) {
        expect(fitsInArea(LAYOUT_PRESETS[id].layout, screen)).toBe(true)
        expectTiled(LAYOUT_PRESETS[id].layout, screen)
      }
    }
    // スマホの横向き
    expect(fitsInArea(LAYOUT_PRESETS.focus.layout, createScreenArea(821, 328, 9))).toBe(true)
  })
})

describe('パネルの出し入れと移動', () => {
  it('外した場所は、隣のパネルが埋める', () => {
    const removed = removePanel(base, 'log')
    expect(listPanelIds(removed)).toEqual(['battle', 'actions', 'dice'])
    expect(computeLayout(removed, area).panels.dice?.height).toBe(600)
    expectTiled(removed, area)
  })

  it('パネルを足したり外したりしても、隣の列とそろえた線はずれない', () => {
    const { layout } = LAYOUT_PRESETS.standard
    const added = insertPanel(layout, 'rolls', { kind: 'beside', targetId: 'log', side: 'bottom' })
    for (const changed of [removePanel(layout, 'damage'), removePanel(layout, 'log'), added]) {
      const { panels } = computeLayout(changed, area)
      expect(panels.dice?.height).toBe(panels.battle?.height)
    }
  })

  it('最後の1枚は外せない', () => {
    expect(listPanelIds(removePanel(panel('dice'), 'dice'))).toEqual(['dice'])
  })

  it('隣に置くと、相手の場所を半分に分ける', () => {
    const inserted = insertPanel(base, 'hp_trend', { kind: 'beside', targetId: 'log', side: 'left' })
    const { panels } = computeLayout(inserted, area)
    expect(panels.hp_trend?.top).toBe(panels.log?.top)
    expect(panels.hp_trend!.left).toBeLessThan(panels.log!.left)
    expectTiled(inserted, area)
  })

  it('画面の端に置くと、端から端まで使う', () => {
    const moved = movePanel(base, 'log', { kind: 'edge', side: 'bottom' })
    const { panels } = computeLayout(moved, area)
    expect(panels.log?.width).toBe(1000)
    expectTiled(moved, area)
  })

  it('入れ替えると、場所だけが入れ替わる', () => {
    const before = computeLayout(base, area).panels
    const after = computeLayout(swapPanels(base, 'battle', 'log'), area).panels
    expect(after.log).toEqual(before.battle)
    expect(after.battle).toEqual(before.log)
  })

  it('どのパネルをどこへ動かしても、パネルは減らず、重ならない', () => {
    const { layout } = LAYOUT_PRESETS.monitor
    const ids = listPanelIds(layout)
    for (const id of ids) {
      for (const targetId of ids) {
        for (const side of ['left', 'right', 'top', 'bottom'] as const) {
          const moved = movePanel(layout, id, { kind: 'beside', targetId, side })
          expect(listPanelIds(moved).sort()).toEqual([...ids].sort())
          expectTiled(moved, area)
        }
      }
    }
  })

  it('追加は、置ける場所があるときだけ成功する', () => {
    const added = addPanel(base, 'hp_trend', area)
    expect(added && listPanelIds(added)).toContain('hp_trend')

    const small: LayoutArea = { ...area, size: { width: 215, height: 115 } }
    expect(fitsInArea(base, small)).toBe(true)
    expect(addPanel(base, 'hp_trend', small)).toBeNull()
  })
})

describe('つまみでの大きさの変更', () => {
  const [columns] = computeLayout(base, area).gutters.filter(({ path }) => path.length === 0)

  it('両隣だけが変わり、ほかの線は動かない', () => {
    const { panels } = computeLayout(moveGutter(base, columns, 600, area), area)
    expect(panels.battle?.width).toBe(600)
    expect(panels.dice?.left).toBe(610)
    expect(panels.battle?.height).toBe(computeLayout(base, area).panels.battle?.height)
  })

  it('最小の大きさより小さくはならない', () => {
    const { panels } = computeLayout(moveGutter(base, columns, 5, area), area)
    expect(panels.battle?.width).toBe(100)
  })
})

describe('ドラッグの行き先', () => {
  const layout = computeLayout(base, area)
  const find = (x: number, y: number) => findDropPlace(layout, area.size, 'battle', x, y)

  it('中央なら入れ替え、外側なら隣、画面の端なら端に置く', () => {
    const { left, top, width, height } = layout.panels.dice!
    expect(find(left + width / 2, top + height / 2)).toEqual({ kind: 'swap', targetId: 'dice' })
    expect(find(left + 30, top + height / 2)).toEqual({ kind: 'beside', targetId: 'dice', side: 'left' })
    expect(find(500, 599)).toEqual({ kind: 'edge', side: 'bottom' })
  })

  it('自分の上では何も起きない', () => {
    expect(find(200, 150)).toBeNull()
  })

  it('矢印キーで動かす相手は、その向きの隣', () => {
    expect(findNeighbor(layout, 'battle', 'right')).toBe('dice')
    expect(findNeighbor(layout, 'battle', 'bottom')).toBe('actions')
    expect(findNeighbor(layout, 'battle', 'left')).toBeNull()
  })
})

describe('保存した配置の読み込み', () => {
  it('保存した配置は、そのまま戻る', () => {
    for (const id of LAYOUT_PRESET_IDS) {
      const { layout } = LAYOUT_PRESETS[id]
      expect(parseLayout(JSON.parse(JSON.stringify(layout)))).toEqual(layout)
    }
  })

  it('壊れた配置や、必須のパネルがない配置は使わない', () => {
    const broken: unknown[] = [
      null,
      'layout',
      { kind: 'panel', id: 'unknown', weight: 1 },
      row(1, panel('battle'), panel('actions')),
      row(1, panel('battle'), panel('actions'), panel('dice'), panel('dice')),
      row(1, panel('battle', 0), panel('actions'), panel('dice')),
    ]
    for (const value of broken) expect(parseLayout(value)).toBeNull()
  })

  it('用意した配置には、必須のパネルがすべて入っている', () => {
    const ids: PanelId[] = PANEL_IDS
    expect(ids.length).toBeGreaterThan(0)
    for (const id of LAYOUT_PRESET_IDS) expect(parseLayout(LAYOUT_PRESETS[id].layout)).not.toBeNull()
  })
})
