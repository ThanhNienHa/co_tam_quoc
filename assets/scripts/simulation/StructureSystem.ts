import { BLUE_BASE_CELL, gridDistance, RED_BASE_CELL } from '../core/BoardConfig';
import type { Team, UnitState } from '../core/GameTypes';
import { STRUCTURES, type StructureType } from '../config/StructureCatalog';

export type { StructureType } from '../config/StructureCatalog';

export interface StructureState {
    id: string;
    type: StructureType;
    team: Team;
    cell: number;
    remaining: number;
    maxHp: number;
    hp: number;
}

export interface StructureTickResult {
    structures: StructureState[];
    healed: UnitState[];
}

export interface StructureDamageResult {
    structures: StructureState[];
    appliedDamage: number;
    destroyed?: StructureState;
}

export function canPlaceStructure(cell: number): boolean {
    return gridDistance(cell, BLUE_BASE_CELL) > 1 && gridDistance(cell, RED_BASE_CELL) > 1;
}

export function placeStructure(
    structures: readonly StructureState[],
    id: string,
    type: StructureType,
    team: Team,
    cell: number,
): StructureState[] {
    const spec = STRUCTURES[type];
    return [
        ...structures.filter((structure) => structure.team !== team || structure.type !== type),
        { id, type, team, cell, remaining: spec.durationSeconds, maxHp: spec.maxHp, hp: spec.maxHp },
    ];
}

export function findAttackableStructure(
    structures: readonly StructureState[],
    attacker: UnitState,
): StructureState | undefined {
    return structures
        .filter((structure) => (
            structure.team !== attacker.team
            && structure.hp > 0
            && structure.remaining > 0
            && gridDistance(attacker.cell, structure.cell) <= attacker.attackRange
        ))
        .sort((a, b) => (
            gridDistance(attacker.cell, a.cell) - gridDistance(attacker.cell, b.cell)
            || a.hp / a.maxHp - b.hp / b.maxHp
            || a.id.localeCompare(b.id)
        ))[0];
}

export function damageStructure(
    structures: readonly StructureState[],
    structureId: string,
    amount: number,
): StructureDamageResult {
    const target = structures.find((structure) => structure.id === structureId);
    if (!target || target.hp <= 0) return { structures: [...structures], appliedDamage: 0 };
    const appliedDamage = Math.min(target.hp, Math.max(0, amount));
    const nextHp = target.hp - appliedDamage;
    const destroyed = nextHp <= 0 ? { ...target, hp: 0 } : undefined;
    return {
        structures: structures
            .map((structure) => structure.id === structureId ? { ...structure, hp: nextHp } : structure)
            .filter((structure) => structure.hp > 0),
        appliedDamage,
        destroyed,
    };
}

export function updateStructures(
    structures: readonly StructureState[],
    units: readonly UnitState[],
    dt: number,
): StructureTickResult {
    units.forEach((unit) => {
        unit.auraDamageBuff = 0;
        unit.auraDamageReduction = 0;
        unit.auraMoveSpeed = 1;
    });
    const active = structures
        .map((structure) => ({ ...structure, remaining: Math.max(0, structure.remaining - Math.max(0, dt)) }))
        .filter((structure) => structure.remaining > 0 && structure.hp > 0);
    const healed = new Set<UnitState>();
    active.forEach((structure) => {
        const spec = STRUCTURES[structure.type];
        const nearby = units.filter((unit) => (
            unit.team === structure.team
            && unit.hp > 0
            && unit.controller !== 'summon'
            && gridDistance(unit.cell, structure.cell) <= spec.radiusCells
        ));
        if (structure.type === 'flag') {
            nearby.forEach((unit) => {
                unit.auraDamageBuff = Math.max(unit.auraDamageBuff, spec.damageBuff ?? 0);
                unit.auraDamageReduction = Math.max(unit.auraDamageReduction, spec.damageReduction ?? 0);
                unit.auraMoveSpeed = Math.max(unit.auraMoveSpeed, spec.moveSpeedMultiplier ?? 1);
            });
        } else {
            nearby.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp).slice(0, spec.maxTargets ?? 0).forEach((unit) => {
                const amount = Math.min(
                    unit.maxHp - unit.hp,
                    unit.maxHp * (spec.healFractionPerSecond ?? 0) * Math.max(0, dt),
                );
                if (amount > 0) {
                    unit.hp += amount;
                    healed.add(unit);
                }
            });
        }
    });
    return { structures: active, healed: [...healed] };
}
