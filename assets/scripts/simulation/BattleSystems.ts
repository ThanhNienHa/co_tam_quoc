import { BLUE_BASE_CELL, gridDistance, RED_BASE_CELL } from '../core/BoardConfig';
import type { Team, UnitState } from '../core/GameTypes';
import { CONTROL_CELLS, countOwnedPoints, type MatchState } from './MatchState';
import { captureSpeedMultiplier } from './NeutralEventSystem';
import { lastStandBaseReduction } from './ComebackSystem';

export interface DamageResult {
    absorbed: number;
    hpDamage: number;
    killed: boolean;
}

export function findNearestEnemy(
    units: readonly UnitState[],
    unit: UnitState,
    maxRange = Number.POSITIVE_INFINITY,
): UnitState | undefined {
    return units
        .filter((other) => other.team !== unit.team && other.hp > 0 && gridDistance(unit.cell, other.cell) <= maxRange)
        .sort((a, b) => gridDistance(unit.cell, a.cell) - gridDistance(unit.cell, b.cell) || a.hp - b.hp)[0];
}

export function applyDamage(target: UnitState, amount: number): DamageResult {
    if (target.spawnProtectionRemaining > 0) return { absorbed: 0, hpDamage: 0, killed: false };
    const activeReduction = Math.max(0, Math.min(0.9, target.damageReduction));
    const passiveReduction = Math.max(0, Math.min(0.9, 1 - (1 - target.passiveDamageReduction) * (1 - target.auraDamageReduction)));
    const combinedReduction = 1 - (1 - activeReduction) * (1 - passiveReduction);
    const reducedAmount = Math.max(0, amount * (1 - combinedReduction));
    const absorbed = Math.min(target.shield, reducedAmount);
    target.shield -= absorbed;
    let hpDamage = reducedAmount - absorbed;
    const wasAlive = target.hp > 0;
    if (target.sanctuaryRemaining > 0 && target.sanctuarySaveAvailable && hpDamage >= target.hp) {
        hpDamage = Math.max(0, target.hp - 1);
        target.sanctuarySaveAvailable = false;
    }
    target.hp = Math.max(0, target.hp - hpDamage);
    return { absorbed, hpDamage, killed: wasAlive && target.hp <= 0 };
}

export function updateCapturePoints(state: MatchState, units: readonly UnitState[], dt: number): void {
    for (const cell of CONTROL_CELLS) {
        const point = state.capturePoints.get(cell);
        if (!point) continue;
        if (point.owner) state.controlTimeSeconds[point.owner] += Math.max(0, dt);
        point.lockRemaining = Math.max(0, point.lockRemaining - Math.max(0, dt));
        if (point.lockRemaining > 0) continue;
        const count = (team: Team) => units.filter((unit) => (
            unit.team === team
            && unit.hp > 0
            && unit.controller !== 'summon'
            && gridDistance(unit.cell, cell) <= 1
        )).length;
        const blue = count('blue');
        const red = count('red');
        if (blue > red) point.progress = Math.min(3, point.progress + dt * (blue - red) * captureSpeedMultiplier(state.neutral, 'blue'));
        if (red > blue) point.progress = Math.max(-3, point.progress - dt * (red - blue) * captureSpeedMultiplier(state.neutral, 'red'));
        if (point.progress >= 3 && point.owner !== 'blue') {
            point.owner = 'blue';
            point.progress = 0;
            point.lockRemaining = 8;
        }
        if (point.progress <= -3 && point.owner !== 'red') {
            point.owner = 'red';
            point.progress = 0;
            point.lockRemaining = 8;
        }
    }
}

export function updateBaseHealth(state: MatchState, units: readonly UnitState[], dt: number): void {
    const attackers = (team: Team, baseCell: number) => units.filter((unit) => (
        unit.team === team
        && unit.hp > 0
        && unit.controller !== 'summon'
        && gridDistance(unit.cell, baseCell) <= unit.attackRange
    )).length;
    const reductions = state.phase === 'overtime' ? [0, 0, 0, 0] : [0.8, 0.6, 0.3, 0];
    const bluePoints = countOwnedPoints(state, 'blue');
    const redPoints = countOwnedPoints(state, 'red');
    const redLastStand = state.phase === 'overtime' ? 0 : lastStandBaseReduction(state.comeback, 'red');
    const blueLastStand = state.phase === 'overtime' ? 0 : lastStandBaseReduction(state.comeback, 'blue');
    const redReduction = 1 - (1 - reductions[bluePoints]) * (1 - redLastStand);
    const blueReduction = 1 - (1 - reductions[redPoints]) * (1 - blueLastStand);
    const damageToRed = Math.min(state.baseHp.red, attackers('blue', RED_BASE_CELL) * dt * 2.2 * (1 - redReduction));
    const damageToBlue = Math.min(state.baseHp.blue, attackers('red', BLUE_BASE_CELL) * dt * 2.2 * (1 - blueReduction));
    state.baseHp.red = Math.max(0, state.baseHp.red - damageToRed);
    state.baseHp.blue = Math.max(0, state.baseHp.blue - damageToBlue);
    state.baseDamageDealt.blue += damageToRed;
    state.baseDamageDealt.red += damageToBlue;
}
