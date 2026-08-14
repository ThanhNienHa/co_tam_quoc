import { gridDistance } from '../core/BoardConfig';
import type { Role, UnitState } from '../core/GameTypes';

const ROLE_THREAT: Readonly<Record<Role, number>> = {
    tank: 300,
    fighter: 160,
    marksman: 80,
    mage: 70,
    support: 60,
};

export function threatScore(observer: UnitState, target: UnitState, maxRange: number): number {
    const distance = gridDistance(observer.cell, target.cell);
    const proximity = Math.max(0, maxRange - distance) * 18;
    const missingHealth = target.maxHp > 0 ? (1 - target.hp / target.maxHp) * 55 : 0;
    return ROLE_THREAT[target.role] + proximity + missingHealth;
}

export function selectCombatTarget(
    units: readonly UnitState[],
    attacker: UnitState,
    maxRange: number,
): UnitState | undefined {
    if (attacker.tauntRemaining > 0 && attacker.tauntedById) {
        const taunter = units.find((unit) => (
            unit.id === attacker.tauntedById
            && unit.hp > 0
            && unit.team !== attacker.team
            && gridDistance(attacker.cell, unit.cell) <= maxRange
        ));
        if (taunter) return taunter;
    }
    const candidates = units
        .filter((unit) => (
            unit.team !== attacker.team
            && unit.hp > 0
            && gridDistance(attacker.cell, unit.cell) <= maxRange
        ))
        .sort((a, b) => (
            threatScore(attacker, b, maxRange) - threatScore(attacker, a, maxRange)
            || gridDistance(attacker.cell, a.cell) - gridDistance(attacker.cell, b.cell)
            || a.id.localeCompare(b.id)
        ));
    const best = candidates[0];
    if (!best) {
        attacker.targetId = undefined;
        attacker.targetLockRemaining = 0;
        return undefined;
    }

    const current = candidates.find((candidate) => candidate.id === attacker.targetId);
    if (current && attacker.targetLockRemaining > 0) {
        const currentScore = threatScore(attacker, current, maxRange);
        const bestScore = threatScore(attacker, best, maxRange);
        if (best.id === current.id || bestScore < currentScore * 1.25) return current;
    }
    if (attacker.targetId !== best.id) {
        attacker.targetId = best.id;
        attacker.targetLockRemaining = 2;
    }
    return best;
}
