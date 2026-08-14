import { gridDistance } from '../core/BoardConfig';
import type { UnitState } from '../core/GameTypes';

export const MAX_CHASE_DISTANCE = 5;

export type ChaseDecision =
    | { kind: 'none' }
    | { kind: 'chase'; destination: number }
    | { kind: 'return'; destination: number };

export function beginCombatLeash(unit: UnitState): void {
    if (unit.combatOriginCell !== undefined) return;
    unit.combatOriginCell = unit.cell;
    unit.returnDestination = unit.destination;
}

export function decideChase(unit: UnitState, target: UnitState | undefined): ChaseDecision {
    if (unit.combatOriginCell === undefined) return { kind: 'none' };
    if (
        target
        && target.hp > 0
        && gridDistance(unit.combatOriginCell, target.cell) <= MAX_CHASE_DISTANCE
    ) return { kind: 'chase', destination: target.cell };
    return { kind: 'return', destination: unit.returnDestination ?? unit.destination };
}

export function clearCombatLeash(unit: UnitState): void {
    unit.combatOriginCell = undefined;
    unit.returnDestination = undefined;
    unit.targetId = undefined;
    unit.targetLockRemaining = 0;
}
