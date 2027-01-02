import type { EnemyData } from '../../types/game'

// ─────────────────────────────────────────────────────────────────────────────
// Floor 1 enemies
// ─────────────────────────────────────────────────────────────────────────────

export const FLOOR1_ENEMIES = {
  // Red Moai - red-tinted moai
  red_moai: {
    name: 'Red Moai',
    description: 'A red-tinted moai.',
    icon: {
      layers: [{ char: '🗿', className: 'char-icon__layer--red-tint' }],
    },
    hp: 20,
    actions: [
      [
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
      ],
    ],
    exp: 10,
    gold: 5,
    rarity: 'C',
    kind: 'normal',
  },
  // Blue Moai - blue-tinted moai
  blue_moai: {
    name: 'Blue Moai',
    description: 'A blue-tinted moai.',
    icon: {
      layers: [{ char: '🗿', className: 'char-icon__layer--blue-tint' }],
    },
    hp: 20,
    actions: [
      [
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
        {
          actions: [
            { kind: 'damage', value: 5 },
            { kind: 'status', statusId: 'freeze', value: 2 },
          ],
        },
      ],
    ],
    exp: 15,
    gold: 8,
    rarity: 'C',
    kind: 'normal',
  },
  // Green Moai - green-tinted moai（能力値は仮）
  green_moai: {
    name: 'Green Moai',
    description: 'A green-tinted moai that grows back.',
    icon: {
      layers: [{ char: '🗿', className: 'char-icon__layer--green-tint' }],
    },
    hp: 20,
    actions: [
      [
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
        {
          actions: [
            { kind: 'damage', value: 3 },
            { kind: 'status', statusId: 'regen', value: 6, target: 'self' },
          ],
        },
      ],
    ],
    exp: 12,
    gold: 7,
    rarity: 'C',
    kind: 'normal',
  },
  // Golden Moai - a rare shiny golden moai with a lot of money. Floor 1 のレア枠（能力値は仮）
  golden_moai: {
    name: 'Golden Moai',
    description: 'A rare shiny moai with a lot of money.',
    icon: {
      layers: [{ char: '🗿', className: 'char-icon__layer--gold-tint' }],
    },
    hp: 45,
    actions: [
      [
        { actions: [{ kind: 'damage', value: 8 }] },
        { actions: [{ kind: 'damage', value: 8 }] },
        { actions: [{ kind: 'damage', value: 8 }] },
        { actions: [{ kind: 'reduce', factor: 0.5 }] },
      ],
    ],
    exp: 30,
    gold: 25,
    rarity: 'A',
    kind: 'normal',
  },
  // Big Moai - larger moai. Floor 1 boss（能力値は仮）
  // 広く浅く攻撃するターンと、威力の高い両端の出目を守って重い一撃を狙うターンを繰り返す
  big_moai: {
    name: 'Big Moai',
    description: 'A moai too big for its own island.',
    icon: {
      layers: [{ char: '🗿', className: 'char-icon__layer--big' }],
    },
    hp: 60,
    actions: [
      [
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
      ],
      [
        { actions: [{ kind: 'damage', value: 12 }], weights: { 2: 0, 3: 0, 7: 0, 8: 0 } },
        { actions: [{ kind: 'reduce', factor: 0.5 }], weights: { 4: 0, 5: 0, 6: 0 } },
        { actions: [{ kind: 'reduce', factor: 0.5 }], weights: { 4: 0, 5: 0, 6: 0 } },
      ],
    ],
    exp: 50,
    gold: 30,
    rarity: 'B',
    kind: 'boss',
  },
} satisfies Record<string, EnemyData>
