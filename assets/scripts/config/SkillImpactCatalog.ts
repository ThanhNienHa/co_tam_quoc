import type { AbilityKey, Role } from '../core/GameTypes';
import type { EffectKey } from './EffectCatalog';
import { actorAbilitySpec } from './ActorAbilityCatalog';

export interface SkillImpactSpec {
    effect: EffectKey;
    delay: number;
    duration: number;
    scale: number;
    reaction: number;
}

const impact = (delay: number, scale: number, duration: number, reaction: number): SkillImpactSpec => ({
    effect: 'attack',
    delay,
    duration,
    scale,
    reaction,
});

export const ROLE_SKILL_IMPACTS: Readonly<Record<Role, Readonly<Record<AbilityKey, SkillImpactSpec>>>> = {
    tank: { Q: impact(0.08, 0.90, 0.46, 1.05), E: impact(0.08, 0.82, 0.42, 0.90), R: impact(0.12, 1.12, 0.58, 1.35) },
    fighter: { Q: impact(0.06, 0.92, 0.40, 1.00), E: impact(0.08, 1.00, 0.44, 1.10), R: impact(0.12, 1.18, 0.56, 1.32) },
    marksman: { Q: impact(0.42, 0.82, 0.36, 0.92), E: impact(0.08, 0.88, 0.38, 0.96), R: impact(0.46, 1.12, 0.52, 1.24) },
    mage: { Q: impact(0.40, 0.90, 0.42, 0.96), E: impact(0.10, 0.94, 0.46, 1.04), R: impact(0.50, 1.16, 0.56, 1.28) },
    support: { Q: impact(0.08, 0.78, 0.34, 0.82), E: impact(0.10, 0.86, 0.38, 0.90), R: impact(0.16, 1.00, 0.48, 1.10) },
};

export function skillImpact(role: Role, ability: AbilityKey): SkillImpactSpec {
    return ROLE_SKILL_IMPACTS[role][ability];
}

export function skillImpactEffect(actorKey: string, role: Role, ability: AbilityKey): EffectKey {
    const abilitySpec = actorAbilitySpec(actorKey, ability);
    const statuses = abilitySpec?.effects.map((effect) => effect.status?.kind).filter(Boolean) ?? [];
    if (statuses.includes('stun')) return 'stun';
    if (statuses.includes('slow')) return 'freeze';
    return skillImpact(role, ability).effect;
}
