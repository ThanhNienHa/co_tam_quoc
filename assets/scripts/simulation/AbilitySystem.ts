import { abilitySpec } from '../config/AbilityCatalog';
import { actorAbilitySpec, type ActorAbilityEffectSpec } from '../config/ActorAbilityCatalog';
import { colOf, gridDistance, isValidCell, MVP_CONTROL_CELL, rowOf } from '../core/BoardConfig';
import type { AbilityKey, UnitState } from '../core/GameTypes';
import { skillEnergyCost } from '../config/SkillEnergyConfig';

export interface AbilityDamage {
    target: UnitState;
    amount: number;
}

export interface AbilityHealing {
    target: UnitState;
    amount: number;
}

export interface AbilityShield {
    target: UnitState;
    amount: number;
}

export type AbilityStatusKind = 'stun' | 'slow' | 'damage-reduction' | 'frenzy' | 'taunt' | 'cleanse' | 'sanctuary';

export interface AbilityStatus {
    target: UnitState;
    kind: AbilityStatusKind;
    duration: number;
    value?: number;
    sourceId?: string;
}

export interface AbilityResolution {
    accepted: boolean;
    message: string;
    animation?: string;
    cooldown?: { key: 'Q' | 'E'; seconds: number };
    energyCost?: number;
    damage: AbilityDamage[];
    healing: AbilityHealing[];
    shields: AbilityShield[];
    statuses: AbilityStatus[];
    movement?: { destination: number; maxSteps: number };
}

export function resolveAbility(
    ability: AbilityKey,
    caster: UnitState,
    units: readonly UnitState[],
    targetCell: number,
): AbilityResolution {
    // Commands arrive from comments, bots and reconnect snapshots. Keep the
    // presentation message and every targeting rule numeric even if a stale
    // adapter accidentally hands us a Set/object at runtime.
    const safeTargetCell = isValidCell(targetCell)
        ? targetCell
        : isValidCell(caster.cell)
            ? caster.cell
            : MVP_CONTROL_CELL;
    const actorSpec = actorAbilitySpec(caster.actorKey, ability);
    const spec = actorSpec ?? abilitySpec(caster.role, ability);
    const energyCost = skillEnergyCost(caster.actorKey, caster.role, ability);
    if (caster.energy < energyCost) {
        return rejected(`${ability} cần ${energyCost} năng lượng; hiện có ${Math.floor(caster.energy)}.`);
    }

    const base = accepted(spec.name, spec.animation);
    base.energyCost = energyCost;

    if (actorSpec) {
        actorSpec.effects.forEach((effect) => resolveActorEffect(base, effect, caster, units, safeTargetCell));
    } else {
        if (caster.role === 'tank') resolveTank(base, ability, caster, units, safeTargetCell);
        if (caster.role === 'fighter') resolveFighter(base, ability, caster, units, safeTargetCell);
        if (caster.role === 'marksman') resolveMarksman(base, ability, caster, units, safeTargetCell);
        if (caster.role === 'mage') resolveMage(base, ability, caster, units, safeTargetCell);
        if (caster.role === 'support') resolveSupport(base, ability, caster, units, safeTargetCell);
    }
    base.message = `${ability} · ${spec.name} tại ô ${safeTargetCell}.`;
    return base;
}

function resolveTank(result: AbilityResolution, ability: AbilityKey, caster: UnitState, units: readonly UnitState[], cell: number): void {
    if (ability === 'Q') {
        const target = nearestToCell(enemies(units, caster), cell, 1);
        if (target) {
            result.damage.push({ target, amount: 26 });
            result.statuses.push({ target, kind: 'stun', duration: 0.8 });
        }
        result.movement = { destination: cell, maxSteps: 1 };
    }
    if (ability === 'E') {
        result.statuses.push({ target: caster, kind: 'damage-reduction', duration: 4, value: 0.30 });
        allies(units, caster).filter((unit) => gridDistance(unit.cell, caster.cell) <= 1)
            .forEach((target) => result.shields.push({ target, amount: target.maxHp * 0.05 }));
    }
    if (ability === 'R') {
        result.statuses.push({ target: caster, kind: 'damage-reduction', duration: 3, value: 0.50 });
        enemies(units, caster).filter((unit) => gridDistance(unit.cell, caster.cell) <= 2)
            .forEach((target) => result.statuses.push({ target, kind: 'taunt', duration: 3, sourceId: caster.id }));
    }
}

function resolveFighter(result: AbilityResolution, ability: AbilityKey, caster: UnitState, units: readonly UnitState[], cell: number): void {
    if (ability === 'Q') {
        const target = nearestToCell(enemies(units, caster), cell, 1);
        if (target) result.damage.push({ target, amount: 36 });
        result.movement = { destination: cell, maxSteps: 2 };
    }
    if (ability === 'E') result.statuses.push({ target: caster, kind: 'frenzy', duration: 4, value: 1.35 });
    if (ability === 'R') {
        enemies(units, caster).filter((unit) => gridDistance(unit.cell, caster.cell) <= 1).forEach((target) => {
            result.damage.push({ target, amount: target.hp / target.maxHp < 0.30 ? 63 : 42 });
        });
    }
}

function resolveMarksman(result: AbilityResolution, ability: AbilityKey, caster: UnitState, units: readonly UnitState[], cell: number): void {
    if (ability === 'Q') {
        const targetRow = rowOf(cell);
        const targetCol = colOf(cell);
        enemies(units, caster)
            .filter((unit) => (
                gridDistance(caster.cell, unit.cell) <= 5
                && (rowOf(unit.cell) === targetRow || colOf(unit.cell) === targetCol)
            ))
            .sort((a, b) => gridDistance(caster.cell, a.cell) - gridDistance(caster.cell, b.cell))
            .slice(0, 2)
            .forEach((target) => result.damage.push({ target, amount: 34 }));
    }
    if (ability === 'E') result.movement = { destination: cell, maxSteps: 2 };
    if (ability === 'R') damageRadius(result, enemies(units, caster), cell, 1, 58);
}

function resolveMage(result: AbilityResolution, ability: AbilityKey, caster: UnitState, units: readonly UnitState[], cell: number): void {
    if (ability === 'Q') damageRadius(result, enemies(units, caster), cell, 1, 40);
    if (ability === 'E') {
        enemies(units, caster).filter((unit) => gridDistance(unit.cell, cell) <= 1)
            .forEach((target) => result.statuses.push({ target, kind: 'slow', duration: 3, value: 0.5 }));
    }
    if (ability === 'R') damageRadius(result, enemies(units, caster), cell, 1, 68);
}

function resolveSupport(result: AbilityResolution, ability: AbilityKey, caster: UnitState, units: readonly UnitState[], cell: number): void {
    const team = allies(units, caster);
    if (ability === 'Q') {
        const target = team
            .filter((unit) => gridDistance(unit.cell, cell) <= 3)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] ?? caster;
        result.healing.push({ target, amount: target.maxHp * 0.12 });
    }
    if (ability === 'E') {
        team.filter((unit) => gridDistance(unit.cell, cell) <= 1).forEach((target) => {
            result.statuses.push({ target, kind: 'cleanse', duration: 0 });
            result.shields.push({ target, amount: target.maxHp * 0.08 });
        });
    }
    if (ability === 'R') {
        team.filter((unit) => gridDistance(unit.cell, cell) <= 1).forEach((target) => {
            result.healing.push({ target, amount: target.maxHp * 0.08 });
            result.statuses.push({ target, kind: 'sanctuary', duration: 5 });
        });
    }
}

function resolveActorEffect(
    result: AbilityResolution,
    effect: ActorAbilityEffectSpec,
    caster: UnitState,
    units: readonly UnitState[],
    cell: number,
): void {
    if (effect.movementSteps) result.movement = { destination: cell, maxSteps: effect.movementSteps };
    const targets = actorEffectTargets(effect, caster, units, cell);
    targets.forEach((target) => {
        if (effect.damage) {
            const execute = effect.executeBelow !== undefined
                && target.hp / Math.max(1, target.maxHp) < effect.executeBelow;
            result.damage.push({
                target,
                amount: effect.damage * (execute ? effect.executeMultiplier ?? 1 : 1),
            });
        }
        if (effect.healingFraction) result.healing.push({ target, amount: target.maxHp * effect.healingFraction });
        if (effect.shieldFraction) result.shields.push({ target, amount: target.maxHp * effect.shieldFraction });
        if (effect.status) {
            result.statuses.push({
                target,
                kind: effect.status.kind,
                duration: effect.status.duration,
                value: effect.status.value,
                sourceId: effect.status.kind === 'taunt' ? caster.id : undefined,
            });
        }
    });
}

function actorEffectTargets(
    effect: ActorAbilityEffectSpec,
    caster: UnitState,
    units: readonly UnitState[],
    targetCell: number,
): UnitState[] {
    if (effect.target === 'self') return [caster];
    const center = effect.center === 'caster' ? caster.cell : targetCell;
    const radius = Math.max(0, effect.radius ?? 0);
    let targets: UnitState[] = [];
    if (effect.target === 'enemy-nearest') {
        targets = enemies(units, caster)
            .filter((unit) => gridDistance(unit.cell, center) <= radius)
            .sort((a, b) => gridDistance(a.cell, center) - gridDistance(b.cell, center))
            .slice(0, 1);
    }
    if (effect.target === 'enemy-radius') {
        targets = enemies(units, caster).filter((unit) => gridDistance(unit.cell, center) <= radius);
    }
    if (effect.target === 'enemy-line') {
        const targetRow = rowOf(targetCell);
        const targetCol = colOf(targetCell);
        targets = enemies(units, caster)
            .filter((unit) => (
                gridDistance(caster.cell, unit.cell) <= 5
                && (rowOf(unit.cell) === targetRow || colOf(unit.cell) === targetCol)
            ))
            .sort((a, b) => gridDistance(caster.cell, a.cell) - gridDistance(caster.cell, b.cell));
    }
    if (effect.target === 'ally-lowest') {
        targets = allies(units, caster)
            .filter((unit) => gridDistance(unit.cell, center) <= radius)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
            .slice(0, 1);
        if (targets.length === 0) targets = [caster];
    }
    if (effect.target === 'ally-radius') {
        targets = allies(units, caster).filter((unit) => gridDistance(unit.cell, center) <= radius);
    }
    return effect.maxTargets ? targets.slice(0, effect.maxTargets) : targets;
}

function accepted(name: string, animation: string): AbilityResolution {
    return { accepted: true, message: name, animation, damage: [], healing: [], shields: [], statuses: [] };
}

function rejected(message: string): AbilityResolution {
    return { accepted: false, message, damage: [], healing: [], shields: [], statuses: [] };
}

function enemies(units: readonly UnitState[], caster: UnitState): UnitState[] {
    return units.filter((unit) => unit.team !== caster.team && unit.hp > 0);
}

function allies(units: readonly UnitState[], caster: UnitState): UnitState[] {
    return units.filter((unit) => unit.team === caster.team && unit.hp > 0 && unit.controller !== 'summon');
}

function nearestToCell(units: readonly UnitState[], cell: number, radius: number): UnitState | undefined {
    return units.filter((unit) => gridDistance(unit.cell, cell) <= radius)
        .sort((a, b) => gridDistance(a.cell, cell) - gridDistance(b.cell, cell))[0];
}

function damageRadius(result: AbilityResolution, units: readonly UnitState[], cell: number, radius: number, amount: number): void {
    units.filter((unit) => gridDistance(unit.cell, cell) <= radius)
        .forEach((target) => result.damage.push({ target, amount }));
}
