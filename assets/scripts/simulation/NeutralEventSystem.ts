import {
    HAZARD_DAMAGE_RATIO_PER_SECOND,
    HAZARD_DURATION_SECONDS,
    HAZARD_WARNING_SECONDS,
    HEALING_RAIN_DURATION_SECONDS,
    HEALING_RAIN_HEAL_RATIO,
    HEALING_RAIN_PULSE_SECONDS,
    NEUTRAL_BOSS_ATTACK_DAMAGE,
    NEUTRAL_BOSS_ATTACK_INTERVAL_SECONDS,
    NEUTRAL_BOSS_ATTACK_RANGE,
    NEUTRAL_BOSS_CAPTURE_BUFF_SECONDS,
    NEUTRAL_BOSS_CAPTURE_SPEED_MULTIPLIER,
    NEUTRAL_BOSS_CELL,
    NEUTRAL_BOSS_HERO_DAMAGE_SCALE,
    NEUTRAL_BOSS_MAX_HP,
    NEUTRAL_BOSS_REWARD_SHIELD_RATIO,
    PORTAL_DURATION_SECONDS,
    PORTAL_UNIT_COOLDOWN_SECONDS,
} from '../config/NeutralEventConfig';
import { BOARD_COLS, BOARD_ROWS, CONTROL_CELLS, cellOf, gridDistance } from '../core/BoardConfig';
import type { Team, UnitState } from '../core/GameTypes';
import {
    DEFAULT_NEUTRAL_MONSTER_ACTOR,
    isNeutralMonsterActor,
    type NeutralMonsterActorKey,
} from '../config/NeutralMonsterCatalog';

export type NeutralEventKind = 'boss' | 'healing-rain' | 'hazard' | 'portal';
export type HazardAxis = 'row' | 'column';

export type NeutralEventRequest =
    | { kind: 'boss'; actorKey?: NeutralMonsterActorKey }
    | { kind: 'healing-rain' }
    | { kind: 'hazard'; axis: HazardAxis; index: number }
    | { kind: 'portal'; cells: [number, number] };

export interface NeutralBossState {
    hp: number;
    maxHp: number;
    cell: number;
    attackCooldown: number;
    damageByTeam: Record<Team, number>;
    actorKey: NeutralMonsterActorKey;
}

export interface HealingRainState {
    remaining: number;
    pulseRemaining: number;
}

export interface HazardState {
    axis: HazardAxis;
    index: number;
    cells: number[];
    warningRemaining: number;
    activeRemaining: number;
}

export interface PortalState {
    cells: [number, number];
    remaining: number;
    cooldownByUnit: Map<string, number>;
}

export interface NeutralEventState {
    activeKind: NeutralEventKind | null;
    boss: NeutralBossState | null;
    rain: HealingRainState | null;
    hazard: HazardState | null;
    portal: PortalState | null;
    captureSpeedRemaining: Record<Team, number>;
}

export interface NeutralTickResult {
    healed: UnitState[];
    hazardDamage: Array<{ target: UnitState; amount: number }>;
    bossAttack: { target: UnitState; amount: number } | null;
    bossDefeated: { team: Team; affected: UnitState[] } | null;
    endedKind: NeutralEventKind | null;
}

export interface StartNeutralEventResult {
    accepted: boolean;
    message: string;
}

export function createNeutralEventState(): NeutralEventState {
    return {
        activeKind: null,
        boss: null,
        rain: null,
        hazard: null,
        portal: null,
        captureSpeedRemaining: { blue: 0, red: 0 },
    };
}

export function startNeutralEvent(state: NeutralEventState, request: NeutralEventRequest): StartNeutralEventResult {
    if (state.activeKind) return { accepted: false, message: 'Một sự kiện trung lập khác đang diễn ra.' };
    if (request.kind === 'boss') {
        const actorKey = request.actorKey ?? DEFAULT_NEUTRAL_MONSTER_ACTOR;
        if (!isNeutralMonsterActor(actorKey)) {
            return { accepted: false, message: 'Boss trung lập không có trong catalog.' };
        }
        state.activeKind = 'boss';
        state.boss = {
            hp: NEUTRAL_BOSS_MAX_HP,
            maxHp: NEUTRAL_BOSS_MAX_HP,
            cell: NEUTRAL_BOSS_CELL,
            attackCooldown: NEUTRAL_BOSS_ATTACK_INTERVAL_SECONDS,
            damageByTeam: { blue: 0, red: 0 },
            actorKey,
        };
        return { accepted: true, message: `BOSS TRUNG TÂM xuất hiện tại ô ${NEUTRAL_BOSS_CELL}!` };
    }
    if (request.kind === 'healing-rain') {
        state.activeKind = 'healing-rain';
        state.rain = { remaining: HEALING_RAIN_DURATION_SECONDS, pulseRemaining: HEALING_RAIN_PULSE_SECONDS };
        return { accepted: true, message: `MƯA HỒI PHỤC phủ quanh các điểm ${CONTROL_CELLS.join(', ')}.` };
    }
    if (request.kind === 'hazard') {
        if (!Number.isInteger(request.index) || request.index < 0 || request.index >= (request.axis === 'row' ? BOARD_ROWS : BOARD_COLS)) {
            return { accepted: false, message: 'Hàng hoặc cột nguy hiểm nằm ngoài bản đồ.' };
        }
        state.activeKind = 'hazard';
        state.hazard = {
            axis: request.axis,
            index: request.index,
            cells: hazardCells(request.axis, request.index),
            warningRemaining: HAZARD_WARNING_SECONDS,
            activeRemaining: HAZARD_DURATION_SECONDS,
        };
        return { accepted: true, message: `CẢNH BÁO 5 GIÂY: ${request.axis === 'row' ? 'hàng' : 'cột'} ${request.index + 1} sắp trở thành vùng nguy hiểm.` };
    }
    const [first, second] = request.cells;
    if (first === second || !isNeutralCell(first) || !isNeutralCell(second)) {
        return { accepted: false, message: 'Cổng phải nối hai điểm chiến thuật khác nhau.' };
    }
    state.activeKind = 'portal';
    state.portal = { cells: [first, second], remaining: PORTAL_DURATION_SECONDS, cooldownByUnit: new Map() };
    return { accepted: true, message: `CỔNG DỊCH CHUYỂN đã nối ô ${first} và ${second}.` };
}

export function tickNeutralEvent(
    state: NeutralEventState,
    units: readonly UnitState[],
    dt: number,
): NeutralTickResult {
    const safeDt = Math.max(0, dt);
    state.captureSpeedRemaining.blue = Math.max(0, state.captureSpeedRemaining.blue - safeDt);
    state.captureSpeedRemaining.red = Math.max(0, state.captureSpeedRemaining.red - safeDt);
    const result: NeutralTickResult = { healed: [], hazardDamage: [], bossAttack: null, bossDefeated: null, endedKind: null };

    if (state.activeKind === 'boss' && state.boss) tickBoss(state, units, safeDt, result);
    if (state.activeKind === 'healing-rain' && state.rain) tickHealingRain(state, units, safeDt, result);
    if (state.activeKind === 'hazard' && state.hazard) tickHazard(state, units, safeDt, result);
    if (state.activeKind === 'portal' && state.portal) tickPortal(state, safeDt, result);
    return result;
}

export function tryTraversePortal(
    state: NeutralEventState,
    unit: UnitState,
    occupied: ReadonlySet<number>,
): number | null {
    const portal = state.portal;
    if (state.activeKind !== 'portal' || !portal || unit.controller === 'summon' || unit.hp <= 0) return null;
    if ((portal.cooldownByUnit.get(unit.id) ?? 0) > 0) return null;
    const [first, second] = portal.cells;
    const destination = unit.cell === first ? second : unit.cell === second ? first : null;
    if (destination === null || occupied.has(destination)) return null;
    portal.cooldownByUnit.set(unit.id, PORTAL_UNIT_COOLDOWN_SECONDS);
    return destination;
}

export function captureSpeedMultiplier(state: NeutralEventState, team: Team): number {
    return state.captureSpeedRemaining[team] > 0 ? NEUTRAL_BOSS_CAPTURE_SPEED_MULTIPLIER : 1;
}

export function neutralEventLabel(state: NeutralEventState): string {
    if (state.boss) return `BOSS ${Math.ceil(state.boss.hp / state.boss.maxHp * 100)}%`;
    if (state.rain) return `MƯA ${Math.ceil(state.rain.remaining)}s`;
    if (state.hazard) return state.hazard.warningRemaining > 0
        ? `CẢNH BÁO ${Math.ceil(state.hazard.warningRemaining)}s`
        : `NGUY HIỂM ${Math.ceil(state.hazard.activeRemaining)}s`;
    if (state.portal) return `CỔNG ${Math.ceil(state.portal.remaining)}s`;
    return '';
}

function tickBoss(state: NeutralEventState, units: readonly UnitState[], dt: number, result: NeutralTickResult): void {
    const boss = state.boss;
    if (!boss) return;
    let killerTeam: Team | null = null;
    const attackers = units.filter((unit) => (
        unit.hp > 0
        && unit.controller !== 'summon'
        && gridDistance(unit.cell, boss.cell) <= unit.attackRange
    ));
    for (const attacker of attackers) {
        if (boss.hp <= 0) break;
        const amount = Math.min(boss.hp, attacker.attackDamage * NEUTRAL_BOSS_HERO_DAMAGE_SCALE * dt);
        boss.hp -= amount;
        boss.damageByTeam[attacker.team] += amount;
        if (boss.hp <= 0) killerTeam = attacker.team;
    }
    if (boss.hp <= 0) {
        const team = killerTeam ?? (boss.damageByTeam.blue >= boss.damageByTeam.red ? 'blue' : 'red');
        const affected = units.filter((unit) => unit.team === team && unit.hp > 0 && unit.controller !== 'summon');
        affected.forEach((unit) => { unit.shield = Math.max(unit.shield, unit.maxHp * NEUTRAL_BOSS_REWARD_SHIELD_RATIO); });
        state.captureSpeedRemaining[team] = Math.max(state.captureSpeedRemaining[team], NEUTRAL_BOSS_CAPTURE_BUFF_SECONDS);
        result.bossDefeated = { team, affected };
        endEvent(state, 'boss', result);
        return;
    }
    boss.attackCooldown -= dt;
    if (boss.attackCooldown > 0) return;
    boss.attackCooldown += NEUTRAL_BOSS_ATTACK_INTERVAL_SECONDS;
    const target = selectBossTarget(units, boss.cell);
    if (target) result.bossAttack = { target, amount: NEUTRAL_BOSS_ATTACK_DAMAGE };
}

function tickHealingRain(state: NeutralEventState, units: readonly UnitState[], dt: number, result: NeutralTickResult): void {
    const rain = state.rain;
    if (!rain) return;
    rain.remaining = Math.max(0, rain.remaining - dt);
    rain.pulseRemaining -= dt;
    let pulses = 0;
    while (rain.pulseRemaining <= 0 && pulses < 4) {
        rain.pulseRemaining += HEALING_RAIN_PULSE_SECONDS;
        pulses += 1;
    }
    if (pulses > 0) {
        result.healed = units.filter((unit) => (
            unit.hp > 0
            && unit.controller !== 'summon'
            && CONTROL_CELLS.some((cell) => gridDistance(unit.cell, cell) <= 1)
            && unit.hp < unit.maxHp
        ));
        result.healed.forEach((unit) => {
            unit.hp = Math.min(unit.maxHp, unit.hp + unit.maxHp * HEALING_RAIN_HEAL_RATIO * pulses);
        });
    }
    if (rain.remaining <= 0) endEvent(state, 'healing-rain', result);
}

function tickHazard(state: NeutralEventState, units: readonly UnitState[], dt: number, result: NeutralTickResult): void {
    const hazard = state.hazard;
    if (!hazard) return;
    const warningBefore = hazard.warningRemaining;
    hazard.warningRemaining = Math.max(0, warningBefore - dt);
    const activeDt = warningBefore > 0 ? Math.max(0, dt - warningBefore) : dt;
    const appliedDt = Math.min(hazard.activeRemaining, activeDt);
    hazard.activeRemaining = Math.max(0, hazard.activeRemaining - activeDt);
    if (appliedDt > 0) {
        result.hazardDamage = units
            .filter((unit) => unit.hp > 0 && hazard.cells.includes(unit.cell))
            .map((target) => ({ target, amount: target.maxHp * HAZARD_DAMAGE_RATIO_PER_SECOND * appliedDt }));
    }
    if (hazard.warningRemaining <= 0 && hazard.activeRemaining <= 0) endEvent(state, 'hazard', result);
}

function tickPortal(state: NeutralEventState, dt: number, result: NeutralTickResult): void {
    const portal = state.portal;
    if (!portal) return;
    portal.remaining = Math.max(0, portal.remaining - dt);
    for (const [unitId, remaining] of portal.cooldownByUnit) {
        const next = remaining - dt;
        if (next <= 0) portal.cooldownByUnit.delete(unitId);
        else portal.cooldownByUnit.set(unitId, next);
    }
    if (portal.remaining <= 0) endEvent(state, 'portal', result);
}

function endEvent(state: NeutralEventState, kind: NeutralEventKind, result: NeutralTickResult): void {
    state.activeKind = null;
    if (kind === 'boss') state.boss = null;
    if (kind === 'healing-rain') state.rain = null;
    if (kind === 'hazard') state.hazard = null;
    if (kind === 'portal') state.portal = null;
    result.endedKind = kind;
}

function selectBossTarget(units: readonly UnitState[], bossCell: number): UnitState | undefined {
    const priority = (unit: UnitState) => unit.role === 'tank' ? 0 : unit.role === 'fighter' ? 1 : 2;
    return units.filter((unit) => (
        unit.hp > 0
        && unit.controller !== 'summon'
        && gridDistance(unit.cell, bossCell) <= NEUTRAL_BOSS_ATTACK_RANGE
    )).sort((a, b) => (
        priority(a) - priority(b)
        || gridDistance(a.cell, bossCell) - gridDistance(b.cell, bossCell)
        || a.hp / a.maxHp - b.hp / b.maxHp
    ))[0];
}

function hazardCells(axis: HazardAxis, index: number): number[] {
    const cells: number[] = [];
    if (axis === 'row') for (let col = 0; col < BOARD_COLS; col += 1) cells.push(cellOf(index, col));
    if (axis === 'column') for (let row = 0; row < BOARD_ROWS; row += 1) cells.push(cellOf(row, index));
    return cells;
}

function isNeutralCell(cell: number): boolean {
    return CONTROL_CELLS.includes(cell as typeof CONTROL_CELLS[number]);
}
