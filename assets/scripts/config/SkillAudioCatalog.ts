import { actorAbilitySpec } from './ActorAbilityCatalog';
import type { AbilityKey, Role } from '../core/GameTypes';

export type SkillSfx = 'skill-melee-heavy' | 'skill-melee-slash' | 'skill-ranged' | 'skill-magic'
    | 'skill-support' | 'skill-control' | 'skill-ultimate';

const SLASH_ACTORS = new Set(['guan-yu', 'zhao-yun']);

export function abilitySfx(actorKey: string, role: Role, ability: AbilityKey): SkillSfx {
    if (ability === 'R') return 'skill-ultimate';
    const effects = actorAbilitySpec(actorKey, ability)?.effects ?? [];
    if (effects.some((effect) => effect.healingFraction || effect.shieldFraction)) return 'skill-support';
    if (effects.length > 0 && effects.every((effect) => !effect.damage) && effects.some((effect) => effect.status)) {
        return 'skill-control';
    }
    if (role === 'marksman') return 'skill-ranged';
    if (role === 'mage' || role === 'support') return 'skill-magic';
    return SLASH_ACTORS.has(actorKey) ? 'skill-melee-slash' : 'skill-melee-heavy';
}
