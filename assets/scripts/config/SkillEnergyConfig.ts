import { abilitySpec } from './AbilityCatalog';
import { actorAbilitySpec } from './ActorAbilityCatalog';
import type { AbilityKey, Role } from '../core/GameTypes';

export const DEFAULT_SKILL_ENERGY_COST: Readonly<Record<AbilityKey, number>> = {
    Q: 35,
    E: 60,
    R: 100,
};

export const PASSIVE_SKILL_ENERGY_PER_SECOND = 8;
export const ENERGY_FROM_DAMAGE_TAKEN = 0.08;
export const ENERGY_FROM_DAMAGE_DEALT = 0.06;
export const ENERGY_FROM_SUPPORT_OUTPUT = 0.05;

export function skillEnergyCost(actorKey: string, role: Role, ability: AbilityKey): number {
    return actorAbilitySpec(actorKey, ability)?.energyCost
        ?? abilitySpec(role, ability).energyCost
        ?? DEFAULT_SKILL_ENERGY_COST[ability];
}

export function skillReadinessMask(actorKey: string, role: Role, energy: number): number {
    return (energy >= skillEnergyCost(actorKey, role, 'Q') ? 1 : 0)
        | (energy >= skillEnergyCost(actorKey, role, 'E') ? 2 : 0)
        | (energy >= skillEnergyCost(actorKey, role, 'R') ? 4 : 0);
}
