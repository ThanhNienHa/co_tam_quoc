import {
    GIANT_BEAST_CALL_BUFF_DAMAGE,
    GIANT_BEAST_CALL_BUFF_SECONDS,
    GIANT_BEAST_CALL_DISRUPT_RANGE,
    GIANT_BEAST_CALL_ENERGY,
    GIANT_BEAST_CALL_SHIELD_RATIO,
    GIANT_BEAST_CALL_SLOW_SECONDS,
    GIANT_BEAST_CALL_SPEED_SECONDS,
    GIANT_BEAST_CALL_STUN_SECONDS,
    GIANT_BEAST_KILL_CONTRIBUTION,
    GIANT_BEAST_KILL_ENERGY,
    GIANT_BEAST_KILL_SPEED_SECONDS,
    GIANT_BEAST_ROAR_MAX_TARGETS,
    GIANT_BEAST_ROAR_SHIELD_RATIO,
    GIANT_BEAST_STOMP_DAMAGE_RATIO,
    GIANT_BEAST_TEAM_COOLDOWN_SECONDS,
    GIANT_BEAST_WARNING_SECONDS,
} from '../config/GiantBeastConfig';
import { CONTROL_CELLS, gridDistance, neighborsOf } from '../core/BoardConfig';
import type { Team, UnitState } from '../core/GameTypes';
import { addContribution } from './ProgressionSystem';

export const GIANT_BEAST_LANE_CELLS = CONTROL_CELLS;

export interface PendingGiantBeast {
    team: Team;
    laneCell: number;
    warningRemaining: number;
}

export interface GiantBeastState {
    pending: Record<Team, PendingGiantBeast | null>;
    cooldownRemaining: Record<Team, number>;
}

export interface GiantBeastRequestResult {
    accepted: boolean;
    message: string;
}

export interface GiantBeastSpawn {
    team: Team;
    laneCell: number;
}

export interface GiantStompHit {
    target: UnitState;
    amount: number;
    pushedCell: number | null;
}

export interface GiantBeastCallImpact {
    affected: UnitState[];
    disrupted: UnitState[];
}

export function createGiantBeastState(): GiantBeastState {
    return {
        pending: { blue: null, red: null },
        cooldownRemaining: { blue: 0, red: 0 },
    };
}

export function requestGiantBeast(
    state: GiantBeastState,
    units: readonly UnitState[],
    team: Team,
    laneCell: number,
): GiantBeastRequestResult {
    if (GIANT_BEAST_LANE_CELLS.indexOf(laneCell as typeof GIANT_BEAST_LANE_CELLS[number]) < 0) {
        return { accepted: false, message: 'Chiến Thú chỉ nhận đường trên, giữa hoặc dưới.' };
    }
    if (state.pending[team] || units.some((unit) => (
        unit.team === team && unit.reinforcementType === 'giant-beast' && unit.hp > 0
    ))) return { accepted: false, message: 'Phe đã có một Chiến Thú Khổng Lồ.' };
    if (state.cooldownRemaining[team] > 0) {
        return { accepted: false, message: `Chiến Thú của phe còn hồi ${Math.ceil(state.cooldownRemaining[team])} giây.` };
    }
    state.pending[team] = { team, laneCell, warningRemaining: GIANT_BEAST_WARNING_SECONDS };
    state.cooldownRemaining[team] = GIANT_BEAST_TEAM_COOLDOWN_SECONDS;
    return { accepted: true, message: `CẢNH BÁO: Rồng phe ${team === 'blue' ? 'XANH' : 'ĐỎ'} sẽ vào đường ${laneName(laneCell)} sau 5 giây!` };
}

export function tickGiantBeasts(state: GiantBeastState, dt: number): GiantBeastSpawn[] {
    const safeDt = Math.max(0, dt);
    const spawns: GiantBeastSpawn[] = [];
    (['blue', 'red'] as Team[]).forEach((team) => {
        state.cooldownRemaining[team] = Math.max(0, state.cooldownRemaining[team] - safeDt);
        const pending = state.pending[team];
        if (!pending) return;
        pending.warningRemaining = Math.max(0, pending.warningRemaining - safeDt);
        if (pending.warningRemaining > 0) return;
        spawns.push({ team, laneCell: pending.laneCell });
        state.pending[team] = null;
    });
    return spawns;
}

/**
 * Resolve the strategic swing when a team dragon finishes its warning timer.
 * This stays in the simulation layer so local Preview and the headless
 * authority room apply the same team buff and enemy disruption.
 */
export function applyGiantBeastCallImpact(
    units: readonly UnitState[],
    team: Team,
    laneCell: number,
): GiantBeastCallImpact {
    const affected = units.filter((unit) => (
        unit.team === team
        && unit.hp > 0
        && unit.controller !== 'summon'
    ));
    affected.forEach((unit) => {
        unit.energy = Math.min(100, unit.energy + GIANT_BEAST_CALL_ENERGY);
        unit.shield = Math.max(unit.shield, unit.maxHp * GIANT_BEAST_CALL_SHIELD_RATIO);
        unit.buffDamage = Math.max(unit.buffDamage, GIANT_BEAST_CALL_BUFF_DAMAGE);
        unit.buffRemaining = Math.max(unit.buffRemaining, GIANT_BEAST_CALL_BUFF_SECONDS);
        unit.supplySpeedRemaining = Math.max(unit.supplySpeedRemaining, GIANT_BEAST_CALL_SPEED_SECONDS);
    });
    const disrupted = units.filter((unit) => (
        unit.team !== team
        && unit.hp > 0
        && unit.controller !== 'summon'
        && gridDistance(unit.cell, laneCell) <= GIANT_BEAST_CALL_DISRUPT_RANGE
    ));
    disrupted.forEach((unit) => {
        unit.stunRemaining = Math.max(unit.stunRemaining, GIANT_BEAST_CALL_STUN_SECONDS);
        unit.slowRemaining = Math.max(unit.slowRemaining, GIANT_BEAST_CALL_SLOW_SECONDS);
    });
    return { affected, disrupted };
}

export function resolveGiantStomp(
    giant: UnitState,
    units: readonly UnitState[],
    occupied: ReadonlySet<number>,
): GiantStompHit[] {
    const reserved = new Set(occupied);
    return units.filter((unit) => (
        unit.team !== giant.team && unit.hp > 0 && gridDistance(unit.cell, giant.cell) <= 1
    )).map((target) => {
        const pushedCell = pushedCellAway(giant.cell, target.cell, reserved);
        if (pushedCell !== null) reserved.add(pushedCell);
        return {
            target,
            amount: target.maxHp * GIANT_BEAST_STOMP_DAMAGE_RATIO,
            pushedCell,
        };
    });
}

export function resolveGiantRoar(giant: UnitState, units: readonly UnitState[]): UnitState[] {
    if (giant.reinforcementType !== 'giant-beast' || giant.giantRoarUsed || giant.hp > giant.maxHp * 0.5) return [];
    giant.giantRoarUsed = true;
    const affected = units.filter((unit) => (
        unit.team === giant.team
        && unit.hp > 0
        && unit.controller !== 'summon'
    )).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, GIANT_BEAST_ROAR_MAX_TARGETS);
    affected.forEach((unit) => { unit.shield = Math.max(unit.shield, unit.maxHp * GIANT_BEAST_ROAR_SHIELD_RATIO); });
    return affected;
}

export function applyGiantKillReward(units: readonly UnitState[], team: Team): UnitState[] {
    const affected = units.filter((unit) => unit.team === team && unit.hp > 0 && unit.controller !== 'summon');
    affected.forEach((unit) => {
        unit.energy = Math.min(100, unit.energy + GIANT_BEAST_KILL_ENERGY);
        unit.supplySpeedRemaining = Math.max(unit.supplySpeedRemaining, GIANT_BEAST_KILL_SPEED_SECONDS);
        addContribution(unit, GIANT_BEAST_KILL_CONTRIBUTION);
    });
    return affected;
}

export function giantControlDuration(unit: UnitState, duration: number): number {
    return Math.max(0, duration) * (unit.reinforcementType === 'giant-beast' ? 0.5 : 1);
}

export function giantWarningLabel(state: GiantBeastState): string {
    const pending = state.pending.blue ?? state.pending.red;
    if (!pending) return '';
    return `🐉 RỒNG PHE ${pending.team === 'blue' ? 'XANH' : 'ĐỎ'} · ${laneName(pending.laneCell).toUpperCase()} · ${Math.ceil(pending.warningRemaining)}s`;
}

export function laneName(cell: number): string {
    return cell === CONTROL_CELLS[0] ? 'trên' : cell === CONTROL_CELLS[2] ? 'dưới' : 'giữa';
}

function pushedCellAway(sourceCell: number, targetCell: number, occupied: ReadonlySet<number>): number | null {
    return neighborsOf(targetCell)
        .filter((cell) => !occupied.has(cell))
        .sort((a, b) => gridDistance(b, sourceCell) - gridDistance(a, sourceCell) || a - b)[0] ?? null;
}
