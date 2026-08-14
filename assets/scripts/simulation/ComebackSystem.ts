import {
    LAST_STAND_BASE_SHIELD_REDUCTION,
    LAST_STAND_DURATION_SECONDS,
    LAST_STAND_SPAWN_MOVE_MULTIPLIER,
    LAST_STAND_TRIGGER_BASE_HP,
    UNDERDOG_BONUS_PER_MISSING_SLOT,
    UNDERDOG_MAX_BONUS,
} from '../config/ComebackConfig';
import { BLUE_BASE_CELL, gridDistance, RED_BASE_CELL } from '../core/BoardConfig';
import type { Team, UnitState } from '../core/GameTypes';

export interface TeamLastStandState {
    triggered: boolean;
    remaining: number;
}

export interface ComebackState {
    underdogBonus: Record<Team, number>;
    missingSlots: Record<Team, number>;
    lastStand: Record<Team, TeamLastStandState>;
}

export function createComebackState(): ComebackState {
    return {
        underdogBonus: { blue: 0, red: 0 },
        missingSlots: { blue: 0, red: 0 },
        lastStand: {
            blue: { triggered: false, remaining: 0 },
            red: { triggered: false, remaining: 0 },
        },
    };
}

export function updateUnderdogBalance(state: ComebackState, units: readonly UnitState[]): UnitState[] {
    const count = (team: Team) => units.filter((unit) => unit.team === team && unit.controller !== 'summon').length;
    const blueCount = count('blue');
    const redCount = count('red');
    state.missingSlots.blue = Math.max(0, redCount - blueCount);
    state.missingSlots.red = Math.max(0, blueCount - redCount);
    state.underdogBonus.blue = Math.min(UNDERDOG_MAX_BONUS, state.missingSlots.blue * UNDERDOG_BONUS_PER_MISSING_SLOT);
    state.underdogBonus.red = Math.min(UNDERDOG_MAX_BONUS, state.missingSlots.red * UNDERDOG_BONUS_PER_MISSING_SLOT);

    const changed: UnitState[] = [];
    units.filter((unit) => unit.controller !== 'summon').forEach((unit) => {
        const nextBonus = state.underdogBonus[unit.team];
        const previousBonus = unit.underdogHealthBonus;
        if (Math.abs(nextBonus - previousBonus) < 1e-9) return;
        const hpRatio = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
        const unbuffedMaxHp = unit.maxHp / (1 + previousBonus);
        unit.underdogHealthBonus = nextBonus;
        unit.maxHp = unbuffedMaxHp * (1 + nextBonus);
        unit.hp = unit.hp <= 0 ? 0 : Math.max(1, Math.min(unit.maxHp, unit.maxHp * hpRatio));
        changed.push(unit);
    });
    return changed;
}

export function tickComebackState(
    state: ComebackState,
    baseHp: Readonly<Record<Team, number>>,
    dt: number,
): Team[] {
    const activated: Team[] = [];
    const safeDt = Math.max(0, dt);
    (['blue', 'red'] as Team[]).forEach((team) => {
        const lastStand = state.lastStand[team];
        if (!lastStand.triggered && baseHp[team] > 0 && baseHp[team] < LAST_STAND_TRIGGER_BASE_HP) {
            lastStand.triggered = true;
            lastStand.remaining = LAST_STAND_DURATION_SECONDS;
            activated.push(team);
            return;
        }
        lastStand.remaining = Math.max(0, lastStand.remaining - safeDt);
    });
    return activated;
}

export function energyRecoveryMultiplier(state: ComebackState, team: Team): number {
    return 1 + state.underdogBonus[team];
}

export function lastStandMoveMultiplier(state: ComebackState, unit: UnitState): number {
    if (state.lastStand[unit.team].remaining <= 0) return 1;
    const baseCell = unit.team === 'blue' ? BLUE_BASE_CELL : RED_BASE_CELL;
    return gridDistance(unit.cell, baseCell) <= 1 ? LAST_STAND_SPAWN_MOVE_MULTIPLIER : 1;
}

export function lastStandBaseReduction(state: ComebackState, team: Team): number {
    return state.lastStand[team].remaining > 0 ? LAST_STAND_BASE_SHIELD_REDUCTION : 0;
}

export function comebackHudLabel(state: ComebackState): string {
    const parts: string[] = [];
    if (state.underdogBonus.blue > 0) parts.push(`NP X${Math.round(state.underdogBonus.blue * 100)}%`);
    if (state.underdogBonus.red > 0) parts.push(`NP Đ${Math.round(state.underdogBonus.red * 100)}%`);
    if (state.lastStand.blue.remaining > 0) parts.push(`PT X${Math.ceil(state.lastStand.blue.remaining)}s`);
    if (state.lastStand.red.remaining > 0) parts.push(`PT Đ${Math.ceil(state.lastStand.red.remaining)}s`);
    return parts.join(' · ');
}
