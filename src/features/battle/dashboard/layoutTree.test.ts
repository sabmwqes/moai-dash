import { describe, expect, it } from 'vitest'
import { LAYOUT_PRESETS, LAYOUT_PRESET_IDS } from './layoutPresets'
import {
  addPanel,
  canChangeTo,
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
  type ComputedLayout,
  type DropPlace,
  type LayoutNode,
  type Rect,
  type Side,
} from './layoutTree'
import { getMinPanelSize } from './panelFit'
import { PANEL_IDS, getPanelDef, type PanelId } from './panelRegistry'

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
  it('比率で分ける', () => {
    expect(distribute(100, [1, 1, 2], [0, 0, 0])).toEqual([25, 25, 50])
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

describe('境目の線', () => {
  it('分割の数が違う列でも、画面の大きさを変えても、そろえた線はずれない', () => {
    // 左は2段、右は3段。左の 1 本目と右の 1 本目が同じ高さ
    const layout = row(1,
      column(1, panel('battle', 4), panel('actions', 6)),
      column(1, panel('dice', 4), panel('log', 3), panel('damage', 3)),
    )
    for (let height = 400; height <= 1500; height += 7) {
      const { panels } = computeLayout(layout, { ...area, size: { width: 1000, height } })
      expect(panels.dice?.height).toBe(panels.battle?.height)
    }
  })

  it('片側だけ最小サイズに押されたら、もう片側も同じ線に動く', () => {
    const tallDice: LayoutArea = {
      ...area,
      getMinSize: (id) => ({ width: 100, height: id === 'dice' ? 400 : 50 }),
    }
    const { panels } = computeLayout(base, tallDice)
    expect(panels.dice?.height).toBe(400)
    expect(panels.battle?.height).toBe(400)
    // 比率は変えていないので、押されなくなれば元に戻る
    expect(computeLayout(base, area).panels.battle?.height).toBe(295)
  })

  it('もう片側が動けないときは、読める大きさを優先して線をあきらめる', () => {
    const conflicted: LayoutArea = {
      ...area,
      getMinSize: (id) => ({ width: 100, height: id === 'dice' || id === 'actions' ? 400 : 50 }),
    }
    const { panels } = computeLayout(base, conflicted)
    expect(panels.dice?.height).toBe(400)
    expect(panels.actions?.height).toBe(400)
  })
})

describe('パネルの出し入れと移動', () => {
  it('外した場所は、隣のパネルが埋める', () => {
    const removed = removePanel(base, 'log')
    expect(listPanelIds(removed)).toEqual(['battle', 'actions', 'dice'])
    expect(computeLayout(removed, area).panels.dice?.height).toBe(600)
    expectTiled(removed, area)
  })

  it('3枚以上並んでいても、外した場所の隣だけが広がる', () => {
    const stack = column(1, panel('battle'), panel('actions'), panel('dice'), panel('log'))
    const before = computeLayout(stack, area).panels
    const after = computeLayout(removePanel(stack, 'actions'), area).panels
    expect(after.dice).toEqual(before.dice)
    expect(after.log).toEqual(before.log)
    expect(after.battle!.height).toBeGreaterThan(before.battle!.height)
  })

  it('最後の1枚は外せない', () => {
    expect(listPanelIds(removePanel(panel('dice'), 'dice'))).toEqual(['dice'])
  })

  it('隣に置くと、相手の場所だけを分け合い、ほかのパネルは動かない', () => {
    const before = computeLayout(base, area).panels
    const inserted = insertPanel(base, 'hp_trend', { targetIds: ['log'], side: 'left' }, area)
    const { panels } = computeLayout(inserted, area)
    expect(panels.hp_trend?.top).toBe(panels.log?.top)
    expect(panels.hp_trend!.left).toBeLessThan(panels.log!.left)
    for (const id of ['battle', 'actions', 'dice'] as const) expect(panels[id]).toEqual(before[id])
    expectTiled(inserted, area)
  })

  it('最小サイズが大きいパネルでも、相手の場所に入るなら周りは動かない', () => {
    const wide: LayoutArea = {
      ...area,
      getMinSize: (id) => ({ width: 100, height: id === 'hp_trend' ? 200 : 50 }),
    }
    const before = computeLayout(base, wide).panels
    const { panels } = computeLayout(
      insertPanel(base, 'hp_trend', { targetIds: ['log'], side: 'bottom' }, wide),
      wide,
    )
    expect(panels.hp_trend!.height).toBeGreaterThanOrEqual(200)
    expect(panels.dice).toEqual(before.dice)
  })

  it('まとまりの隣に置くと、まとまりと同じ長さになる', () => {
    const layout = LAYOUT_PRESETS.standard.layout
    const groups: PanelId[] = ['hp_trend', 'damage']
    const moved = movePanel(layout, 'log', { kind: 'beside', targetIds: groups, side: 'top' }, area)
    const { panels } = computeLayout(moved, area)
    expect(panels.log?.width).toBe(panels.dice?.width)
    expect(panels.log!.top).toBeLessThan(panels.damage!.top)
    expectTiled(moved, area)
  })

  it('入れ替えると場所だけが入れ替わり、もう一度入れ替えると元に戻る', () => {
    const before = computeLayout(base, area).panels
    const swapped = swapPanels(base, 'battle', 'log')
    const after = computeLayout(swapped, area).panels
    expect(after.log).toEqual(before.battle)
    expect(after.battle).toEqual(before.log)
    expect(swapPanels(swapped, 'battle', 'log')).toEqual(base)
  })

  it('画面が小さすぎるときも、今より窮屈にならない変更はできる', () => {
    const tiny: LayoutArea = { ...area, size: { width: 150, height: 80 } }
    expect(fitsInArea(base, tiny)).toBe(false)
    expect(canChangeTo(swapPanels(base, 'battle', 'log'), base, tiny)).toBe(true)
    expect(canChangeTo(movePanel(base, 'log', { kind: 'beside', targetIds: ['battle'], side: 'left' }, tiny), base, tiny))
      .toBe(false)
  })

  it('画面が小さすぎるときも、同じ高さの線はそろえたままにする', () => {
    const tiny = createScreenArea(644, 265, 9)
    const { layout } = LAYOUT_PRESETS.monitor
    expect(fitsInArea(layout, tiny)).toBe(false)
    const { panels } = computeLayout(layout, tiny)
    expect(panels.log!.top).toBe(panels.damage!.top)
    expectTiled(layout, tiny)
  })

  it('追加は、置ける場所があるときだけ成功し、できるだけほかのパネルを動かさない', () => {
    const added = addPanel(base, 'hp_trend', area)
    expect(added && listPanelIds(added)).toContain('hp_trend')
    const before = computeLayout(base, area).panels
    const after = computeLayout(added!, area).panels
    const moved = listPanelIds(base).filter((id) => JSON.stringify(after[id]) !== JSON.stringify(before[id]))
    expect(moved).toHaveLength(1)

    const small: LayoutArea = { ...area, size: { width: 215, height: 115 } }
    expect(fitsInArea(base, small)).toBe(true)
    expect(addPanel(base, 'hp_trend', small)).toBeNull()
  })
})

describe('つまみでの大きさの変更', () => {
  it('両隣だけが変わり、ほかの線は動かない', () => {
    const layout = computeLayout(LAYOUT_PRESETS.standard.layout, area)
    for (const gutter of layout.gutters) {
      const target = Math.min(gutter.max, gutter.position + 30)
      const next = computeLayout(moveGutter(layout, gutter, target), area)
      const others = next.gutters.filter((other) => (
        other.direction === gutter.direction && !other.path.join().startsWith(gutter.path.join())
      ))
      for (const other of others) {
        const before = layout.gutters.find((g) => g.path.join() === other.path.join() && g.index === other.index)
        expect(other.position).toBeCloseTo(before!.position, 3)
      }
    }
  })

  it('最小の大きさより小さくはならない', () => {
    const layout = computeLayout(base, area)
    const gutter = layout.gutters.find(({ path }) => path.length === 0)!
    expect(computeLayout(moveGutter(layout, gutter, 5), area).panels.battle?.width).toBe(100)
  })
})

describe('ドラッグの行き先', () => {
  const layout = computeLayout(LAYOUT_PRESETS.standard.layout, area)
  const find = (x: number, y: number, id: PanelId = 'battle') => findDropPlace(layout, area.gap, id, x, y)

  it('中央なら入れ替え、辺の近くなら隣に置く', () => {
    const { left, top, width, height } = layout.panels.dice!
    expect(find(left + width / 2, top + height / 2)).toEqual({ kind: 'swap', targetId: 'dice' })
    expect(find(left + width / 2, top + height * 0.25))
      .toEqual({ kind: 'beside', targetIds: ['dice'], side: 'top' })
  })

  it('辺に寄せるほど、大きなまとまりの隣になる', () => {
    const { left, top, width, height } = layout.panels.damage!
    const x = left + width / 2
    expect(find(x, top + height * 0.25)).toEqual({ kind: 'beside', targetIds: ['damage'], side: 'top' })
    expect(find(x, top + 1)).toEqual({ kind: 'beside', targetIds: ['hp_trend', 'damage'], side: 'top' })
    // 画面の下端では、画面全体
    const log = layout.panels.log!
    expect(find(log.left + log.width / 2, 599)).toMatchObject({ kind: 'beside', side: 'bottom' })
    expect((find(log.left + log.width / 2, 599) as { targetIds: PanelId[] }).targetIds).toHaveLength(5)
  })

  it('外すと並びがつながって消えるまとまりの隣にも、置ける', () => {
    // LOG を外すと、右の2枚は BATTLE と同じ1つの並びになる
    const root = row(1, panel('battle'), column(1, row(1, panel('dice'), panel('actions')), panel('log')))
    const place: DropPlace = { kind: 'beside', targetIds: ['dice', 'actions'], side: 'top' }
    const { panels } = computeLayout(movePanel(root, 'log', place, area), area)
    expect(panels.log!.left).toBe(panels.dice!.left)
    expect(panels.log!.width).toBe(panels.actions!.left + panels.actions!.width - panels.dice!.left)
    expect(panels.log!.top).toBeLessThan(panels.dice!.top)
    expect(panels.battle!.height).toBe(area.size.height)
  })

  it('自分の上では何も起きず、すき間や画面の外でも行き先が決まる', () => {
    expect(find(200, 150)).toEqual({ kind: 'stay' })
    const { left, top, height } = layout.panels.dice!
    expect(find(left - 3, top + height / 2, 'log').kind).toBe('beside')
    expect(find(-50, 900, 'log').kind).toBe('beside')
  })

  it('矢印キーで動かす相手は、その向きの隣', () => {
    expect(findNeighbor(layout, 'battle', 'right')).toBe('dice')
    expect(findNeighbor(layout, 'battle', 'bottom')).toBe('actions')
    expect(findNeighbor(layout, 'battle', 'left')).toBeNull()
  })
})

describe('でたらめな操作の繰り返し', () => {
  // 毎回同じ順番になる乱数。失敗したときに再現できるようにする
  function createRandom(seed: number) {
    let state = seed
    return () => {
      state = (state * 1103515245 + 12345) % 2147483648
      return state / 2147483648
    }
  }

  const screens: Record<string, LayoutArea> = {
    '4:3': createScreenArea(1027, 708, 16),
    'iPad 横': createScreenArea(1139, 731, 16.4),
    'フルHD': createScreenArea(1875, 970, 18),
    'スマホ横': createScreenArea(821, 328, 9),
  }

  it.each(Object.keys(screens))('%s：重ならず、はみ出さず、読める大きさを保つ', (name) => {
    const screen = screens[name]
    const random = createRandom(7)
    const pick = <T,>(items: readonly T[]) => items[Math.floor(random() * items.length)]
    const optionalIds = PANEL_IDS.filter((id) => !getPanelDef(id).isRequired)
    let root: LayoutNode = LAYOUT_PRESETS[name === 'スマホ横' ? 'focus' : 'standard'].layout

    for (let step = 0; step < 400; step++) {
      const layout: ComputedLayout = computeLayout(root, screen)
      const ids = listPanelIds(root)
      const kind = pick(['drag', 'drag', 'resize', 'toggle'] as const)
      let next: LayoutNode | null
      if (kind === 'drag') {
        const id = pick(ids)
        const place = findDropPlace(layout, screen.gap, id, random() * screen.size.width, random() * screen.size.height)
        next = movePanel(root, id, place, screen)
      } else if (kind === 'resize' && layout.gutters.length > 0) {
        const gutter = pick(layout.gutters)
        next = moveGutter(layout, gutter, gutter.min + random() * (gutter.max - gutter.min))
      } else {
        const id = pick(optionalIds)
        next = ids.includes(id) ? removePanel(root, id) : addPanel(root, id, screen)
      }
      if (next === null || !canChangeTo(next, root, screen)) continue
      root = next

      expect(parseLayout(JSON.parse(JSON.stringify(root)))).not.toBeNull()
      expect(fitsInArea(root, screen)).toBe(true)
      expectTiled(root, screen)
      const { panels } = computeLayout(root, screen)
      for (const id of listPanelIds(root)) {
        const min = screen.getMinSize(id)
        expect(panels[id]!.width).toBeGreaterThanOrEqual(min.width - 1)
        expect(panels[id]!.height).toBeGreaterThanOrEqual(min.height - 1)
      }
    }
  })

  it('どのパネルをどこへ置いても、パネルは増えも減りもしない', () => {
    const { layout } = LAYOUT_PRESETS.monitor
    const ids = listPanelIds(layout)
    const sides: Side[] = ['left', 'right', 'top', 'bottom']
    for (const id of ids) {
      for (const targetId of ids.filter((other) => other !== id)) {
        for (const side of sides) {
          const moved = movePanel(layout, id, { kind: 'beside', targetIds: [targetId], side }, area)
          expect(listPanelIds(moved).sort()).toEqual([...ids].sort())
          expectTiled(moved, area)
        }
      }
    }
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
