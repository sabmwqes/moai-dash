import type { EnemyData } from '../../types/game'

// ─────────────────────────────────────────────────────────────────────────────
// Special enemies
// フロアに紐づかない特殊な敵（テスト用・隠しなど）
// ─────────────────────────────────────────────────────────────────────────────

export const SPECIAL_ENEMIES = {
  // Test moai - for testing and demonstration purposes, not meant to be a real enemy
  test_moai: {
    name: 'Test Moai',
    description: 'A test moai for development.',
    icon: {
      layers: [
        { char: '🔧', className: 'char-icon__layer--holding' },
        { char: '🗿' },
      ],
    },
    hp: 100,
    actions: [
      [
        { actions: [{ kind: 'damage', value: 10 }] },
        {
          actions: [
            { kind: 'damage', value: 10 },
            { kind: 'status', statusId: 'freeze', value: 2 },
          ],
        },
        {
          actions: [
            { kind: 'damage', value: 10 },
            { kind: 'status', statusId: 'burn', value: 1 },
            { kind: 'status', statusId: 'freeze', value: 2 },
            { kind: 'status', statusId: 'garlic', value: 3 },
            { kind: 'status', statusId: 'invincible', value: 4 },
            { kind: 'status', statusId: 'radioactive', value: 5 },
            { kind: 'status', statusId: 'regen', value: 6 },
            { kind: 'status', statusId: 'regen_plus', value: 7 },
          ],
        },
      ],
      [
        { actions: [{ kind: 'damage', value: 20 }] },
        { actions: [{ kind: 'damage', value: 10 }] },
        { actions: [{ kind: 'damage', value: 5 }] },
      ],
    ],
    exp: 999,
    gold: 999,
    rarity: 'X',
    kind: 'special',
  },
} satisfies Record<string, EnemyData>
