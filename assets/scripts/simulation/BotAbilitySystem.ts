import { gridDistance } from '../core/BoardConfig';
import type { AbilityKey, UnitState } from '../core/GameTypes';
import { actorAbilitySpec } from '../config/ActorAbilityCatalog';
import { resolveAbility, type AbilityResolution, type AbilityStatus } from './AbilitySystem';

const BOT_SKILL_RANGE = 5;
const MIN_USEFUL_SCORE = 8;
const ABILITY_ORDER: readonly AbilityKey[] = ['R', 'Q', 'E'];

export interface BotAbilityOrder {
    unit: UnitState;
    ability: AbilityKey;
    cell: number;
    score: number;
}

export function isBotAbilityControlled(unit: UnitState): boolean {
    return unit.controller === 'bot' || (unit.controller === 'viewer' && !unit.isOnline);
}

export function planBotAbility(unit: UnitState, units: readonly UnitState[]): BotAbilityOrder | undefined {
    if (!isBotAbilityControlled(unit) || unit.hp <= 0 || unit.stunRemaining > 0 || unit.botAbilityThinkCooldown > 0) {
        return undefined;
    }

    let best: BotAbilityOrder | undefined;
    for (const ability of ABILITY_ORDER) {
        for (const cell of candidateCells(unit, units)) {
            const resolution = resolveAbility(ability, unit, units, cell);
            if (!resolution.accepted) continue;
            if (!isReachableMeleeCast(unit, ability, cell, resolution)) continue;
            const score = scoreResolution(unit, units, resolution);
            if (score < MIN_USEFUL_SCORE) continue;
            if (!best || score > best.score) best = { unit, ability, cell, score };
        }
    }
    return best;
}

function isReachableMeleeCast(
    caster: UnitState,
    ability: AbilityKey,
    targetCell: number,
    resolution: AbilityResolution,
): boolean {
    if (caster.role !== 'fighter' && caster.role !== 'tank') return true;
    const actorSpec = actorAbilitySpec(caster.actorKey, ability);
    const targetedMeleeEffects = actorSpec?.effects.filter((effect) => (
        effect.target === 'enemy-nearest' && effect.center !== 'caster'
    ));
    if (targetedMeleeEffects?.length) {
        const castRange = Math.max(...targetedMeleeEffects.map((effect) => (
            (effect.movementSteps ?? 0) + Math.max(1, effect.radius ?? 0)
        )));
        return gridDistance(caster.cell, targetCell) <= castRange;
    }
    if (resolution.movement && resolution.damage.length > 0) {
        return gridDistance(caster.cell, targetCell) <= resolution.movement.maxSteps + 1;
    }
    return true;
}

function candidateCells(caster: UnitState, units: readonly UnitState[]): number[] {
    return [...new Set([
        caster.cell,
        ...units
            .filter((unit) => unit.hp > 0 && gridDistance(caster.cell, unit.cell) <= BOT_SKILL_RANGE)
            .map((unit) => unit.cell),
    ])].sort((a, b) => gridDistance(caster.cell, a) - gridDistance(caster.cell, b) || a - b);
}

function scoreResolution(caster: UnitState, units: readonly UnitState[], resolution: AbilityResolution): number {
    let score = 0;
    for (const { target, amount } of resolution.damage) score += Math.min(target.hp, amount);
    for (const { target, amount } of resolution.healing) score += Math.min(amount, Math.max(0, target.maxHp - target.hp)) * 0.9;
    for (const { target, amount } of resolution.shields) score += Math.max(0, amount - target.shield) * 0.45;
    for (const status of resolution.statuses) score += scoreStatus(caster, units, status);

    if (resolution.movement) {
        const nearestEnemyDistance = units
            .filter((unit) => unit.team !== caster.team && unit.hp > 0)
            .reduce((best, enemy) => Math.min(best, gridDistance(caster.cell, enemy.cell)), Number.POSITIVE_INFINITY);
        if (Number.isFinite(nearestEnemyDistance)) {
            const destinationDistance = units
                .filter((unit) => unit.team !== caster.team && unit.hp > 0)
                .reduce((best, enemy) => Math.min(best, gridDistance(resolution.movement!.destination, enemy.cell)), Number.POSITIVE_INFINITY);
            const reachableGain = Math.min(
                resolution.movement.maxSteps,
                Math.max(0, nearestEnemyDistance - destinationDistance),
            );
            score += reachableGain * 4;
        }
    }
    return score;
}

function scoreStatus(caster: UnitState, units: readonly UnitState[], status: AbilityStatus): number {
    const target = status.target;
    if (status.kind === 'stun') return target.stunRemaining >= status.duration ? 0 : 22 + status.duration * 16;
    if (status.kind === 'slow') return target.slowRemaining >= status.duration ? 0 : 6 + status.duration * 5;
    if (status.kind === 'taunt') return target.tauntRemaining >= status.duration ? 0 : 12 + status.duration * 8;
    if (status.kind === 'cleanse') return target.stunRemaining > 0 ? 24 : target.slowRemaining > 0 ? 10 : 0;
    if (status.kind === 'sanctuary') return target.sanctuaryRemaining > 0 ? 0 : target.hp / target.maxHp < 0.7 ? 18 : 4;

    const enemyClose = units.some((unit) => (
        unit.team !== caster.team && unit.hp > 0 && gridDistance(caster.cell, unit.cell) <= BOT_SKILL_RANGE
    ));
    if (!enemyClose) return 0;
    if (status.kind === 'frenzy') return target.combatBuffRemaining > 0 ? 0 : 15;
    if (status.kind === 'damage-reduction') {
        if (target.damageReductionRemaining > 0 && target.damageReduction >= (status.value ?? 0)) return 0;
        return 10 + (1 - target.hp / target.maxHp) * 18;
    }
    return 0;
}
