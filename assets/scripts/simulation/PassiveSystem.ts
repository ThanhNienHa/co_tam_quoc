import { gridDistance } from '../core/BoardConfig';
import type { UnitState } from '../core/GameTypes';

export function updateRolePassiveState(unit: UnitState, units: readonly UnitState[], dt: number): void {
    unit.passiveDamageReduction = unit.role === 'tank' && units.some((ally) => (
        ally.team === unit.team
        && ally.id !== unit.id
        && ally.hp > 0
        && (ally.role === 'marksman' || ally.role === 'mage' || ally.role === 'support')
        && gridDistance(unit.cell, ally.cell) <= 1
    )) ? 0.10 : 0;

    unit.fighterComboRemaining = Math.max(0, unit.fighterComboRemaining - Math.max(0, dt));
    if (unit.fighterComboRemaining <= 0 || unit.role !== 'fighter') {
        unit.fighterComboTargetId = undefined;
        unit.fighterComboStacks = 0;
    }
}

export function recordBasicAttack(unit: UnitState, target: UnitState): void {
    if (unit.role !== 'fighter') return;
    if (unit.fighterComboTargetId === target.id && unit.fighterComboRemaining > 0) {
        unit.fighterComboStacks = Math.min(5, unit.fighterComboStacks + 1);
    } else {
        unit.fighterComboTargetId = target.id;
        unit.fighterComboStacks = 1;
    }
    unit.fighterComboRemaining = 3;
}

export function basicAttackDamageMultiplier(unit: UnitState, units: readonly UnitState[]): number {
    if (unit.role === 'marksman') {
        const adjacentEnemy = units.some((other) => (
            other.team !== unit.team && other.hp > 0 && gridDistance(unit.cell, other.cell) <= 1
        ));
        return adjacentEnemy ? 1 : 1.15;
    }
    return 1;
}

export function basicAttackSpeedMultiplier(unit: UnitState): number {
    return unit.role === 'fighter' ? 1 + unit.fighterComboStacks * 0.08 : 1;
}

export function movementSpeedMultiplier(unit: UnitState, units: readonly UnitState[]): number {
    if (unit.role !== 'support') return 1;
    const lowHealthAlly = units.some((ally) => (
        ally.team === unit.team
        && ally.id !== unit.id
        && ally.hp > 0
        && ally.hp / ally.maxHp < 0.5
        && gridDistance(unit.cell, ally.cell) <= 4
    ));
    return lowHealthAlly ? 1.15 : 1;
}
