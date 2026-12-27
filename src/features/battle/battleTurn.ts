import type {
  ActiveStatusEffect,
  BattleState,
  DicePairing,
  DiceSum,
  EnemyAction,
  LogEntry,
  LogSegment,
  StatusEffectId,
} from '../../types/game'
import { DAMAGE_TABLE, STATUS_REGISTRY } from '../../types/game'
import { calculateAttackDamage, calculateFixedDamage, type DamageResult } from './battleDamage'
import { computeSums, resolveTargetIndex } from './battleUtils'
import {
  addStatusEffect,
  countDownTurns,
  getStatusValue,
  isRadioactiveLethal,
  setStatusValue,
} from './statusEffects'

// ─── ログ ────────────────────────────────────────────────────

type LogPart = string | number | { enemyIndex: number; name: string }

/** 文字列・数値・敵参照を、表示用の戦闘ログへ変換する。 */
export function makeBattleLog(turn: number, ...parts: LogPart[]): LogEntry {
  return {
    turn,
    segments: parts.map((part): LogSegment =>
      typeof part === 'object'
        ? { kind: 'enemy', enemyIndex: part.enemyIndex, name: part.name }
        : { kind: 'text', text: String(part) }
    ),
  }
}

// ─── ターン解決中の作業データ ────────────────────────────────

/** プレイヤーと敵を同じ手順で扱うための、HP と状態異常だけの作業用データ */
type Fighter = {
  label: LogPart
  hp: number
  maxHp: number
  effects: ActiveStatusEffect[]
}

export type BattleOutcome = 'victory' | 'defeat' | null

/** 1ターンの解決に使う作業用コピー。元の BattleState は書き換えない。 */
export type TurnDraft = {
  turn: number
  player: Fighter
  enemies: Fighter[]
  log: LogEntry[]
}

export function createTurnDraft(state: BattleState): TurnDraft {
  return {
    turn: state.turnNumber,
    player: {
      label: 'Player',
      hp: state.player.currentHp,
      maxHp: state.player.maxHp,
      effects: state.player.statusEffects,
    },
    enemies: state.enemies.map((enemy, enemyIndex) => ({
      label: { enemyIndex, name: enemy.data.name },
      hp: enemy.state.currentHp,
      maxHp: enemy.data.hp,
      effects: enemy.state.statusEffects,
    })),
    log: [],
  }
}

/** 勝敗を判定する。相打ちは敗北にするため、プレイヤーを先に見る。 */
export function judgeOutcome(draft: TurnDraft): BattleOutcome {
  if (draft.player.hp <= 0) return 'defeat'
  if (draft.enemies.every((enemy) => enemy.hp <= 0)) return 'victory'
  return null
}

function addLog(draft: TurnDraft, ...parts: LogPart[]) {
  draft.log.push(makeBattleLog(draft.turn, ...parts))
}

function addDetailLog(draft: TurnDraft, ...parts: LogPart[]) {
  draft.log.push({ ...makeBattleLog(draft.turn, ...parts), isDetail: true })
}

/**
 * ダメージのログを、計算の内訳と一緒に残す。
 * ログは新しいものを上に表示するため、内訳を先に追加して本文のすぐ下に見せる。
 */
function addDamageLog(draft: TurnDraft, base: number, damage: DamageResult, ...parts: LogPart[]) {
  if (damage.steps.length > 0) {
    addDetailLog(draft, '└ ', base, ' ', damage.steps.join(' '), ' = ', damage.value)
  }
  addLog(draft, ...parts)
}

/** HP を減らし、敵を倒したときは撃破をログに残す。 */
function loseHp(draft: TurnDraft, fighter: Fighter, damage: number) {
  if (fighter.hp <= 0) return
  fighter.hp = Math.max(0, fighter.hp - damage)
  if (fighter.hp === 0 && fighter !== draft.player) addLog(draft, fighter.label, ' is defeated')
}

/** Radioactive が上限に達していたら HP を0にする。無敵でも防げない。 */
export function applyRadioactive(draft: TurnDraft, fighter: Fighter) {
  if (fighter.hp <= 0 || !isRadioactiveLethal(fighter.effects)) return
  addLog(draft, fighter.label, ' reaches critical Radioactive')
  loseHp(draft, fighter, fighter.hp)
}

// ─── 1. プレイヤーの攻撃 ─────────────────────────────────────

export type PlayerAttack = {
  sum: DiceSum
  /** 攻撃対象。凍結で不発のときは null */
  targetIndex: number | null
  base: number
  damage: DamageResult
}

/**
 * プレイヤーの2回の攻撃を、状態を変えずに計算する。
 * ターンの解決と画面の予測表示で同じ関数を使い、表示と結果がずれないようにする。
 */
export function planPlayerAttacks(state: BattleState, pairing: DicePairing): PlayerAttack[] {
  if (state.player.dice.A === null) return []

  const hps = state.enemies.map((enemy) => enemy.state.currentHp)
  const attacks: PlayerAttack[] = []

  for (const sum of computeSums(state.player.dice, pairing)) {
    const base = DAMAGE_TABLE[sum]
    if (state.frozenSums.includes(sum)) {
      attacks.push({ sum, targetIndex: null, base, damage: { value: 0, steps: ['Frozen'] } })
      continue
    }

    const targetIndex = resolveTargetIndex(hps, state.targetIndex)
    if (targetIndex === -1) break

    const damage = calculateAttackDamage({
      base,
      attackerEffects: state.player.statusEffects,
      defenderEffects: state.enemies[targetIndex].state.statusEffects,
      guards: getGuards(state, targetIndex, sum),
    })
    // 倒したときの余剰ダメージは次の敵へ繰り越さない
    hps[targetIndex] = Math.max(0, hps[targetIndex] - damage.value)
    attacks.push({ sum, targetIndex, base, damage })
  }

  return attacks
}

/** その出目に、攻撃される敵自身が置いている行動を集める。 */
function getGuards(state: BattleState, enemyIndex: number, sum: DiceSum): EnemyAction[] {
  return state.placedActions
    .filter((placed) => placed.enemyIndex === enemyIndex && placed.targetSum === sum)
    .flatMap((placed) => placed.action.actions)
}

export function resolvePlayerAttacks(draft: TurnDraft, attacks: PlayerAttack[]) {
  for (const { sum, targetIndex, base, damage } of attacks) {
    if (targetIndex === null) {
      addDetailLog(draft, 'Player attack fails (sum ', sum, ' is frozen)')
      continue
    }
    const target = draft.enemies[targetIndex]
    addDamageLog(draft, base, damage, 'Player deals ', damage.value, ' to ', target.label, ' (sum ', sum, ')')
    loseHp(draft, target, damage.value)
  }
}

// ─── 2. 敵の行動 ─────────────────────────────────────────────

/** 生き残った敵が、並び順 → 行動の定義順に行動する。決着したらそこで止める。 */
export function resolveEnemyActions(draft: TurnDraft, state: BattleState, playerSums: DiceSum[]) {
  for (const placed of state.placedActions) {
    const enemy = draft.enemies[placed.enemyIndex]
    // 同じ出目を2組作った場合は、敵の行動も2回発動する
    const triggerCount = playerSums.filter((sum) => sum === placed.targetSum).length

    for (let i = 0; i < triggerCount; i++) {
      for (const action of placed.action.actions) {
        // 自分の Radioactive で倒れることもあるため、効果ごとに確認する
        if (enemy.hp <= 0) break
        resolveEnemyEffect(draft, enemy, action, placed.targetSum)
        if (judgeOutcome(draft) !== null) return
      }
    }
  }
}

function resolveEnemyEffect(
  draft: TurnDraft,
  enemy: Fighter,
  action: EnemyAction,
  sum: DiceSum,
) {
  switch (action.kind) {
    case 'damage': {
      const damage = calculateAttackDamage({
        base: action.value,
        attackerEffects: enemy.effects,
        defenderEffects: draft.player.effects,
      })
      addDamageLog(draft, action.value, damage, enemy.label, ' deals ', damage.value, ' to Player (sum ', sum, ')')
      loseHp(draft, draft.player, damage.value)
      return
    }
    case 'status': {
      const target = action.target === 'self' ? enemy : draft.player
      inflictStatus(draft, enemy, target, action.statusId, action.value)
      return
    }
    case 'reduce':
    case 'nullify':
      // プレイヤーの攻撃を受けた時点で反映済み
      return
  }
}

function inflictStatus(
  draft: TurnDraft,
  source: Fighter,
  target: Fighter,
  id: StatusEffectId,
  value: number,
) {
  const { name } = STATUS_REGISTRY[id]
  const result = addStatusEffect(target.effects, { id, value }, draft.turn)
  if (result.blocked) {
    addDetailLog(draft, target.label, ' blocks ', name, ' (Invincible)')
    return
  }

  target.effects = result.effects
  if (source === target) {
    addLog(draft, target.label, ' gains ', name, ' ', value)
  } else {
    addLog(draft, source.label, ' inflicts ', name, ' ', value, ' on ', target.label)
  }
  applyRadioactive(draft, target)
}

// ─── 3. ターン終了 ───────────────────────────────────────────

/** Burn → 勝敗判定 → Regen → Regen+ → 残りターンと Freeze の消費、の順に処理する。 */
export function resolveTurnEnd(draft: TurnDraft, state: BattleState) {
  const fighters = [draft.player, ...draft.enemies].filter((fighter) => fighter.hp > 0)

  // 全員の Burn を反映してから判定し、相打ちを見落とさないようにする
  for (const fighter of fighters) resolveBurn(draft, fighter)
  if (judgeOutcome(draft) !== null) return

  const survivors = fighters.filter((fighter) => fighter.hp > 0)
  for (const fighter of survivors) resolveRegen(draft, fighter)
  for (const fighter of survivors) {
    heal(draft, fighter, getStatusValue(fighter.effects, 'regen_plus'), 'regen_plus')
  }

  for (const fighter of survivors) {
    changeEffects(draft, fighter, countDownTurns(fighter.effects, draft.turn))
  }
  consumeFreeze(draft, draft.player, state.player.statusEffects)
  state.enemies.forEach((enemy, index) => {
    if (draft.enemies[index].hp > 0) {
      consumeFreeze(draft, draft.enemies[index], enemy.state.statusEffects)
    }
  })
}

function resolveBurn(draft: TurnDraft, fighter: Fighter) {
  const burn = getStatusValue(fighter.effects, 'burn')
  if (burn === 0) return
  const damage = calculateFixedDamage(burn, fighter.effects)
  addDamageLog(draft, burn, damage, fighter.label, ' takes ', damage.value, ' from Burn')
  loseHp(draft, fighter, damage.value)
}

/** 回復したあと、効果量を半分（切り捨て）にする。HP が満タンでも半減する。 */
function resolveRegen(draft: TurnDraft, fighter: Fighter) {
  const regen = getStatusValue(fighter.effects, 'regen')
  if (regen === 0) return
  heal(draft, fighter, regen, 'regen')
  changeEffects(draft, fighter, setStatusValue(fighter.effects, 'regen', Math.floor(regen / 2)))
}

function heal(draft: TurnDraft, fighter: Fighter, amount: number, id: StatusEffectId) {
  const healed = Math.min(amount, fighter.maxHp - fighter.hp)
  if (healed <= 0) return
  fighter.hp += healed
  addLog(draft, fighter.label, ' recovers ', healed, ' from ', STATUS_REGISTRY[id].name)
}

/**
 * このターンに使った Freeze を取り除く。
 * ターン開始時の効果量だけを引き、ターン中に新しく付いた分は次のターンに残す。
 */
function consumeFreeze(draft: TurnDraft, fighter: Fighter, effectsAtTurnStart: ActiveStatusEffect[]) {
  const used = getStatusValue(effectsAtTurnStart, 'freeze')
  if (used === 0) return
  const remaining = getStatusValue(fighter.effects, 'freeze') - used
  changeEffects(draft, fighter, setStatusValue(fighter.effects, 'freeze', remaining))
}

/** 状態異常を置き換え、なくなった効果をログに残す。 */
function changeEffects(draft: TurnDraft, fighter: Fighter, next: ActiveStatusEffect[]) {
  for (const effect of fighter.effects) {
    if (getStatusValue(next, effect.id) === 0) {
      addLog(draft, fighter.label, "'s ", STATUS_REGISTRY[effect.id].name, ' wears off')
    }
  }
  fighter.effects = next
}
